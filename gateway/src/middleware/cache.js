const { getRedis } = require('../config/redis');
const logger = require('../config/logger');

/**
 * Redis-backed response cache.
 * Only caches GET requests. Uses service-level TTL configuration.
 */
const cacheMiddleware = async (req, res, next) => {
  // Only cache GET requests
  if (req.method !== 'GET') return next();

  const service = req.matchedService;
  if (!service || !service.cache_ttl || service.cache_ttl <= 0) return next();

  const redis = getRedis();
  const cacheKey = `cache:${service.id}:${req.originalUrl}`;

  try {
    const cached = await redis.get(cacheKey);
    if (cached) {
      const { body, statusCode, headers } = JSON.parse(cached);
      req.cacheHit = true;
      res.set('X-Cache', 'HIT');
      res.set('X-Cache-TTL', service.cache_ttl);
      if (headers) {
        Object.entries(headers).forEach(([k, v]) => {
          if (!['content-length', 'transfer-encoding'].includes(k.toLowerCase())) {
            res.set(k, v);
          }
        });
      }
      return res.status(statusCode).json(body);
    }
  } catch (err) {
    logger.warn('Cache read error', { error: err.message });
  }

  // Intercept response to cache it
  const originalJson = res.json.bind(res);
  res.json = function (body) {
    if (res.statusCode >= 200 && res.statusCode < 300) {
      const toCache = {
        body,
        statusCode: res.statusCode,
        headers: { 'content-type': 'application/json' },
      };
      redis.setex(cacheKey, service.cache_ttl, JSON.stringify(toCache)).catch((e) =>
        logger.warn('Cache write error', { error: e.message })
      );
    }
    res.set('X-Cache', 'MISS');
    req.cacheHit = false;
    return originalJson(body);
  };

  next();
};

/**
 * Invalidate all cache entries for a given service.
 */
const invalidateServiceCache = async (serviceId) => {
  const redis = getRedis();
  const pattern = `cache:${serviceId}:*`;
  const keys = await redis.keys(pattern);
  if (keys.length > 0) {
    await redis.del(...keys);
  }
  return keys.length;
};

module.exports = { cacheMiddleware, invalidateServiceCache };
