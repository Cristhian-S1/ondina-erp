#!/usr/bin/env bash
# Downloads the receipt photos named on stdin (one Storage path per line) into the directory $1.
# Needs FUNCION_URL (respaldo-comprobantes Edge Function) and RESPALDO_SECRET. Fails if any photo is missing.
set -euo pipefail
destino="$1"
mkdir -p "$destino"
cd "$destino"
lista="$(mktemp -d)"
trap 'rm -rf "$lista"' EXIT
cat > "$lista/todas"
# The path becomes a local file name, so accept only <sucursal>/<vendedor>/<file>.jpg without "..".
if grep -vE '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9A-Za-z_-]+\.jpg$' "$lista/todas" >/dev/null; then
  echo "::error::Hay comprobantes con una ruta inesperada; no se respaldan las fotos." >&2
  exit 1
fi
split -l 200 "$lista/todas" "$lista/lote."
for lote in "$lista"/lote.*; do
  jq -Rn '[inputs]' "$lote" \
    | curl -fsS --retry 3 --max-time 60 -H "x-respaldo-secret: $RESPALDO_SECRET" -H 'content-type: application/json' \
        --data-binary @- "$FUNCION_URL" \
    | jq -r '.[] | "url = \(.url | tojson)\noutput = \(.path | tojson)"' > "$lista/curl"
  curl -fsS --retry 3 --create-dirs --parallel --config "$lista/curl"
done
esperadas=$(wc -l < "$lista/todas")
bajadas=$(find . -type f -name '*.jpg' -size +0 | wc -l)
if [ "$esperadas" -ne "$bajadas" ]; then
  echo "::error::Se esperaban $esperadas comprobantes y se descargaron $bajadas." >&2
  exit 1
fi
