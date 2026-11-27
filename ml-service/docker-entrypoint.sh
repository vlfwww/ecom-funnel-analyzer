#!/bin/sh
set -eu
cd /repo/ml-service
if [ ! -f models/1.0.0/model.json ]; then
  echo "ml-service: модели нет, обучаю на синтетических данных (первый запуск)"
  node scripts/train.js
fi
exec node src/index.js
