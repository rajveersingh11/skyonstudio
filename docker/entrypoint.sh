#!/bin/sh
set -eu

mkdir -p /app/data/knowledge /app/data/uploads
cp -R -n /app/seed-knowledge/. /app/data/knowledge/

exec node server.js
