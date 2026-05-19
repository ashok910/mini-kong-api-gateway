# ⚡ Mini Kong — API Gateway

A production-grade API gateway built from scratch. Reverse proxies any backend service and adds rate limiting, API key auth, request logging, and response caching — with a beautiful React admin dashboard.

```
┌─────────────┐     ┌──────────────────────────────────────┐     ┌──────────────┐
│   Clients   │────▶│           Mini Kong Gateway          │────▶│  Upstream    │
│             │     │  Auth → Rate Limit → Cache → Proxy   │     │  Services    │
└─────────────┘     └──────────────────────────────────────┘     └──────────────┘
                              │              │
                           Redis          Postgres
                      (rate limits,    (logs, keys,
                        caching)         services)
```

## Features

- 🔑 **API Key Auth** — Per-key rate limits (per minute/hour/day), service access control, expiry
- 🚦 **Redis Rate Limiting** — Sliding window algorithm, fails open if Redis is down
- ⚡ **Response Caching** — Per-service TTL, cache-hit headers, manual flush
- 📝 **Request Logging** — Full logs in PostgreSQL with API key, latency, cache hit
- 🔀 **Smart Proxy** — Retry logic with exponential backoff, timeout control, header forwarding
- 📊 **Admin Dashboard** — Live stats, traffic charts, service/key CRUD
- 📚 **Swagger Docs** — Auto-generated OpenAPI 3.0 at `/api-docs`
- 🧪 **Jest Tests** — Full integration test suite
- 🐳 **Docker Compose** — One command to run everything

---

## Quick Start

### Prerequisites
- Docker + Docker Compose
- OR: Node.js 18+, PostgreSQL 15, Redis 7

### With Docker (Recommended)

```bash
# Clone / unzip the project
cd mini-kong

# Start everything
docker compose up --build

# That's it! Services available at:
# Gateway:    http://localhost:3000
# Dashboard:  http://localhost:5173
# API Docs:   http://localhost:3000/api-docs
# Mock API:   http://localhost:4000
```

### Local Development (without Docker)

```bash
# 1. Start PostgreSQL and Redis (Docker just for infra)
docker compose up postgres redis -d

# 2. Gateway
cd gateway
cp .env.example .env
npm install
npm run dev        # runs on :3000

# 3. Dashboard (new terminal)
cd admin-dashboard
npm install
npm run dev        # runs on :5173
```

---

## Architecture

### Request Flow

```
Client Request
    │
    ▼
[1] Express Router
    │
    ▼
[2] Auth Middleware        — Validates X-API-Key header
    │  Redis cache (60s)     Falls back to PostgreSQL
    │
    ▼
[3] Rate Limiter           — Sliding window via Redis ZSET
    │  Per minute/hour/day   Sets X-RateLimit-* headers
    │
    ▼
[4] Request Logger         — Attaches to res.finish event
    │                        Writes to PostgreSQL async
    ▼
[5] Service Resolver       — Matches path_prefix in DB
    │                        Checks allowed_services
    ▼
[6] Cache Middleware        — GET only, Redis SETEX
    │                        Sets X-Cache: HIT/MISS
    ▼
[7] Proxy                  — node-fetch to upstream
    │  Retry w/ backoff      Strips auth header
    │                        Forwards X-Forwarded-For
    ▼
Upstream Response ──────── Cached if cache_ttl > 0
```

### Tech Stack

| Layer | Technology |
|-------|-----------|
| Gateway | Node.js + Express |
| Rate Limiting | Redis (ioredis, sliding window ZSET) |
| Caching | Redis (SETEX, per-service TTL) |
| Persistence | PostgreSQL (pg pool) |
| Admin UI | React + Recharts + Tailwind |
| Docs | Swagger UI + swagger-jsdoc |
| Tests | Jest + supertest |
| Containerisation | Docker + Docker Compose |

---

## API Reference

### Authentication

All proxy requests require:
```
X-API-Key: your-api-key-here
```

All admin requests require:
```
X-Admin-Key: admin-master-key-2024
```

### Default Credentials (development)

| Key | Value | Purpose |
|-----|-------|---------|
| Admin Key | `admin-master-key-2024` | Admin API access |
| Dev Key | `dev-test-key-12345` | Test proxying (30 req/min) |

### Proxy a Request

```bash
# GET through gateway to mock service
curl http://localhost:3000/api/mock/users \
  -H "X-API-Key: dev-test-key-12345"

# Response includes gateway headers:
# X-Cache: MISS (or HIT on subsequent requests)
# X-Upstream: mock-api
# X-RateLimit-Remaining-minute: 29
```

### Admin API Examples

