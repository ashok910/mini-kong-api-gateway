const express = require('express');
const router = express.Router();
const { authenticate } = require('../middleware/auth');
const { rateLimiter } = require('../middleware/rateLimiter');
const { requestLogger } = require('../middleware/logger');
const { resolveService, proxyRequest } = require('../middleware/proxy');
const { cacheMiddleware } = require('../middleware/cache');

/**
 * @swagger
 * /proxy/{path}:
 *   get:
 *     tags: [Proxy]
 *     summary: Proxy a GET request to an upstream service
 *     security: [{ ApiKeyAuth: [] }]
 *     parameters:
 *       - in: path
 *         name: path
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Proxied response from upstream
 *       401:
 *         description: Missing or invalid API key
 *       429:
 *         description: Rate limit exceeded
 *       502:
 *         description: Upstream service unreachable
 */

// All proxy routes go through the full middleware chain
router.use(
  authenticate,
  rateLimiter,
  requestLogger,
  resolveService,
  cacheMiddleware,
  proxyRequest
);

module.exports = router;
