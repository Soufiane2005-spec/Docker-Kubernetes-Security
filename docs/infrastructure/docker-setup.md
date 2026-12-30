# Docker Infrastructure — SecureKube

## 1. Architecture

The application consists of three services:

- **Frontend:** Nginx serving the HTML interface.
- **Backend:** FastAPI providing REST API endpoints.
- **Database:** PostgreSQL 16 storing application data.

Communication:

`Browser → Nginx → FastAPI → PostgreSQL`

## 2. Docker Images

| Service | Image | Internal Port |
|---|---|---|
| Frontend | securekube-frontend:1.0 | 80 |
| Backend | securekube-backend:1.0 | 8000 |
| Database | postgres:16-alpine | 5432 |

## 3. API Endpoints

| Endpoint | Purpose |
|---|---|
| `/` | Backend information |
| `/health` | Backend health check |
| `/db-check` | Database connectivity check |

Frontend API routes are exposed through Nginx:

- `/api/health`
- `/api/db-check`

## 4. Security Measures

- Backend runs as a non-root user.
- Database credentials are provided through environment variables.
- `.env` is excluded from Git.
- PostgreSQL data is persisted using a Docker volume.
- Backend and database are not directly exposed to the host.
- Nginx acts as a reverse proxy.

## 5. Execution

```bash
docker compose --env-file infrastructure/docker/.env -f infrastructure/docker/docker-compose.yml up -d --build
```

## 6. Verification

```bash
docker compose --env-file infrastructure/docker/.env -f infrastructure/docker/docker-compose.yml ps
```

Application URL: `http://localhost:18080`

Expected health responses:

```json
{"status":"healthy"}
```

```json
{"database":"connected","status":"healthy"}
```