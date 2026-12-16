#!/bin/sh
set -e
python manage.py check --deploy --fail-level ERROR
python manage.py migrate --noinput
python manage.py createcachetable
python manage.py flushexpiredtokens
exec gunicorn config.wsgi --bind 0.0.0.0:8000 --workers "${WEB_WORKERS:-2}" --threads 8 \
  --timeout 120 --worker-tmp-dir /dev/shm --error-logfile -
