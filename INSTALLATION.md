# SecureStories — Full update

This archive is an additive update for the existing Docker-Kubernetes-Security repository. Extract it at the repository root. It replaces the application code and the Compose definition, without touching the existing .env, .git, audit, or Kubernetes files. The Compose name, database credentials and named volume are unchanged.

## Existing installation (Windows PowerShell)

1. In the old running project, optionally create a database backup outside Git:
   `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env exec postgres pg_dump -U securestories -d securestories -f /tmp/securestories-backup.sql`
   `docker cp securestories-postgres-1:/tmp/securestories-backup.sql "$HOME/securestories-backup.sql"`
   This file includes password hashes. Keep it private.
2. Stop the old project with `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env down`. Do not use -v.
3. Extract the archive into the repository root with Expand-Archive -Force.
4. Check `git check-ignore -v infrastructure/.env`. Keep the existing .env and credentials.
5. Validate: `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env config --quiet`.
6. Build: `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env build backend frontend`.
7. Start: `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env up -d --no-build`.
8. The one-shot migrate service must exit with code 0. Check its logs and all containers with `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env logs migrate` and `docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env ps -a`.
9. Open http://localhost:8085 and refresh with Ctrl+F5.

Existing users and story records are preserved. Existing cookies from the old session design are no longer valid: sign in again. Existing admin retains the original password. Public sign-up can only create readers. The database unique index allows at most one admin; migration fails safely if there is already more than one.

## New installation

Populate .env from .env.example using a local random password and key. Init scripts create stories and users; the migrate job imports cover images, adds genres, favorites and sessions. Provision the first admin with:
`docker compose -f infrastructure/docker-compose.yml --env-file infrastructure/.env run --rm --no-deps backend python create_user.py admin admin`.
This is unnecessary for the existing installation.

## Data model
- users: usernames, scrypt password hashes, role.
- stories: title, content, genre, persistent cover key, timestamps.
- images: JPEG bytes (BYTEA), labels, kind; three covers and a hero. The initial artwork exists in the build context for reproducible seeding. The decorative login background also ships as a static asset.
- favorites: per-user story relationship.
- auth_sessions: hashed session tokens, CSRF tokens, expiry. Logout revokes the database session.

## Security and testing
This is a local lab with loopback-only exposure, not a production service. HTTPS, rate limiting, separate least-privilege DB accounts and container hardening are pending. No public admin signup or password recovery. Test actual Docker and PostgreSQL after installation: wrong password, reader registration, duplicate username, attempt to register with role admin (must return user), reader CRUD rejection, admin CRUD, missing CSRF rejection, favorites isolation, cover persistence and logout.
