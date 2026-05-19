const express = require('express');
const router = express.Router();
const { query } = require('../config/database');
const { getRedis } = require('../config/redis');
const { authenticateAdmin } = require('../middleware/auth');
const { invalidateServiceCache } = require('../middleware/cache');
const { v4: uuidv4 } = require('uuid');

router.use(authenticateAdmin);

// ─── SERVICES ────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /admin/services:
 *   get:
 *     tags: [Admin - Services]
 *     summary: List all registered services
 *     security: [{ AdminKeyAuth: [] }]
 *     responses:
 *       200:
 *         description: List of services
 */
router.get('/services', async (req, res) => {
  try {
    const result = await query('SELECT * FROM services ORDER BY created_at DESC');
    res.json({ services: result.rows, total: result.rowCount });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * @swagger
 * /admin/services:
 *   post:
 *     tags: [Admin - Services]
 *     summary: Register a new upstream service
 *     security: [{ AdminKeyAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name, target_url, path_prefix]
 *             properties:
 *               name: { type: string }
 *               description: { type: string }
 *               target_url: { type: string }
 *               path_prefix: { type: string }
 *               cache_ttl: { type: integer }
 *               timeout_ms: { type: integer }
 *               strip_prefix: { type: boolean }
 *     responses:
 *       201:
 *         description: Service created
 */
router.post('/services', async (req, res) => {
  const { name, description, target_url, path_prefix, cache_ttl = 0, timeout_ms = 30000, retry_count = 3, strip_prefix = true } = req.body;
  if (!name || !target_url || !path_prefix) {
    return res.status(400).json({ error: 'name, target_url, path_prefix are required' });
  }
  try {
    const result = await query(
      `INSERT INTO services (name, description, target_url, path_prefix, cache_ttl, timeout_ms, retry_count, strip_prefix)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [name, description, target_url, path_prefix, cache_ttl, timeout_ms, retry_count, strip_prefix]
    );
    res.status(201).json({ service: result.rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(409).json({ error: 'Service name or path_prefix already exists' });
    res.status(500).json({ error: e.message });
  }
});

/**
 * @swagger
 * /admin/services/{id}:
 *   put:
 *     tags: [Admin - Services]
 *     summary: Update a service
 *     security: [{ AdminKeyAuth: [] }]
 */
router.put('/services/:id', async (req, res) => {
  const { name, description, target_url, path_prefix, cache_ttl, timeout_ms, retry_count, strip_prefix, is_active } = req.body;
  try {
    const result = await query(
      `UPDATE services SET name=$1, description=$2, target_url=$3, path_prefix=$4,
       cache_ttl=$5, timeout_ms=$6, retry_count=$7, strip_prefix=$8, is_active=$9
       WHERE id=$10 RETURNING *`,
      [name, description, target_url, path_prefix, cache_ttl, timeout_ms, retry_count, strip_prefix, is_active, req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: 'Service not found' });

    // Invalidate cache if cache settings changed
    await invalidateServiceCache(req.params.id);
    res.json({ service: result.rows[0] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * @swagger
 * /admin/services/{id}:
 *   delete:
 *     tags: [Admin - Services]
 *     summary: Delete a service
 *     security: [{ AdminKeyAuth: [] }]
 */
router.delete('/services/:id', async (req, res) => {
  try {
    await invalidateServiceCache(req.params.id);
    const result = await query('DELETE FROM services WHERE id=$1 RETURNING name', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'Service not found' });
    res.json({ message: `Service "${result.rows[0].name}" deleted` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

router.post('/services/:id/cache/flush', async (req, res) => {
  try {
    const count = await invalidateServiceCache(req.params.id);
    res.json({ message: `Flushed ${count} cache entries` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── API KEYS ─────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /admin/keys:
 *   get:
 *     tags: [Admin - API Keys]
 *     summary: List all API keys
 *     security: [{ AdminKeyAuth: [] }]
 */
router.get('/keys', async (req, res) => {
  try {
    const result = await query('SELECT * FROM api_keys ORDER BY created_at DESC');
    // Mask keys for security
    const keys = result.rows.map(k => ({ ...k, key: k.key.substring(0, 8) + '...' }));
    res.json({ keys, total: result.rowCount });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * @swagger
 * /admin/keys:
 *   post:
 *     tags: [Admin - API Keys]
 *     summary: Create a new API key
 *     security: [{ AdminKeyAuth: [] }]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string }
 *               description: { type: string }
 *               rate_limit_per_minute: { type: integer, default: 60 }
 *               rate_limit_per_hour: { type: integer, default: 1000 }
 *               rate_limit_per_day: { type: integer, default: 10000 }
 *               expires_at: { type: string, format: date-time }
 *               allowed_services: { type: array, items: { type: string } }
 */
router.post('/keys', async (req, res) => {
  const {
    name, description,
    rate_limit_per_minute = 60,
    rate_limit_per_hour = 1000,
    rate_limit_per_day = 10000,
    expires_at = null,
    allowed_services = null,
  } = req.body;

  if (!name) return res.status(400).json({ error: 'name is required' });

  const key = `mk_${uuidv4().replace(/-/g, '')}`;
  try {
    const result = await query(
      `INSERT INTO api_keys (key, name, description, rate_limit_per_minute, rate_limit_per_hour, rate_limit_per_day, expires_at, allowed_services)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [key, name, description, rate_limit_per_minute, rate_limit_per_hour, rate_limit_per_day, expires_at, allowed_services]
    );
    res.status(201).json({ apiKey: result.rows[0] }); // Return full key ONCE
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * @swagger
 * /admin/keys/{id}:
 *   put:
 *     tags: [Admin - API Keys]
 *     summary: Update an API key
 *     security: [{ AdminKeyAuth: [] }]
 */
router.put('/keys/:id', async (req, res) => {
  const { name, description, is_active, rate_limit_per_minute, rate_limit_per_hour, rate_limit_per_day, expires_at, allowed_services } = req.body;
  try {
    const result = await query(
      `UPDATE api_keys SET name=$1, description=$2, is_active=$3, rate_limit_per_minute=$4,
       rate_limit_per_hour=$5, rate_limit_per_day=$6, expires_at=$7, allowed_services=$8
       WHERE id=$9 RETURNING *`,
      [name, description, is_active, rate_limit_per_minute, rate_limit_per_hour, rate_limit_per_day, expires_at, allowed_services, req.params.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: 'API key not found' });

    // Bust cache for this key
    const redis = getRedis();
    const keyRow = result.rows[0];
    await redis.del(`apikey:${keyRow.key}`).catch(() => {});
    res.json({ apiKey: { ...result.rows[0], key: result.rows[0].key.substring(0, 8) + '...' } });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

/**
 * @swagger
 * /admin/keys/{id}:
 *   delete:
 *     tags: [Admin - API Keys]
 *     summary: Delete an API key
 *     security: [{ AdminKeyAuth: [] }]
 */
router.delete('/keys/:id', async (req, res) => {
  try {
    const result = await query('DELETE FROM api_keys WHERE id=$1 RETURNING name', [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: 'API key not found' });
    res.json({ message: `API key "${result.rows[0].name}" deleted` });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── LOGS ─────────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /admin/logs:
 *   get:
 *     tags: [Admin - Logs]
 *     summary: Retrieve request logs with pagination and filters
 *     security: [{ AdminKeyAuth: [] }]
 */
router.get('/logs', async (req, res) => {
  const { page = 1, limit = 50, service_id, status_code, api_key_id, since } = req.query;
  const offset = (page - 1) * limit;

  let whereClause = 'WHERE 1=1';
  const params = [];

  if (service_id) { params.push(service_id); whereClause += ` AND l.service_id = $${params.length}`; }
  if (status_code) { params.push(parseInt(status_code)); whereClause += ` AND l.status_code = $${params.length}`; }
  if (api_key_id) { params.push(api_key_id); whereClause += ` AND l.api_key_id = $${params.length}`; }
  if (since) { params.push(since); whereClause += ` AND l.created_at > $${params.length}`; }

  try {
    params.push(parseInt(limit), offset);
    const result = await query(
      `SELECT l.*, k.name as key_name, s.name as service_name
       FROM request_logs l
       LEFT JOIN api_keys k ON l.api_key_id = k.id
       LEFT JOIN services s ON l.service_id = s.id
       ${whereClause}
       ORDER BY l.created_at DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    const countResult = await query(
      `SELECT COUNT(*) FROM request_logs l ${whereClause}`,
      params.slice(0, -2)
    );

    res.json({
      logs: result.rows,
      total: parseInt(countResult.rows[0].count),
      page: parseInt(page),
      limit: parseInt(limit),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ─── STATS ────────────────────────────────────────────────────────────────────

/**
 * @swagger
 * /admin/stats:
 *   get:
 *     tags: [Admin - Stats]
 *     summary: Get aggregated gateway statistics
 *     security: [{ AdminKeyAuth: [] }]
 */
router.get('/stats', async (req, res) => {
  try {
    const [overview, byService, byStatus, timeSeries, topKeys] = await Promise.all([
      query(`
        SELECT
          COUNT(*) as total_requests,
          COUNT(*) FILTER (WHERE status_code < 400) as successful,
          COUNT(*) FILTER (WHERE status_code >= 400) as errors,
          COUNT(*) FILTER (WHERE cache_hit = true) as cache_hits,
          ROUND(AVG(response_time_ms)) as avg_response_ms,
          ROUND(MIN(response_time_ms)) as min_response_ms,
          ROUND(MAX(response_time_ms)) as max_response_ms,
          ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms)) as p95_response_ms
        FROM request_logs
        WHERE created_at > NOW() - INTERVAL '24 hours'
      `),
      query(`
        SELECT s.name, COUNT(*) as requests,
               ROUND(AVG(l.response_time_ms)) as avg_ms,
               COUNT(*) FILTER (WHERE l.status_code >= 400) as errors
        FROM request_logs l
        LEFT JOIN services s ON l.service_id = s.id
        WHERE l.created_at > NOW() - INTERVAL '24 hours'
        GROUP BY s.name ORDER BY requests DESC LIMIT 10
      `),
      query(`
        SELECT status_code, COUNT(*) as count
        FROM request_logs
        WHERE created_at > NOW() - INTERVAL '24 hours'
        GROUP BY status_code ORDER BY count DESC
      `),
      query(`
        SELECT
          date_trunc('hour', created_at) as hour,
          COUNT(*) as requests,
          ROUND(AVG(response_time_ms)) as avg_ms,
          COUNT(*) FILTER (WHERE cache_hit = true) as cache_hits
        FROM request_logs
        WHERE created_at > NOW() - INTERVAL '24 hours'
        GROUP BY hour ORDER BY hour ASC
      `),
      query(`
        SELECT k.name, COUNT(*) as requests
        FROM request_logs l
        LEFT JOIN api_keys k ON l.api_key_id = k.id
        WHERE l.created_at > NOW() - INTERVAL '24 hours'
        GROUP BY k.name ORDER BY requests DESC LIMIT 5
      `),
    ]);

    res.json({
      overview: overview.rows[0],
      byService: byService.rows,
      byStatus: byStatus.rows,
      timeSeries: timeSeries.rows,
      topKeys: topKeys.rows,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Redis info
router.get('/redis/info', async (req, res) => {
  try {
    const redis = getRedis();
    const info = await redis.info('all');
    const keys = await redis.dbsize();
    res.json({ info: info.split('\r\n').filter(Boolean), totalKeys: keys });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

module.exports = router;
