// LaTeX et écriture cursive -> tracés (polylignes) en unités "hauteur de ligne", y vers le haut, origine en haut à gauche
import { hfmath } from '../lib/hfmath.mjs';

const doux = p => { // arrondit les tracés anguleux des polices à traits (Chaikin, une passe), sans toucher aux vrais coins
  if (p.length < 4) return p;
  const o = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b] = [p[i], p[i + 1]];
    if (i) o.push([a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25]);
    if (i < p.length - 2) o.push([a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75]);
  }
  o.push(p[p.length - 1]); return o;
};
const cadrer = (t, k) => {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of t) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!t.length) return { traits: [], w: 0, h: 0 };
  return { traits: t.map(p => p.map(([x, y]) => [(x - x0) * k, (y - y1) * k])), w: (x1 - x0) * k, h: (y1 - y0) * k };
};

export function latex(src) {
  const s = src.replace(/\\\\/g, '\\\\ ').replace(/\\mathbb\s*\{?\s*([RNZQC])\s*\}?/g, '\\$1$1 ').replace(/\\([RNZQC])(?![A-Za-z])/g, '\\$1$1 ')
    .replace(/\\(d?frac|tfrac)/g, '\\frac').replace(/\\(displaystyle|limits|nolimits)/g, '').replace(/\\operatorname/g, '\\text').replace(/[’′]/g, "'").replace(/≤/g, '\\leq ').replace(/≥/g, '\\geq ').replace(/π/g, '\\pi ');
  const t = new hfmath(s).polylines({ SCALE_X: 20, SCALE_Y: 20, MARGIN_X: 0, MARGIN_Y: 0 });
  // 20 px d'échelle ≈ une ligne ; y vers le bas dans hfmath
  const net = t.filter(p => p.length).map(p => doux(p.length === 1 ? [p[0], [p[0][0] + .3, p[0][1]]] : p).map(([x, y]) => [x, -y]));
  return cadrer(net, 1 / 27);
}

let POLICE = null;
export const chargerPolice = p => { POLICE = p; };
export function cursive(texte) {
  const t = []; let y = 0;
  for (const ligne of texte.normalize('NFC').split('\n')) {
    let x = 0;
    for (const c of ligne) {
      const g = POLICE[c] || POLICE[c.normalize('NFD')[0]] || POLICE['·'] || [38, []];
      for (const s of g[1]) { const p = []; for (let i = 0; i < s.length; i += 2) p.push([x + s[i], y + s[i + 1]]); t.push(doux(p)); }
      x += g[0];
    }
    y -= 118;
  }
  return cadrer(t, 1 / 66);
}
export const versSvg = ({ traits, w, h }) => {
  const m = .12, f = n => n.toFixed(3);
  return `<svg viewBox="${-m} ${-m} ${f(w + 2 * m)} ${f(h + 2 * m)}" aria-hidden="true"><path d="${traits.map(p => 'M' + p.map(([x, y]) => f(x) + ' ' + f(-y)).join('L')).join('')}"/></svg>`;
};
