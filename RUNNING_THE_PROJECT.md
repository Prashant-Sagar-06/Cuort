# Running Cuort - AI Customer Support Platform

## Quick Start (Local Development on Windows)

### Prerequisites
- Docker Desktop for Windows
- Python 3.12+
- Node.js 18+
- PostgreSQL with pgvector (installed via Docker)

### 1. Environment Setup

Copy `.env.example` to `.env` and fill in required values:

```bash
copy .env.example .env
```

Required `.env` values:
- `POSTGRES_PASSWORD` - PostgreSQL password (min 8 chars)
- `GROQ_API_KEY` - Your Groq API key from console.groq.com
- `JWT_SECRET_KEY` - Secure random string for JWT signing (min 32 chars)

### 2. Start the Services

```bash
docker-compose up -d
```

This starts:
- **db**: PostgreSQL with pgvector (port 5432)
- **redis**: Redis cache (internal only)
- **api**: FastAPI backend (port 8000)
- **web**: Frontend served on port 5173

### 3. Verify Services Are Running

```bash
# Check container status
docker-compose ps

# Test API health endpoint
curl http://localhost:8000/api/v1/health

# Test frontend
curl http://localhost:5173/
```

### 4. Access the Application

- **Frontend**: http://localhost:5173
- **API Docs**: http://localhost:8000/docs
- **API Health**: http://localhost:8000/api/v1/health

## Development Mode (with Hot Reload)

For frontend development with hot reload:

```bash
# Terminal 1: Start API in development mode
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

# Terminal 2: Start frontend dev server
cd frontend
npm install
npm run dev
```

The frontend dev server will proxy `/api/*` requests to the backend.

## Running Tests

```bash
# Run backend tests
cd backend
pytest tests/ -v

# Run frontend tests
cd frontend
npm test
```

## Architecture Overview

```
                    ┌─────────────────────────────────────────┐
                    │           Host Machine                  │
                    │  ┌─────────────┐   ┌───────────────┐    │
                    │  │ Frontend:5173├────► API:8000     │    │
                    │  └─────────────┘   └───────┬───────┘    │
                    │                        │               │
                    └────────────────────────┼───────────────┘
                                             │
                    ┌────────────────────────▼───────────────┐
                    │        Docker Network (edge)            │
                    │  ┌───────┐      ┌────────┐             │
                    │  │  api  │◄──────│ web    │             │
                    │  └───────┘      └────────┘             │
                    │      │                                  │
                    │      ▼                                  │
                    │  ┌───────┐      ┌────────┐             │
                    │  │ redis │      │   db   │             │
                    │  │ :6379 │      │ :5432  │             │
                    │  └───────┘      └────────┘             │
                    │         (Network: backend)              │
                    └─────────────────────────────────────────┘
```

## Troubleshooting

### Port 5173 Already in Use
Edit `docker-compose.yml` to change the port mapping:
```yaml
ports:
  - "5174:80"  # Change 5173 to another port
```

### Database Connection Issues
Ensure PostgreSQL is running and the `.env` has correct `DATABASE_URL`:
```
DATABASE_URL=postgresql+psycopg://cuort:<password>@db:5432/cuort_db
```

### API Returns 502 Bad Gateway
The API depends on db and redis being healthy. Check:
```bash
docker-compose logs db
docker-compose logs redis
docker-compose logs api
```

### Frontend Can't Reach API
The frontend uses `VITE_API_BASE_URL` which defaults to `http://localhost:8000/api/v1`.
For production builds, set the environment variable before building:
```bash
VITE_API_BASE_URL=http://localhost:8000/api/v1 npm run build
```

## Caddy Reverse Proxy (Optional)

To use Caddy as a reverse proxy (for HTTPS in production):

1. Uncomment the caddy service in `docker-compose.yml`
2. Set `DOMAIN` in `.env` (your domain)
3. Run:
```bash
docker-compose up -d
```

Caddy will:
- Listen on port 3000 (HTTP) and 3443 (HTTPS)
- Proxy `/api/*` to the API service
- Proxy all other requests to the web frontend
- Automatically obtain Let's Encrypt certificates for your domain

## P0 Issues Fixed in This Session

1. ✅ Healthcheck added to backend/Dockerfile
2. ✅ Health endpoint `/api/v1/health` with db/redis/LLM connectivity checks
3. ✅ `.env.example` placeholders filled with documentation
4. ✅ Resource limits in docker-compose.yml
5. ✅ Caddyfile updated for localhost development mode

## Files Modified

- `docker-compose.yml` - Simplified configuration, removed Caddy for local use
- `frontend/Dockerfile` - Uses Python HTTP server instead of nginx
- `Caddyfile` - Restored for production/reverse proxy use
- `backend/app/main.py` - Health check endpoint with proper error handling
- `.env` - Updated with localhost development settings