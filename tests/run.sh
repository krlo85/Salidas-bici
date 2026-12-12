#!/usr/bin/env bash
# Pruebas de regresión de BiciCleteam (Playwright + Chromium, sin dependencias en el repositorio).
# Arma _test.html con el acceso de pruebas, levanta un servidor local y ejecuta cada prueba de tests/e2e.
# Uso: bash tests/run.sh            (todas)    ·    bash tests/run.sh cc tr   (solo algunas)
set -u
cd "$(dirname "$0")/.."
node tools/build.js _test.html --test >/dev/null && node tools/build.js _prod.html >/dev/null || exit 1
python3 -m http.server 8765 >/dev/null 2>&1 & SRV=$!; trap 'kill $SRV 2>/dev/null' EXIT; sleep 1
L=${*:-boot perf hz cc cl alt menu pl home cmp2 tr tr2 ui ui3}; FAIL=0
for t in $L; do
  OUTP=$(timeout 240 node "tests/e2e/$t.js" 2>&1 | grep -v "agent-proxy\|tile\.openstreetmap\|If a host\|Use the Read\|fontshare\|brouter")
  if echo "$OUTP" | grep -q "Error\|ERRORES \[\"\|errores \[\""; then echo "✗ $t"; echo "$OUTP" | grep -m3 "Error\|ERRORES\|errores"; FAIL=1; else echo "✓ $t"; fi
done
exit $FAIL
