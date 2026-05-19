const { query } = require('../config/database');
const logger = require('../config/logger');

/**
 * Intercepts response and logs full request/response details to PostgreSQL.
 */
const requestLogger = (req, res, next) => {
  const startTime = Date.now();

  // Capture original res.json to intercept response
  const originalJson = res.json.bind(res);
  let responseSize = 0;

  res.json = function (body) {
    responseSize = Buffer.byteLength(JSON.stringify(body), 'utf8');
    return originalJson(body);
  };

  res.on('finish', async () => {
    const duration = Date.now() - startTime;
    const requestSize = parseInt(req.headers['content-length'] || 0);

    // Don't log health checks or swagger docs
    if (req.path === '/health' || req.path.startsWith('/api-docs')) return;

    try {
      await query(
        `INSERT INTO request_logs 
          (api_key_id, service_id, method, path, status_code, response_time_ms, 
           cache_hit, ip_address, user_agent, request_size, response_size, error_message)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          req.apiKey?.id || null,
          req.matchedService?.id || null,
          req.method,
          req.originalUrl,
          res.statusCode,
          duration,
          req.cacheHit || false,
          req.ip || req.connection?.remoteAddress,
          req.headers['user-agent']?.substring(0, 500) || null,
          requestSize,
          responseSize,
          res.statusCode >= 400 ? res.statusMessage : null,
        ]
      );
    } catch (error) {
      logger.error('Failed to log request', { error: error.message });
    }
  });

  next();
};

module.exports = { requestLogger };
