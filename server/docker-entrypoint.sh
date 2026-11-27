#!/bin/sh
set -eu
cd /repo/server
if [ "${1:-api}" = "worker" ]; then
  exec node src/workers/scoring.js
fi
node src/db/migrate.js
node scripts/seed.js
exec node src/index.js
