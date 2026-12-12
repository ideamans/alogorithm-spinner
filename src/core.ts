// alogorithm-spinner の本体：モデル（初回に1回だけ作って固定）と描画（毎フレーム点と塗りだけ動かす）
// DOM に依存しない。CanvasRenderingContext2D さえあれば描ける

export type Shape = 'blob' | 'circle' | 'square'

export interface AlogorithmSpinnerOptions {
  /** パターンを決める文字列。同じ seed なら同じ形・同じ配色 */
  seed: string
  /** 'auto'（seed から選ぶ）・パレット名・'#rrggbb' のカンマ区切り */
  palette: string
  shape: Shape
  /** 全体の速さ（0 で静止） */
  speed: number
  /** 点の揺れ（セルの大きさに対する比） */
  pointAmp: number
  /** blob の輪郭の揺れ（0〜1） */
  blobAmp: number
  /** 色が階調の上を流れる速さ */
  flow: number
  /** 色の軸が回る速さ */
  spin: number
  /** 三角形ごとの色のゆらぎ */
  sparkle: number
  /** セルの大きさ（幅に対する比） */
  cell: number
  /** 格子の乱れ（Trianglify の variance） */
  variance: number
  /** blob の制御点の数 - 3（blobs の extraPoints） */
  extraPoints: number
  /** blob の歪み（blobs の randomness） */
  randomness: number
  /** 光源の向き（度。0=右・反時計回り。135=左上） */
  lightAngle: number
  /** 光源の高さ（度） */
  lightElevation: number
  /** 光源の自動回転（度/秒） */
  lightSpin: number
  /** 陰影の強さ（0〜1） */
  shade: number
  /** 鏡面反射のハイライト（0〜1） */
  specular: number
  /** 全体に重ねるなめらかな艶（0〜1） */
  gloss: number
}

export const DEFAULTS: AlogorithmSpinnerOptions = {
  seed: 'alogorithm2',
  palette: 'auto',
  shape: 'blob',
  speed: 0.8,
  pointAmp: 0.3,
  blobAmp: 0.55,
  flow: 0.18,
  spin: 0.12,
  sparkle: 0.07,
  cell: 0.2,
  variance: 1.2,
  extraPoints: 6,
  randomness: 4,
  lightAngle: 135,
  lightElevation: 45,
  lightSpin: 0,
  shade: 0.75,
  specular: 0.5,
  gloss: 0.4,
}

/** モデルを作り直す必要がある（＝形が変わる）オプション。ほかは動きの設定で、モデルはそのまま */
export const MODEL_KEYS = ['seed', 'palette', 'cell', 'variance', 'extraPoints', 'randomness'] as const

// Trianglify の既定パレット（colorbrewer）から抜粋＋ Vivid
export const PALETTES: Record<string, string[]> = {
  Spectral: ['#9e0142', '#d53e4f', '#f46d43', '#fdae61', '#fee08b', '#ffffbf', '#e6f598', '#abdda4', '#66c2a5', '#3288bd', '#5e4fa2'],
  RdYlBu: ['#a50026', '#d73027', '#f46d43', '#fdae61', '#fee090', '#ffffbf', '#e0f3f8', '#abd9e9', '#74add1', '#4575b4', '#313695'],
  RdYlGn: ['#a50026', '#d73027', '#f46d43', '#fdae61', '#fee08b', '#ffffbf', '#d9ef8b', '#a6d96a', '#66bd63', '#1a9850', '#006837'],
  PuOr: ['#7f3b08', '#b35806', '#e08214', '#fdb863', '#fee0b6', '#f7f7f7', '#d8daeb', '#b2abd2', '#8073ac', '#542788', '#2d004b'],
  PiYG: ['#8e0152', '#c51b7d', '#de77ae', '#f1b6da', '#fde0ef', '#f7f7f7', '#e6f5d0', '#b8e186', '#7fbc41', '#4d9221', '#276419'],
  BrBG: ['#543005', '#8c510a', '#bf812d', '#dfc27d', '#f6e8c3', '#f5f5f5', '#c7eae5', '#80cdc1', '#35978f', '#01665e', '#003c30'],
  RdBu: ['#67001f', '#b2182b', '#d6604d', '#f4a582', '#fddbc7', '#f7f7f7', '#d1e5f0', '#92c5de', '#4393c3', '#2166ac', '#053061'],
  YlGnBu: ['#ffffd9', '#edf8b1', '#c7e9b4', '#7fcdbb', '#41b6c4', '#1d91c0', '#225ea8', '#253494', '#081d58'],
  YlOrRd: ['#ffffcc', '#ffeda0', '#fed976', '#feb24c', '#fd8d3c', '#fc4e2a', '#e31a1c', '#bd0026', '#800026'],
  RdPu: ['#fff7f3', '#fde0dd', '#fcc5c0', '#fa9fb5', '#f768a1', '#dd3497', '#ae017e', '#7a0177', '#49006a'],
  Vivid: ['#ff3d6e', '#ff8a1f', '#ffd21f', '#3ddc97', '#25b8f0', '#5b6cff', '#b14dff'],
}
const PALETTE_KEYS = Object.keys(PALETTES)

