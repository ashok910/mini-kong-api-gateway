require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const { pool } = require('./config/database');
const { getRedis } = require('./config/redis');
const swaggerSpec = require('./config/swagger');
const logger = require('./config/logger');

const adminRoutes = require('./routes/admin');
const proxyRouter = require('./routes/proxy');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Core Middleware ──────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-API-Key', 'X-Admin-Key', 'Authorization'],
  exposedHeaders: ['X-RateLimit-Limit-minute', 'X-RateLimit-Remaining-minute', 'X-Cache', 'X-Upstream'],
}));
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined', {
  stream: { write: (msg) => logger.info(msg.trim()) },
  skip: (req) => req.path === '/health',
}));

app.set('trust proxy', true);

// ─── Health Check ─────────────────────────────────────────────────────────────
app.get('/health', async (req, res) => {
  const checks = { status: 'ok', timestamp: new Date().toISOString(), version: '1.0.0' };

  try {
    await pool.query('SELECT 1');
    checks.postgres = 'connected';
  } catch (e) {
    checks.postgres = 'error';
    checks.status = 'degraded';
  }

  try {
    await getRedis().ping();
    checks.redis = 'connected';
  } catch (e) {
    checks.redis = 'error';
    checks.status = 'degraded';
  }

  res.status(checks.status === 'ok' ? 200 : 503).json(checks);
});

// ─── Swagger Docs ─────────────────────────────────────────────────────────────
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  customCss: '.swagger-ui .topbar { background-color: #0f0f0f; } .swagger-ui .info h2 { color: #00ff88; }',
  customSiteTitle: 'Mini Kong API Docs',
}));

app.get('/api-docs.json', (req, res) => res.json(swaggerSpec));

// ─── Admin Routes (no rate limiting — admin only) ────────────────────────────
app.use('/admin', adminRoutes);

// ─── Proxy Routes (all authenticated traffic) ────────────────────────────────
// Mount proxy on root so path_prefix matching works
app.use('/', proxyRouter);

// ─── 404 Handler ──────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`,
    hint: 'Check /api-docs for available endpoints',
  });
});

// ─── Global Error Handler ─────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Unhandled error', { error: err.message, stack: err.stack });
  res.status(500).json({ error: 'Internal Server Error', message: err.message });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
if (require.main === module) {
  const server = app.listen(PORT, () => {
    logger.info(`🚀 Mini Kong Gateway running on port ${PORT}`);
    logger.info(`📚 API Docs: http://localhost:${PORT}/api-docs`);
    logger.info(`🔑 Admin API: http://localhost:${PORT}/admin`);
  });

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received, shutting down gracefully');
    server.close(() => {
      pool.end();
      process.exit(0);
    });
  });
}

module.exports = app;
