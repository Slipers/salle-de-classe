# Salle de classe

Un jeu en 3D dans le navigateur : une salle de classe française et son grand tableau vert à trois panneaux, sur lequel on écrit à la craie, à la souris, au doigt ou à la tablette graphique (pression du stylet prise en compte).

- 16 craies et une couleur libre, brosse, éponge mouillée, règle, compas, quadrillage
- volets du tableau qui pivotent, avec écriture possible au dos
- formules LaTeX et texte cursif que la craie écrit toute seule
- matin, fin d'après-midi ou nuit
- photo du tableau, annuler et rétablir ; le dessin est gardé dans le navigateur

La touche `?` affiche toutes les commandes dans le jeu.

## Lancer en local

Le jeu est un site statique, sans étape de construction. Il faut le servir par HTTP :

```bash
python3 -m http.server 8000
```

Puis ouvrir <http://localhost:8000>.

## Organisation

- `index.html`, `css/`, `js/`, `lib/` : le jeu
- `assets/` : textures, géométrie et lumière précalculées
- `outils/` : scripts Blender et Python qui ont produit `assets/`

## Crédits

- Paysage : « Spruit Sunrise », Greg Zaal, Poly Haven (CC0)
- Planisphère : images de la Terre des exemples three.js
- Moteur 3D : [three.js](https://threejs.org) (MIT)
- Formules : [hfmath](https://github.com/LingDong-/hfmath), Lingdong Huang (ISC)
- Polices à un trait : Dr A. V. Hershey, U.S. National Bureau of Standards, format de James Hurt, Cognition, Inc.
