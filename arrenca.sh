#!/bin/sh
# Genera dist/ i l'obre en local, amb les mateixes capcaleres que el servidor: http://localhost:8099
cd "$(dirname "$0")" && python3 tools/manifest.py && node tools/publica.mjs && exec python3 tools/serveix.py "${1:-8099}"