// ---------------------------------------------------------------- 乱数（blobs v2 と同じ sfc32 + FNV-1a） --
export function seededRandom(seed: string): () => number {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  const next = () => {
    h += h << 13
    h ^= h >>> 7
    h += h << 3
    h ^= h >>> 17
    return (h += h << 5) >>> 0
  }
  let a = next(),
    b = next(),
    c = next(),
    d = next()
  return () => {
    a >>>= 0
    b >>>= 0
    c >>>= 0
    d >>>= 0
    let t = (a + b) | 0
    a = b ^ (b >>> 9)
    b = (c + (c << 3)) | 0
    c = (c << 21) | (c >>> 11)
    d = (d + 1) | 0
    t = (t + d) | 0
    c = (c + t) | 0
    return (t >>> 0) / 4294967296
  }
}

// ---------------------------------------------------------------- 色（lab で補間） --
type Lab = [number, number, number]
type Vec2 = [number, number]

function hexToRgb(h: string): [number, number, number] {
  let s = h.trim().replace(/^#/, '')
  if (s.length === 3) s = s.replace(/./g, (c) => c + c)
  const n = parseInt(s, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
function rgbToLab([r, g, b]: [number, number, number]): Lab {
  const f = (c: number) => ((c /= 255) <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4))
  r = f(r)
  g = f(g)
  b = f(b)
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116)
  const x = t((r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047)
  const y = t(r * 0.2126729 + g * 0.7151522 + b * 0.072175)
  const z = t((r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
function labToCss([L, A, B]: Lab): string {
  let y = (L + 16) / 116
  const t = (v: number) => (v * v * v > 0.008856 ? v * v * v : (v - 16 / 116) / 7.787)
  const x = t(A / 500 + y) * 0.95047
  const z = t(y - B / 200) * 1.08883
  y = t(y)
  const f = (c: number) => {
    c = c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055
    return Math.max(0, Math.min(255, Math.round(c * 255)))
  }
  return `rgb(${f(x * 3.2404542 - y * 1.5371385 - z * 0.4985314)},${f(-x * 0.969266 + y * 1.8760108 + z * 0.041556)},${f(
    x * 0.0556434 - y * 0.2040259 + z * 1.0572252,
  )})`
}
function scaleLab(stops: Lab[], p: number): Lab {
  p = (p >= 0 ? Math.min(1, p) : 0) * (stops.length - 1) // NaN でも落ちない
  const i = Math.min(stops.length - 2, Math.floor(p)),
    f = p - i,
    a = stops[i],
    b = stops[i + 1]
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
}

/** palette オプションを色の配列にする。'auto' は seed の乱数で選ぶ */
export function resolvePalette(palette: string, rand: () => number): { name: string; colors: string[] } {
  if (palette.includes('#')) {
    const colors = palette.split(/[\s,]+/).filter(Boolean)
    if (colors.length >= 2) return { name: 'custom', colors }
  }
  if (PALETTES[palette]) return { name: palette, colors: PALETTES[palette] }
  const name = PALETTE_KEYS[Math.floor(rand() * PALETTE_KEYS.length)]
  return { name, colors: PALETTES[name] }
}

// ---------------------------------------------------------------- Delaunay（Bowyer-Watson。初回だけ） --
export function delaunay(pts: Vec2[]): [number, number, number][] {
  const n = pts.length
  const P: Vec2[] = pts.concat([
    [-100, -100],
    [100, -100],
    [0, 100],
  ])
  type C = [number, number, number]
  const circ = (t: number[]): C => {
    const [ax, ay] = P[t[0]],
      [bx, by] = P[t[1]],
      [cx, cy] = P[t[2]]
    const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
    const a2 = ax * ax + ay * ay,
      b2 = bx * bx + by * by,
      c2 = cx * cx + cy * cy
    const ux = (a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d
    const uy = (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d
    return [ux, uy, (ax - ux) ** 2 + (ay - uy) ** 2]
  }
  let tris: [number, number, number][] = [[n, n + 1, n + 2]]
  let circles: C[] = tris.map(circ)
  for (let i = 0; i < n; i++) {
    const [px, py] = P[i]
    const bad: number[][] = [],
      keep: [number, number, number][] = [],
      keepC: C[] = []
    tris.forEach((t, k) => {
      const c = circles[k]
      if ((px - c[0]) ** 2 + (py - c[1]) ** 2 < c[2]) bad.push(t)
      else {
        keep.push(t)
        keepC.push(c)
      }
    })
    const edges = new Map<string, [number, number]>()
    for (const t of bad)
      for (let e = 0; e < 3; e++) {
        const a = t[e],
          b = t[(e + 1) % 3],
          key = a < b ? a + ',' + b : b + ',' + a
        if (edges.has(key)) edges.delete(key)
        else edges.set(key, [a, b])
      }
    tris = keep
    circles = keepC
    for (const [a, b] of edges.values()) {
      const t: [number, number, number] = [a, b, i]
      tris.push(t)
      circles.push(circ(t))
    }
  }
  return tris.filter((t) => t[0] < n && t[1] < n && t[2] < n)
}

// ---------------------------------------------------------------- モデル --
export interface Model {
  pts: Vec2[]
  cur: Vec2[]
  tris: [number, number, number][]
  pointMotion: { cap: number; f: number[]; ph: number[] }[]
  waves: { kx: number; ky: number; ux: number; uy: number; w: number; ph: number; k: number }[]
  triMotion: { f: number; ph: number }[]
  blob: { r: number; f: number[]; ph: number[] }[]
  blobMin: number
  curR: number[]
  stops: Lab[]
  angle0: number
  paletteName: string
}

const TAU = Math.PI * 2
// 点の動きの強さ。pointAmp が既定の 0.3 のとき、流れの場の勾配（Σ 振幅×波数）が FIELD_GRAD、
// 点ごとの揺れが三角形の最小の高さの JITTER_RATIO になる。上限はそれぞれ MAX_*。
// 150 個の seed を 200 秒動かして、見える範囲の三角形が裏返らないことをテストで確かめた値
const FIELD_GRAD = 0.6
const MAX_FIELD_GRAD = 0.75
const JITTER_RATIO = 0.12
const MAX_JITTER_RATIO = 0.15

export function createModel(o: Pick<AlogorithmSpinnerOptions, (typeof MODEL_KEYS)[number]>): Model {
  const fullSeed = "ideaman's " + o.seed // alogorithm2 と同じ接頭辞（blob の形が同じ seed のロゴと一致する）
  const rand = seededRandom(fullSeed + '#grid')
  const motion = seededRandom(fullSeed + '#motion')

  // 1. 点：Trianglify と同じ考え方の格子＋ジッター（外へ2セルずつはみ出す）。座標は 0..1
  const cs = Math.max(0.05, o.cell)
  const cols = Math.floor(1 / cs) + 4,
    rows = Math.floor(1 / cs) + 4
  const bleedX = (cols * cs - 1) / 2,
    bleedY = (rows * cs - 1) / 2
  const pts: Vec2[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      pts.push([
        -bleedX + c * cs + cs / 2 + (rand() - 0.5) * cs * o.variance,
        -bleedY + r * cs + cs / 2 + (rand() - 0.5) * cs * o.variance,
      ])

  // 2. 三角格子：接続は以後変えない
  const tris = delaunay(pts)

  // 3. 点ごとの小さな揺れ。振幅は、その点が属する三角形の最小の高さ h に比例させる（細い三角形が裏返らない）。
  //    最長辺を L とすると面積の2倍は L·h。各頂点が δ 動いたときの変化は 4Lδ + 4δ² 以下なので、
  //    δ ≤ 0.2h なら 0.8Lh + 0.16h² < Lh（h ≤ 0.87L）で符号は変わらない
  const minAlt = pts.map(() => Infinity)
  for (const [a, b, c] of tris) {
    const A = pts[a],
      B = pts[b],
      C = pts[c]
    const area2 = Math.abs((B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]))
    const longest = Math.max(Math.hypot(B[0] - A[0], B[1] - A[1]), Math.hypot(C[0] - B[0], C[1] - B[1]), Math.hypot(A[0] - C[0], A[1] - C[1]))
    const h = area2 / longest // 最長辺に対する高さ＝その三角形の最小の高さ
    for (const i of [a, b, c]) minAlt[i] = Math.min(minAlt[i], h)
  }
  const pointMotion = pts.map((_, i) => ({
    cap: minAlt[i],
    f: [0.13 + motion() * 0.2, 0.11 + motion() * 0.2, 0.29 + motion() * 0.3, 0.27 + motion() * 0.3],
    ph: [motion() * TAU, motion() * TAU, motion() * TAU, motion() * TAU],
  }))
  // 3'. 点群全体をゆがませる、なめらかな流れの場（進行波の和）。点の動きの主役。
  //    場の勾配が 1 より十分小さければ写像は局所的に向きを保つので、細い三角形があっても裏返らない
  const waves = Array.from({ length: 4 }, () => {
    const dir = motion() * TAU,
      lambda = 0.45 + motion() * 0.4, // 波長（アイコンの幅に対する比。セル 2〜4 個分）
      k = TAU / lambda,
      disp = motion() * TAU
    return { kx: Math.cos(dir) * k, ky: Math.sin(dir) * k, k, ux: Math.cos(disp), uy: Math.sin(disp), w: 0.18 + motion() * 0.22, ph: motion() * TAU }
  })
  const triMotion = tris.map(() => ({ f: 0.2 + motion() * 0.4, ph: motion() * TAU }))

  // 4. blob：blobs v2 と同じ半径の決め方
  const br = seededRandom(fullSeed)
  const nb = 3 + Math.max(0, Math.round(o.extraPoints))
  const inner = 1 / (1 + o.randomness / 10)
  const blob = Array.from({ length: nb }, () => ({
    r: (inner + br() * (1 - inner)) / 2,
    f: [0.09 + motion() * 0.12, 0.21 + motion() * 0.2],
    ph: [motion() * TAU, motion() * TAU],
  }))

  // 5. 色：Trianglify と同じく x と y の階調を lab で半々に混ぜる
  const crand = seededRandom(fullSeed + '#color')
  const pal = resolvePalette(o.palette, crand)
  let stops = pal.colors.map((h) => rgbToLab(hexToRgb(h)))
  if (crand() < 0.5) stops = stops.reverse()

  return {
    pts,
    cur: pts.map((p) => [p[0], p[1]] as Vec2),
    tris,
    pointMotion,
    waves,
    triMotion,
    blob,
    blobMin: inner / 2,
    curR: blob.map((b) => b.r),
    stops,
    angle0: crand() * TAU,
    paletteName: pal.name,
  }
}

// ---------------------------------------------------------------- 描画 --
const wave = (s: number) => 0.5 - 0.5 * Math.cos(Math.PI * s) // 周期2の滑らかな往復

function blobPath(ctx: CanvasRenderingContext2D, m: Model, o: AlogorithmSpinnerOptions, t: number, S: number) {
  const n = m.blob.length
  const amp = (0.5 - m.blobMin) * o.blobAmp
  const pts = m.blob.map((b, i) => {
    let r = b.r + amp * 0.6 * Math.sin(t * b.f[0] * TAU + b.ph[0]) + amp * 0.4 * Math.sin(t * b.f[1] * TAU + b.ph[1])
    r = Math.max(m.blobMin * 0.85, Math.min(0.5, r))
    m.curR[i] = r
    const a = (i * TAU) / n
    return [0.5 + Math.sin(a) * r, 0.5 + Math.cos(a) * r]
  })
  // blobs v2 の smoothBlob と同じハンドル
  const th = TAU / n,
    k = ((4 / 3) * Math.tan(th / 4)) / Math.sin(th / 2) / 2
  ctx.beginPath()
  ctx.moveTo(pts[0][0] * S, pts[0][1] * S)
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n],
      p1 = pts[i],
      p2 = pts[(i + 1) % n],
      p3 = pts[(i + 2) % n]
    const d = Math.hypot(p2[0] - p1[0], p2[1] - p1[1])
    const a1 = Math.atan2(p2[1] - p0[1], p2[0] - p0[0]),
      a2 = Math.atan2(p3[1] - p1[1], p3[0] - p1[0])
    ctx.bezierCurveTo(
      (p1[0] + Math.cos(a1) * k * d) * S,
      (p1[1] + Math.sin(a1) * k * d) * S,
      (p2[0] - Math.cos(a2) * k * d) * S,
      (p2[1] - Math.sin(a2) * k * d) * S,
      p2[0] * S,
      p2[1] * S,
    )
  }
  ctx.closePath()
}

function roundRectPath(ctx: CanvasRenderingContext2D, S: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(r, 0)
  ctx.arcTo(S, 0, S, S, r)
  ctx.arcTo(S, S, 0, S, r)
  ctx.arcTo(0, S, 0, 0, r)
  ctx.arcTo(0, 0, S, 0, r)
  ctx.closePath()
}

function edgeRadius(m: Model, o: AlogorithmSpinnerOptions, dx: number, dy: number): number {
  if (o.shape === 'circle') return 0.5
  if (o.shape === 'square') return ((0.5 / Math.max(Math.abs(dx), Math.abs(dy), 1e-6)) * Math.hypot(dx, dy)) * 0.97
  const n = m.curR.length
  let a = Math.atan2(dx, dy) // blobs は x=sin, y=cos で点を置く
  if (a < 0) a += TAU
  const f = (a / TAU) * n,
    i = Math.floor(f) % n,
    s = (1 - Math.cos(Math.PI * (f - Math.floor(f)))) / 2
  return m.curR[i] * (1 - s) + m.curR[(i + 1) % n] * s
}

/**
 * 1フレーム描く。
 * @param t      動きの時刻（秒 × speed。速さを変えても位置が飛ばないよう、呼ぶ側で積算する）
 * @param lightT 光源の自動回転に使う実時間（秒）
 * @param S      キャンバスの一辺（デバイスピクセル）
 */
export function drawFrame(ctx: CanvasRenderingContext2D, m: Model, o: AlogorithmSpinnerOptions, t: number, lightT: number, S: number) {
  ctx.clearRect(0, 0, S, S)
  ctx.save()
  if (o.shape === 'circle') {
    ctx.beginPath()
    ctx.arc(S / 2, S / 2, S / 2, 0, TAU)
  } else if (o.shape === 'square') roundRectPath(ctx, S, S * 0.22)
  else blobPath(ctx, m, o, t, S)
  ctx.clip()

  const tau = t * TAU
  const amp = Math.max(0, o.pointAmp) / 0.3
  let ksum = 0
  for (const wv of m.waves) ksum += wv.k
  const fieldAmp = Math.min(FIELD_GRAD * amp, MAX_FIELD_GRAD) / ksum
  const jitter = Math.min(JITTER_RATIO * amp, MAX_JITTER_RATIO)
  for (let i = 0; i < m.pts.length; i++) {
    const [x, y] = m.pts[i]
    let dx = 0,
      dy = 0
    for (const wv of m.waves) {
      const s = Math.sin(wv.kx * x + wv.ky * y + tau * wv.w + wv.ph)
      dx += wv.ux * s
      dy += wv.uy * s
    }
    // 点ごとの小さな揺れ（三角形の高さで頭打ち）を重ねて、場だけの一様な動きにしない
    const q = m.pointMotion[i],
      cap = q.cap * jitter
    m.cur[i][0] = x + fieldAmp * dx + cap * (0.65 * Math.sin(tau * q.f[0] + q.ph[0]) + 0.35 * Math.sin(tau * q.f[2] + q.ph[2]))
    m.cur[i][1] = y + fieldAmp * dy + cap * (0.65 * Math.sin(tau * q.f[1] + q.ph[1]) + 0.35 * Math.sin(tau * q.f[3] + q.ph[3]))
  }

  const ang = m.angle0 + t * o.spin * 0.6
  const ca = Math.cos(ang),
    sa = Math.sin(ang)
  const shift = t * o.flow

  const az = ((o.lightAngle + lightT * o.lightSpin) * Math.PI) / 180
  const el = (o.lightElevation * Math.PI) / 180
  const Lv = [Math.cos(el) * Math.cos(az), -Math.cos(el) * Math.sin(az), Math.sin(el)]
  const hl = Math.hypot(Lv[0], Lv[1], Lv[2] + 1)
  const H = [Lv[0] / hl, Lv[1] / hl, (Lv[2] + 1) / hl]

  ctx.lineWidth = Math.max(0.6, S / 400)
  ctx.lineJoin = 'round'
  for (let k = 0; k < m.tris.length; k++) {
    const [a, b, c] = m.tris[k],
      A = m.cur[a],
      B = m.cur[b],
      C = m.cur[c]
    const cx = (A[0] + B[0] + C[0]) / 3 - 0.5,
      cy = (A[1] + B[1] + C[1]) / 3 - 0.5
    if (Math.abs(cx) > 0.75 || Math.abs(cy) > 0.75) continue // 外側のはみ出しは描かない
    const u = Math.max(0, Math.min(1, cx * ca - cy * sa + 0.5)),
      v = Math.max(0, Math.min(1, cx * sa + cy * ca + 0.5))
    const sp = o.sparkle * Math.sin(t * TAU * m.triMotion[k].f + m.triMotion[k].ph)
    const lx = scaleLab(m.stops, wave(u + shift + sp))
    const ly = scaleLab(m.stops, wave(v + shift * 0.73 + 0.37 - sp))
    let L = (lx[0] + ly[0]) / 2,
      LA = (lx[1] + ly[1]) / 2,
      LB = (lx[2] + ly[2]) / 2

    // 球とみなした面の法線で明暗をつける
    if (o.shade > 0 || o.specular > 0) {
      const R = edgeRadius(m, o, cx, cy)
      let nx = cx / R,
        ny = cy / R
      const rr = nx * nx + ny * ny
      if (rr > 1) {
        const q = Math.sqrt(rr)
        nx /= q
        ny /= q
      }
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
      const diff = Math.max(0, nx * Lv[0] + ny * Lv[1] + nz * Lv[2])
      const mult = 1 - o.shade + o.shade * (0.28 + 0.72 * diff) * 1.25
      L *= mult
      LA *= 0.6 + 0.4 * mult
      LB *= 0.6 + 0.4 * mult
      const spv = Math.pow(Math.max(0, nx * H[0] + ny * H[1] + nz * H[2]), 28) * o.specular
      L = Math.min(100, L + (100 - L) * spv)
      LA *= 1 - spv * 0.8
      LB *= 1 - spv * 0.8
    }

    const col = labToCss([L, LA, LB])
    ctx.beginPath()
    ctx.moveTo(A[0] * S, A[1] * S)
    ctx.lineTo(B[0] * S, B[1] * S)
    ctx.lineTo(C[0] * S, C[1] * S)
    ctx.closePath()
    ctx.fillStyle = col
    ctx.strokeStyle = col
    ctx.fill()
    ctx.stroke() // 同色の細い線で継ぎ目を埋める
  }

  if (o.gloss > 0) {
    const hx = (0.5 + Lv[0] * 0.28) * S,
      hy = (0.5 + Lv[1] * 0.28) * S
    const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, S * 0.85)
    g.addColorStop(0, `rgba(255,255,255,${0.45 * o.gloss})`)
    g.addColorStop(0.25, `rgba(255,255,255,${0.08 * o.gloss})`)
    g.addColorStop(0.5, 'rgba(0,0,0,0)')
    g.addColorStop(1, `rgba(0,0,0,${0.35 * o.gloss})`)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, S, S)
  }
  ctx.restore()
}
