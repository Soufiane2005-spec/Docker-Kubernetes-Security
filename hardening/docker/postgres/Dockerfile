FROM postgres:16-alpine

# Update installed system packages
RUN apk upgrade --no-cache \
    && rm -f /usr/local/bin/gosu

# Run directly as the PostgreSQL user
USER 70:70

EXPOSE 5432

# Database health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD pg_isready -h 127.0.0.1 -U "${POSTGRES_USER:-postgres}" -d "${POSTGRES_DB:-${POSTGRES_USER:-postgres}}" || exit 1