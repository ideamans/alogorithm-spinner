import { describe, expect, test } from 'bun:test'
import { createModel, DEFAULTS, drawFrame, resolvePalette, seededRandom } from './core'

// 描画命令を捨てる最小のコンテキスト
const noop = () => {}
const ctx = new Proxy({} as Record<string, unknown>, {
  get: (_t, k) => (k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop),
  set: () => true,
}) as unknown as CanvasRenderingContext2D

const area = (a: number[], b: number[], c: number[]) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

describe('createModel', () => {
  test('同じ seed なら同じモデル', () => {
    const a = createModel(DEFAULTS)
    const b = createModel(DEFAULTS)
    expect(a.pts).toEqual(b.pts)
    expect(a.tris).toEqual(b.tris)
    expect(a.paletteName).toBe(b.paletteName)
  })

  test('seed が違えばモデルも違う', () => {
    expect(createModel({ ...DEFAULTS, seed: 'other' }).pts).not.toEqual(createModel(DEFAULTS).pts)
  })

  test('blob の制御点は 3 + extraPoints', () => {
    expect(createModel({ ...DEFAULTS, extraPoints: 6 }).blob.length).toBe(9)
  })

  // 見える範囲（中心から 0.62 以内に3頂点がある）の三角形が、動かしても裏返らない。
  // 外側のはみ出しは切り抜かれて見えないので問わない
  for (const pointAmp of [0.3, 0.6, 1.5]) {
    test(`動かしても三角形が裏返らない（pointAmp=${pointAmp}・seed 100 個 × 120 秒）`, () => {
      let flipped = 0
      for (let s = 0; s < 100; s++) {
        const o = { ...DEFAULTS, seed: 'seed' + s, pointAmp }
        const m = createModel(o)
        const vis = m.tris.map((t) => t.every((i) => Math.hypot(m.pts[i][0] - 0.5, m.pts[i][1] - 0.5) < 0.62))
        const sign = m.tris.map(([a, b, c]) => Math.sign(area(m.pts[a], m.pts[b], m.pts[c])))
        for (let t = 0; t < 120; t += 0.13) {
          drawFrame(ctx, m, o, t, t, 100)
          m.tris.forEach(([a, b, c], k) => {
            if (vis[k] && Math.sign(area(m.cur[a], m.cur[b], m.cur[c])) !== sign[k]) flipped++
          })
        }
      }
      expect(flipped).toBe(0)
    }, 60_000) // CI では1件 8 秒ほどかかる
  }
})

describe('resolvePalette', () => {
  test('色のカンマ区切りはそのまま使う', () => {
    expect(resolvePalette('#ff0000, #00ff00,#0000ff', seededRandom('x'))).toEqual({
      name: 'custom',
      colors: ['#ff0000', '#00ff00', '#0000ff'],
    })
  })
  test('名前で選べる', () => {
    expect(resolvePalette('Vivid', seededRandom('x')).name).toBe('Vivid')
  })
  test('auto は seed で決まる', () => {
    expect(resolvePalette('auto', seededRandom('a')).name).toBe(resolvePalette('auto', seededRandom('a')).name)
  })
})
