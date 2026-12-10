#!/bin/sh
set -e
if [ "${YTDLP_UPDATE_ON_START:-1}" = "1" ]; then
  echo "Updating yt-dlp..."
  pip install --no-cache-dir -q -U "yt-dlp[default]" \
    || echo "yt-dlp update failed; using the bundled version." >&2
fi
exec "$@"
