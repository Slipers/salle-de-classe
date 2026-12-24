#!/bin/sh
# recalcule le poids total à charger, puis écrit index.html
cd "$(dirname "$0")/.." && n=$(cat assets/*.webp assets/geometrie.txt assets/salle.json | wc -c) && sed "s/@OCTETS@/$n/" outils/index.modele.html > index.html && echo "$n octets"
