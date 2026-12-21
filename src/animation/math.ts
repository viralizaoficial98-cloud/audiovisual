/** Utilitários matemáticos puros usados pela timeline e pela cena 3D. */

export const clamp = (v: number, min = 0, max = 1) => (v < min ? min : v > max ? max : v);

/** Converte p em [a,b] para [0,1] (com clamp). É a base de todas as janelas de animação. */
export const range = (p: number, a: number, b: number) => clamp((p - a) / (b - a));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Ease = (t: number) => number;

export const ease = {
  linear: ((t) => t) as Ease,
  inOutSine: ((t) => -(Math.cos(Math.PI * t) - 1) / 2) as Ease,
  inOutCubic: ((t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)) as Ease,
  outCubic: ((t) => 1 - Math.pow(1 - t, 3)) as Ease,
  outQuart: ((t) => 1 - Math.pow(1 - t, 4)) as Ease,
  outExpo: ((t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t))) as Ease,
  inOutQuart: ((t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2)) as Ease,
  /** Encaixe mecânico: chega à posição com um pequeno assentamento (overshoot ~3%). */
  snap: ((t) => {
    const c1 = 1.2;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }) as Ease,
};

/** Interpolação Catmull-Rom (uniforme) num eixo. */
export function catmull(p0: number, p1: number, p2: number, p3: number, t: number) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export type Vec3 = [number, number, number];

/**
 * Amostra uma sequência de keyframes {at, v[]} (parando com suavidade no primeiro e no último) com interpolação cúbica de Hermite monótona
 * por eixo (Fritsch–Carlson, espaçamento não uniforme): a velocidade é contínua em todos os
 * keyframes — sem os "arranques e paragens" de uma interpolação uniforme —, e a trajectória
 * nunca ultrapassa os valores dos keyframes vizinhos (sem ondulações nem desvios).
 */
export function sampleKeys<T extends number[]>(keys: Array<{ at: number; v: T }>, p: number, out: number[]): number[] {
  const n = keys.length;
  if (p <= keys[0].at) return copyInto(out, keys[0].v);
  if (p >= keys[n - 1].at) return copyInto(out, keys[n - 1].v);
  let i = 0;
  while (i < n - 2 && p > keys[i + 1].at) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const h = b.at - a.at;
  const u = (p - a.at) / h;
  const u2 = u * u;
  const u3 = u2 * u;
  const h00 = 2 * u3 - 3 * u2 + 1;
  const h10 = u3 - 2 * u2 + u;
  const h01 = -2 * u3 + 3 * u2;
  const h11 = u3 - u2;
  const prev = i > 0 ? keys[i - 1] : null;
  const next = i + 2 < n ? keys[i + 2] : null;
  for (let d = 0; d < a.v.length; d++) {
    const dc = (b.v[d] - a.v[d]) / h;
    const dp = prev ? (a.v[d] - prev.v[d]) / (a.at - prev.at) : 0;
    const dn = next ? (next.v[d] - b.v[d]) / (next.at - b.at) : 0;
    const ma = dp * dc <= 0 ? 0 : (2 * dp * dc) / (dp + dc);
    const mb = dc * dn <= 0 ? 0 : (2 * dc * dn) / (dc + dn);
    out[d] = h00 * a.v[d] + h10 * h * ma + h01 * b.v[d] + h11 * h * mb;
  }
  return out;
}

function copyInto(out: number[], v: number[]) {
  for (let d = 0; d < v.length; d++) out[d] = v[d];
  return out;
}

/** Ruído determinístico barato (0..1) a partir de um inteiro — evita Math.random() em render. */
export function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}
