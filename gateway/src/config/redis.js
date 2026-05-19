const Redis = require('ioredis');

let redis;

const getRedis = () => {
  if (!redis) {
    redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379', {
      maxRetriesPerRequest: 3,
      retryDelayOnFailover: 100,
      enableReadyCheck: true,
      lazyConnect: false,
    });

    redis.on('connect', () => console.log('✅ Redis connected'));
    redis.on('error', (err) => console.error('Redis error:', err.message));
    redis.on('close', () => console.warn('Redis connection closed'));
  }
  return redis;
};

module.exports = { getRedis };
