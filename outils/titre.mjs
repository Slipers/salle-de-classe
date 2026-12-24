import { cursive, chargerPolice } from '../js/formules.js'; import fs from 'fs';
chargerPolice(JSON.parse(fs.readFileSync(new URL('../assets/cursive.json', import.meta.url))));
const { traits, w, h } = cursive('Salle de classe'); const f = n => +n.toFixed(2);
console.log(JSON.stringify({ vb: `-.15 -.15 ${f(w + .3)} ${f(h + .3)}`, d: traits.map(p => 'M' + p.map(([x, y]) => f(x) + ' ' + f(-y)).join('L')).join('') }));
