#!/bin/bash
# Renderiza modelos con SpriteKiln (varios a la vez). Uso: bash renderiza.sh [nombre ...]   (sin nombres = todos)
cd "$(dirname "$0")/modelos"; SK=${SPRITEKILN:-/c/Users/hp/.venvs/spritekiln/Scripts/spritekiln.exe}
[ $# -gt 0 ] && L="$*" || L=$(ls *.yaml | sed 's/.yaml//')
echo $L | tr ' ' '\n' | xargs -P 6 -I{} sh -c "$SK render {}.yaml -o ../salida/{} --jobs 3 > ../salida/{}.log 2>&1; echo {} \$(grep -cE 'ERROR' ../salida/{}.log) \$(grep -E 'ERROR|error' ../salida/{}.log | head -1 | cut -c1-110)"
