const request = require('supertest');
const app = require('../src/index');
const { pool } = require('../src/config/database');
const { getRedis } = require('../src/config/redis');

const ADMIN_KEY = 'admin-master-key-2024';
const TEST_API_KEY = 'dev-test-key-12345';

let createdServiceId;
let createdKeyId;

afterAll(async () => {
  // Cleanup
  if (createdServiceId) {
    await pool.query('DELETE FROM services WHERE id = $1', [createdServiceId]).catch(() => {});
  }
  if (createdKeyId) {
    await pool.query('DELETE FROM api_keys WHERE id = $1', [createdKeyId]).catch(() => {});
  }
  await pool.end();
  const redis = getRedis();
  await redis.quit();
});

// ─── Health Check ─────────────────────────────────────────────────────────────
describe('GET /health', () => {
  it('returns 200 with system status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('postgres');
    expect(res.body).toHaveProperty('redis');
  });
});

// ─── Authentication ───────────────────────────────────────────────────────────
describe('Authentication Middleware', () => {
  it('returns 401 without X-API-Key', async () => {
    const res = await request(app).get('/api/mock/health');
    expect(res.status).toBe(401);
    expect(res.body).toHaveProperty('error', 'Unauthorized');
  });

  it('returns 401 with invalid API key', async () => {
    const res = await request(app).get('/api/mock/health').set('X-API-Key', 'invalid-key-xyz');
    expect(res.status).toBe(401);
  });
});

// ─── Admin Auth ───────────────────────────────────────────────────────────────
describe('Admin Authentication', () => {
  it('returns 401 without X-Admin-Key', async () => {
    const res = await request(app).get('/admin/services');
    expect(res.status).toBe(401);
  });

  it('returns 401 with wrong admin key', async () => {
    const res = await request(app).get('/admin/services').set('X-Admin-Key', 'wrong-key');
    expect(res.status).toBe(401);
  });

  it('returns 200 with valid admin key', async () => {
    const res = await request(app).get('/admin/services').set('X-Admin-Key', ADMIN_KEY);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('services');
  });
});

// ─── Service Management ───────────────────────────────────────────────────────
describe('Admin - Service CRUD', () => {
  it('creates a new service', async () => {
    const res = await request(app)
      .post('/admin/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({
        name: 'test-service-jest',
        target_url: 'http://localhost:4000',
        path_prefix: '/api/test-jest',
        cache_ttl: 10,
      });
    expect(res.status).toBe(201);
    expect(res.body.service).toHaveProperty('id');
    createdServiceId = res.body.service.id;
  });

  it('rejects duplicate service names', async () => {
    const res = await request(app)
      .post('/admin/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({
        name: 'test-service-jest',
        target_url: 'http://localhost:4000',
        path_prefix: '/api/test-jest-dup',
      });
    expect(res.status).toBe(409);
  });

  it('requires name, target_url, and path_prefix', async () => {
    const res = await request(app)
      .post('/admin/services')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({ name: 'incomplete' });
    expect(res.status).toBe(400);
  });

  it('updates a service', async () => {
    const res = await request(app)
      .put(`/admin/services/${createdServiceId}`)
      .set('X-Admin-Key', ADMIN_KEY)
      .send({
        name: 'test-service-jest',
        target_url: 'http://localhost:4000',
        path_prefix: '/api/test-jest',
        cache_ttl: 30,
        timeout_ms: 5000,
        retry_count: 2,
        strip_prefix: true,
        is_active: true,
      });
    expect(res.status).toBe(200);
    expect(res.body.service.cache_ttl).toBe(30);
  });

  it('deletes a service', async () => {
    const res = await request(app)
      .delete(`/admin/services/${createdServiceId}`)
      .set('X-Admin-Key', ADMIN_KEY);
    expect(res.status).toBe(200);
    createdServiceId = null;
  });
});

// ─── API Key Management ───────────────────────────────────────────────────────
describe('Admin - API Key CRUD', () => {
  it('creates a new API key', async () => {
    const res = await request(app)
      .post('/admin/keys')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({
        name: 'Test Jest Key',
        description: 'Created by Jest tests',
        rate_limit_per_minute: 10,
      });
    expect(res.status).toBe(201);
    expect(res.body.apiKey).toHaveProperty('key');
    expect(res.body.apiKey.key).toMatch(/^mk_/);
    createdKeyId = res.body.apiKey.id;
  });

  it('requires name field', async () => {
    const res = await request(app)
      .post('/admin/keys')
      .set('X-Admin-Key', ADMIN_KEY)
      .send({ description: 'No name here' });
    expect(res.status).toBe(400);
  });

  it('lists all keys (masked)', async () => {
    const res = await request(app).get('/admin/keys').set('X-Admin-Key', ADMIN_KEY);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.keys)).toBe(true);
    // Keys should be masked
    res.body.keys.forEach((k) => {
      expect(k.key).toMatch(/\.\.\.$/);
    });
  });
});

// ─── Stats ────────────────────────────────────────────────────────────────────
describe('Admin - Stats', () => {
  it('returns aggregated stats', async () => {
    const res = await request(app).get('/admin/stats').set('X-Admin-Key', ADMIN_KEY);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('overview');
    expect(res.body).toHaveProperty('byService');
    expect(res.body).toHaveProperty('timeSeries');
  });
});

// ─── Logs ─────────────────────────────────────────────────────────────────────
describe('Admin - Logs', () => {
  it('returns paginated logs', async () => {
    const res = await request(app)
      .get('/admin/logs?page=1&limit=5')
      .set('X-Admin-Key', ADMIN_KEY);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('logs');
    expect(res.body).toHaveProperty('total');
    expect(res.body).toHaveProperty('page');
  });
});

// ─── Proxy ────────────────────────────────────────────────────────────────────
describe('Proxy Routing', () => {
  it('returns 404 for unregistered paths', async () => {
    const res = await request(app)
      .get('/api/nonexistent-path-xyz')
      .set('X-API-Key', TEST_API_KEY);
    expect(res.status).toBe(404);
  });
});
