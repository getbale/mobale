#!/bin/sh
# Passes /api on to SILO_URL (e.g. http://silo:8080), so Mobale and Silo share one address and Mobale finds the
# server itself. Without SILO_URL, Mobale asks for the server's address when you sign in.
set -eu
mkdir -p /etc/nginx/mobale
if [ -n "${SILO_URL:-}" ]; then
    cat > /etc/nginx/mobale/api.conf <<CONF
location /api/ {
    proxy_pass ${SILO_URL%/};
    proxy_http_version 1.1;
    proxy_set_header Host \$proxy_host;
    proxy_set_header X-Forwarded-Host \$host;
    proxy_set_header X-Forwarded-Proto \$scheme;
    proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
    proxy_ssl_server_name on;
    proxy_buffering off;
    proxy_request_buffering off;
    proxy_read_timeout 1h;
    client_max_body_size 0;
}
CONF
    echo "Mobale: /api goes to ${SILO_URL%/}"
else
    : > /etc/nginx/mobale/api.conf
fi
