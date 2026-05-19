const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'Mini Kong API Gateway',
      version: '1.0.0',
      description: `
## Mini Kong — A production-grade API Gateway

A reverse proxy that sits in front of any backend service and provides:
- 🔑 **API Key Authentication** — Generate and manage API keys with fine-grained control
- 🚦 **Rate Limiting** — Per-key rate limits (per minute / hour / day) backed by Redis
- 📝 **Request Logging** — Full request/response logging persisted in PostgreSQL  
- ⚡ **Response Caching** — Redis-backed caching with configurable TTL per service
- 🔀 **Reverse Proxy** — Intelligent proxying to registered upstream services

### Authentication
All API requests (except admin routes) require an \`X-API-Key\` header.

### Admin Routes
Admin routes require the \`X-Admin-Key\` header with the master admin key.
      `,
      contact: {
        name: 'Mini Kong',
        url: 'http://localhost:5173',
      },
    },
    servers: [
      { url: 'http://localhost:3000', description: 'Local Gateway' },
    ],
    components: {
      securitySchemes: {
        ApiKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-API-Key',
        },
        AdminKeyAuth: {
          type: 'apiKey',
          in: 'header',
          name: 'X-Admin-Key',
        },
      },
    },
  },
  apis: ['./src/routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);
module.exports = swaggerSpec;
