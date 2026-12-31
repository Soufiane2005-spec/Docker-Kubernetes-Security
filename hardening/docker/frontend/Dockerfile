FROM nginx:alpine

# Update system packages
RUN apk upgrade --no-cache

# Create an unprivileged user
RUN addgroup -S -g 10001 appgroup \
    && adduser -S -D -H -u 10001 -G appgroup appuser

# Copy frontend files
COPY index.html /usr/share/nginx/html/
COPY style.css /usr/share/nginx/html/
COPY app.js /usr/share/nginx/html/
COPY assets/ /usr/share/nginx/html/assets/

# Copy hardened Nginx configuration
COPY --from=frontend-config nginx.conf /etc/nginx/nginx.conf

# Run as non-root
USER 10001:10001

EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

ENTRYPOINT ["nginx"]

CMD ["-g", "daemon off;"]