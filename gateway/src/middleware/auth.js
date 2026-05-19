const { query } = require('../config/database');
const { getRedis } = require('../config/redis');
const logger = require('../config/logger');

const CACHE_TTL = 60; // Cache API key lookups for 60s

/**
 * Authenticate request using X-API-Key header.
 * Caches key lookups in Redis for performance.
 */
const authenticate = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'];

  if (!apiKey) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'Missing X-API-Key header',
      docs: '/api-docs',
    });
  }

  try {
    const redis = getRedis();
    const cacheKey = `apikey:${apiKey}`;

    // Try Redis cache first
    let keyData = null;
    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        keyData = JSON.parse(cached);
      }
    } catch (redisErr) {
      logger.warn('Redis cache miss for API key lookup', { error: redisErr.message });
    }

    // Fall back to DB
    if (!keyData) {
      const result = await query(
        `SELECT id, key, name, is_active, rate_limit_per_minute, 
                rate_limit_per_hour, rate_limit_per_day, allowed_services, expires_at
         FROM api_keys WHERE key = $1`,
        [apiKey]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({ error: 'Unauthorized', message: 'Invalid API key' });
      }

      keyData = result.rows[0];

      // Cache in Redis
      try {
        await redis.setex(cacheKey, CACHE_TTL, JSON.stringify(keyData));
      } catch (e) {
        logger.warn('Failed to cache API key', { error: e.message });
      }
    }

    if (!keyData.is_active) {
      return res.status(403).json({ error: 'Forbidden', message: 'API key is disabled' });
    }

    if (keyData.expires_at && new Date(keyData.expires_at) < new Date()) {
      return res.status(403).json({ error: 'Forbidden', message: 'API key has expired' });
    }

    req.apiKey = keyData;
    next();
  } catch (error) {
    logger.error('Authentication error', { error: error.message });
    res.status(500).json({ error: 'Internal Server Error', message: 'Authentication service unavailable' });
  }
};

/**
 * Admin authentication middleware — uses X-Admin-Key header.
 */
const authenticateAdmin = (req, res, next) => {
  const adminKey = req.headers['x-admin-key'];
  const masterKey = process.env.ADMIN_API_KEY || 'admin-master-key-2024';

  if (!adminKey || adminKey !== masterKey) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid admin key' });
  }

  next();
};

module.exports = { authenticate, authenticateAdmin };
