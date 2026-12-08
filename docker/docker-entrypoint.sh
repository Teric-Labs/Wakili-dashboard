#!/bin/sh
# Fill the REACT_APP_* placeholders compiled into the build ("__RUNTIME_<NAME>__",
# see Dockerfile) with this container's environment, so one image serves any
# environment. Each start copies the pristine build over /srv/www first (same
# file set every time), so a restart with new values takes effect.
# An unset variable becomes "", and the app's `process.env.X || default`
# falls back to its default.
set -eu
mkdir -p /srv/www
cp -R /srv/build-template/. /srv/www/
for name in $RUNTIME_VARS; do
  value="$(printenv "$name" || true)"
  case "$value" in
    *'"'*|*"'"*|*'\'*) echo "ERROR: $name must not contain quotes or backslashes" >&2; exit 1 ;;
  esac
  escaped="$(printf '%s' "$value" | sed -e 's/[&|]/\\&/g')"
  find /srv/www -type f \( -name '*.js' -o -name '*.html' -o -name '*.json' \) \
    -exec sed -i "s|__RUNTIME_${name}__|${escaped}|g" {} +
done
if grep -rqs "__RUNTIME_" /srv/www; then
  echo "WARNING: unfilled __RUNTIME_ placeholders remain in the build" >&2
fi
exec "$@"
