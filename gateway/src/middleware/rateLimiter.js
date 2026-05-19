const { getRedis } = require('../config/redis');
const logger = require('../config/logger');

/**
 * Redis-backed sliding window rate limiter.
 * Tracks requests per minute, per hour, and per day per API key.
 */
const rateLimiter = async (req, res, next) => {
  if (!req.apiKey) return next();

  const redis = getRedis();
  const keyId = req.apiKey.id;
  const now = Date.now();

  const windows = [
    { name: 'minute', duration: 60, limit: req.apiKey.rate_limit_per_minute },
    { name: 'hour',   duration: 3600, limit: req.apiKey.rate_limit_per_hour },
    { name: 'day',    duration: 86400, limit: req.apiKey.rate_limit_per_day },
  ];

  try {
    const pipeline = redis.pipeline();

    for (const w of windows) {
      const key = `rl:${keyId}:${w.name}`;
      const windowStart = now - w.duration * 1000;
      pipeline.zremrangebyscore(key, '-inf', windowStart);
      pipeline.zcard(key);
      pipeline.zadd(key, now, `${now}-${Math.random()}`);
      pipeline.expire(key, w.duration + 1);
    }

    const results = await pipeline.exec();

    // Parse results: [removeResult, countResult, addResult, expireResult] * windows.length
    const headers = {};
    for (let i = 0; i < windows.length; i++) {
      const w = windows[i];
      const count = results[i * 4 + 1][1]; // zcard result

      headers[`X-RateLimit-Limit-${w.name}`] = w.limit;
      headers[`X-RateLimit-Remaining-${w.name}`] = Math.max(0, w.limit - count);

      if (count >= w.limit) {
        const retryAfter = w.duration;
        return res.status(429).json({
          error: 'Too Many Requests',
          message: `Rate limit exceeded: ${count}/${w.limit} requests per ${w.name}`,
          retryAfter,
          window: w.name,
          limit: w.limit,
          current: count,
        });
      }
    }

    // Set rate limit headers
    Object.entries(headers).forEach(([k, v]) => res.set(k, v));
    next();
  } catch (error) {
    logger.error('Rate limiter error', { error: error.message });
    // Fail open — don't block requests if Redis is down
    next();
  }
};

module.exports = { rateLimiter };
