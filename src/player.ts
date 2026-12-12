// キャンバスに貼り付けて動かし続けるプレーヤー。全インスタンスで requestAnimationFrame を1本だけ回す
import { createModel, DEFAULTS, drawFrame, AlogorithmSpinnerOptions, Model, MODEL_KEYS } from './core.js'

export interface AlogorithmSpinnerPlayer {
  /** オプションを変える。形に関わるもの（seed・palette など）を変えたときだけモデルを作り直す */
  update(options: Partial<AlogorithmSpinnerOptions>): void
  /** キャンバスの表示サイズが変わったときに呼ぶ（CSS ピクセル） */
  resize(cssSize: number): void
  pause(): void
  play(): void
  /** ループから外す */
  destroy(): void
  readonly options: AlogorithmSpinnerOptions
  readonly paletteName: string
}

interface Entry {
  draw(dt: number): void
  visible: boolean
  playing: boolean
}

const entries = new Set<Entry>()
let rafId = 0
let last = 0

function tick(now: number) {
  const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
  last = now
  for (const e of entries) if (e.visible && e.playing) e.draw(dt)
  rafId = entries.size ? requestAnimationFrame(tick) : 0
  if (!rafId) last = 0
}
function ensureLoop() {
  if (!rafId && typeof requestAnimationFrame !== 'undefined') rafId = requestAnimationFrame(tick)
}

const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export interface PlayerSettings {
  /** prefers-reduced-motion: reduce のとき、動かさず1枚だけ描く（既定 true） */
  respectReducedMotion?: boolean
}

export function createPlayer(
  canvas: HTMLCanvasElement,
  options: Partial<AlogorithmSpinnerOptions> = {},
  settings: PlayerSettings = {},
): AlogorithmSpinnerPlayer {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('alogorithm-spinner: 2D canvas is not available')
  const o: AlogorithmSpinnerOptions = { ...DEFAULTS, ...options }
  let model: Model = createModel(o)
  let px = 0
  let t = 0
  let lightT = 0
  const still = (settings.respectReducedMotion ?? true) && reducedMotion()

  const render = () => {
    if (px > 0) drawFrame(ctx, model, o, t, lightT, px)
  }
  const entry: Entry = {
    visible: true,
    playing: !still,
    draw(dt) {
      t += dt * o.speed
      lightT += dt
      render()
    },
  }

  // 画面外では描かない
  let io: IntersectionObserver | undefined
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver((records) => {
      for (const r of records) entry.visible = r.isIntersecting
    })
    io.observe(canvas)
  }

  const player: AlogorithmSpinnerPlayer = {
    get options() {
      return { ...o }
    },
    get paletteName() {
      return model.paletteName
    },
    update(next) {
      const rebuild = MODEL_KEYS.some((k) => k in next && next[k] !== o[k])
      Object.assign(o, next)
      if (rebuild) model = createModel(o)
      render()
    },
    resize(cssSize) {
      const dpr = (typeof devicePixelRatio !== 'undefined' && devicePixelRatio) || 1
      const n = Math.max(1, Math.round(cssSize * dpr))
      if (n === px) return
      px = n
      canvas.width = n
      canvas.height = n
      render()
    },
    pause() {
      entry.playing = false
    },
    play() {
      if (still) return
      entry.playing = true
      ensureLoop()
    },
    destroy() {
      entries.delete(entry)
      io?.disconnect()
    },
  }

  const css = canvas.getBoundingClientRect().width || canvas.width
  player.resize(css)
  entries.add(entry)
  ensureLoop()
  return player
}
