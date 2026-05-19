const fetch = require('node-fetch');
const { query } = require('../config/database');
const logger = require('../config/logger');

/**
 * Resolve the service from path prefix and attach to req.matchedService.
 * Also validates allowed_services for the API key.
 */
const resolveService = async (req, res, next) => {
  try {
    const result = await query(
      `SELECT * FROM services WHERE is_active = true AND $1 LIKE path_prefix || '%' ORDER BY length(path_prefix) DESC LIMIT 1`,
      [req.path]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: `No service registered for path: ${req.path}`,
        availablePaths: 'Check /admin/services for registered services',
      });
    }

    const service = result.rows[0];

    // Check if API key is allowed to access this service
    if (req.apiKey?.allowed_services && req.apiKey.allowed_services.length > 0) {
      if (!req.apiKey.allowed_services.includes(service.name)) {
        return res.status(403).json({
          error: 'Forbidden',
          message: `API key not allowed to access service: ${service.name}`,
        });
      }
    }

    req.matchedService = service;
    next();
  } catch (error) {
    logger.error('Service resolution error', { error: error.message });
    res.status(500).json({ error: 'Gateway Error', message: 'Failed to resolve service' });
  }
};

/**
 * Proxy the request to the upstream service with retry logic.
 */
const proxyRequest = async (req, res) => {
  const service = req.matchedService;

  // Build upstream URL
  let upstreamPath = req.path;
  if (service.strip_prefix) {
    upstreamPath = req.path.replace(service.path_prefix, '') || '/';
  }

  const upstreamUrl = `${service.target_url}${upstreamPath}${req.url.includes('?') ? '?' + req.url.split('?')[1] : ''}`;

  const headers = {
    ...req.headers,
    host: new URL(service.target_url).host,
    'X-Forwarded-For': req.ip,
    'X-Forwarded-Proto': req.protocol,
    'X-Gateway': 'mini-kong/1.0',
    'X-API-Key-Name': req.apiKey?.name || 'unknown',
  };
  delete headers['x-api-key']; // Don't forward our auth header

  const fetchOptions = {
    method: req.method,
    headers,
    timeout: service.timeout_ms || 30000,
  };

  if (!['GET', 'HEAD', 'DELETE'].includes(req.method)) {
    fetchOptions.body = JSON.stringify(req.body);
    headers['content-type'] = 'application/json';
  }

  let lastError;
  const maxRetries = req.method === 'GET' ? service.retry_count || 3 : 1;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(upstreamUrl, fetchOptions);

      // Forward response headers (selective)
      const forwardHeaders = ['content-type', 'cache-control', 'etag', 'last-modified'];
      forwardHeaders.forEach((h) => {
        if (response.headers.get(h)) res.set(h, response.headers.get(h));
      });

      res.set('X-Upstream-Status', response.status);
      res.set('X-Upstream', service.name);
      res.set('X-Attempt', attempt);

      const contentType = response.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? await response.json()
        : await response.text();

      if (typeof body === 'object') {
        return res.status(response.status).json(body);
      }
      return res.status(response.status).send(body);
    } catch (error) {
      lastError = error;
      logger.warn(`Proxy attempt ${attempt}/${maxRetries} failed`, {
        service: service.name,
        url: upstreamUrl,
        error: error.message,
      });

      if (attempt < maxRetries) {
        await new Promise((r) => setTimeout(r, 100 * attempt)); // backoff
      }
    }
  }

  logger.error('All proxy attempts failed', { service: service.name, error: lastError?.message });
  res.status(502).json({
    error: 'Bad Gateway',
    message: `Upstream service "${service.name}" is unreachable`,
    upstream: service.target_url,
  });
};

module.exports = { resolveService, proxyRequest };
