#!/usr/bin/env bash
# Atajo: validación completa (integridad, sintaxis, armado, pruebas unitarias, integración, GPS simulado y regresión).
#   bash tests/run.sh            → todo (≈ 10–15 min)
#   bash tests/run.sh --rapido   → sin la regresión de pantallas (≈ 2 min)
#   bash tests/run.sh cc tr      → solo esas pruebas de regresión (tests/e2e)
cd "$(dirname "$0")/.."
if [ $# -eq 0 ] || [ "$1" = "--rapido" ]; then exec node tools/validate.js "$@"; fi
node tools/build.js _test.html --test >/dev/null && node tools/build.js _prod.html >/dev/null || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT; sleep 1; FAIL=0
for t in "$@"; do OUTP=$(timeout 300 node -r ./tests/lib/sin-overpass.js "tests/e2e/$t.js" 2>&1)
  if echo "$OUTP" | grep -q 'Error\|ERRORES \["\|errores \["'; then echo "✗ $t"; echo "$OUTP" | grep -m3 'Error\|ERRORES\|errores'; FAIL=1; else echo "✓ $t"; fi; done
exit $FAIL