```bash
# Register a new upstream service
curl -X POST http://localhost:3000/admin/services \
  -H "X-Admin-Key: admin-master-key-2024" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "my-backend",
    "target_url": "http://my-service:8080",
    "path_prefix": "/api/my-backend",
    "cache_ttl": 60,
    "timeout_ms": 5000
  }'

# Create an API key
curl -X POST http://localhost:3000/admin/keys \
  -H "X-Admin-Key: admin-master-key-2024" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Mobile App Key",
    "rate_limit_per_minute": 30,
    "rate_limit_per_hour": 500,
    "rate_limit_per_day": 5000,
    "allowed_services": ["my-backend"]
  }'

# View stats
curl http://localhost:3000/admin/stats \
  -H "X-Admin-Key: admin-master-key-2024"

# View logs
curl "http://localhost:3000/admin/logs?page=1&limit=20&status_code=429" \
  -H "X-Admin-Key: admin-master-key-2024"

# Flush cache for a service
curl -X POST http://localhost:3000/admin/services/{id}/cache/flush \
  -H "X-Admin-Key: admin-master-key-2024"
```

---

## Running Tests

```bash
cd gateway

# Make sure Postgres + Redis are running
docker compose up postgres redis -d

# Install dependencies
npm install

# Run tests
npm test

# With coverage
npm run test:coverage
```

Tests cover:
- Health check endpoint
- Authentication (missing key, invalid key)
- Admin authentication
- Service CRUD (create, duplicate detection, update, delete)
- API Key CRUD
- Pagination and filtering on logs
- Stats aggregation
- Proxy 404 for unregistered paths

---

## Plugging In Your Own Service

1. **Register your service** via the dashboard or API:
   ```json
   {
     "name": "my-project",
     "target_url": "http://localhost:YOUR_PORT",
     "path_prefix": "/api/my-project",
     "cache_ttl": 30
   }
   ```

2. **Create an API key** with appropriate rate limits

3. **Send requests** through the gateway:
   ```
   http://localhost:3000/api/my-project/your-endpoint
   ```

4. Watch live traffic in the dashboard at `http://localhost:5173`

---

## Rate Limiting Details

The gateway uses a **sliding window** algorithm backed by Redis sorted sets:

- Each request adds a timestamped entry to a ZSET
- Entries older than the window are removed before counting
- Three independent windows: per-minute, per-hour, per-day
- All three checked atomically via Redis pipeline
- **Fails open** — if Redis is unavailable, requests pass through

Response headers on every request:
```
X-RateLimit-Limit-minute: 60
X-RateLimit-Remaining-minute: 45
X-RateLimit-Limit-hour: 1000
X-RateLimit-Remaining-hour: 980
```

---

## Caching Details

- Only GET requests are cached
- Cache key: `cache:{service_id}:{full_url_with_query}`
- TTL configured per service (`cache_ttl` in seconds, 0 = disabled)
- Cache invalidated automatically on service update/delete
- Manual flush via `/admin/services/{id}/cache/flush`
- `X-Cache: HIT` header on cached responses (measurably faster!)

---

## Production Checklist

- [ ] Change `ADMIN_API_KEY` to a strong random value
- [ ] Use strong `JWT_SECRET`
- [ ] Set `NODE_ENV=production`
- [ ] Put gateway behind TLS (nginx/caddy reverse proxy)
- [ ] Configure Redis persistence (`appendonly yes`)
- [ ] Set up PostgreSQL backups
- [ ] Tune rate limits per your traffic
- [ ] Configure log retention (partition `request_logs` by date)

---

## Project Structure

```
mini-kong/
├── docker-compose.yml
├── docker/
│   ├── init.sql           # Database schema + seed data
│   └── mock-service.js    # Example backend to proxy
├── gateway/
│   ├── src/
│   │   ├── index.js       # Express app entry point
│   │   ├── config/
│   │   │   ├── database.js
│   │   │   ├── redis.js
│   │   │   ├── logger.js
│   │   │   └── swagger.js
│   │   ├── middleware/
│   │   │   ├── auth.js        # API key validation
│   │   │   ├── rateLimiter.js # Sliding window Redis
│   │   │   ├── logger.js      # Request/response logging
│   │   │   ├── cache.js       # Redis response cache
│   │   │   └── proxy.js       # Upstream proxy + retry
│   │   └── routes/
│   │       ├── admin.js   # CRUD for services, keys, logs, stats
│   │       └── proxy.js   # All proxied traffic
│   └── tests/
│       └── gateway.test.js
└── admin-dashboard/
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   ├── index.css
    │   ├── pages/
    │   │   ├── Dashboard.jsx  # Live stats + charts
    │   │   ├── Services.jsx   # Service management
    │   │   ├── ApiKeys.jsx    # Key management
    │   │   └── Logs.jsx       # Request log viewer
    │   └── services/
    │       └── api.js         # API layer
    ├── Dockerfile
    └── nginx.conf
```
