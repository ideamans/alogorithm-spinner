// <alogorithm-spinner> カスタム要素。どのフレームワークでも、素の HTML でも使える
import { DEFAULTS, AlogorithmSpinnerOptions, Shape } from './core.js'
import { createPlayer, AlogorithmSpinnerPlayer } from './player.js'

type Key = keyof AlogorithmSpinnerOptions

/** 属性名（kebab-case）→ オプション名 */
export const ATTRIBUTES: Record<string, Key> = {
  seed: 'seed',
  palette: 'palette',
  shape: 'shape',
  speed: 'speed',
  'point-amp': 'pointAmp',
  'blob-amp': 'blobAmp',
  flow: 'flow',
  spin: 'spin',
  sparkle: 'sparkle',
  cell: 'cell',
  variance: 'variance',
  'extra-points': 'extraPoints',
  randomness: 'randomness',
  'light-angle': 'lightAngle',
  'light-elevation': 'lightElevation',
  'light-spin': 'lightSpin',
  shade: 'shade',
  specular: 'specular',
  gloss: 'gloss',
}

function parse(key: Key, value: string | null): AlogorithmSpinnerOptions[Key] {
  const def = DEFAULTS[key]
  if (value === null) return def
  if (typeof def === 'number') {
    const n = Number(value)
    return Number.isFinite(n) ? n : def
  }
  if (key === 'shape') return (['blob', 'circle', 'square'].includes(value) ? value : def) as Shape
  return value
}

const BaseElement: typeof HTMLElement =
  typeof HTMLElement !== 'undefined' ? HTMLElement : (class {} as unknown as typeof HTMLElement)

export class AlogorithmSpinnerElement extends BaseElement {
  static get observedAttributes() {
    return [...Object.keys(ATTRIBUTES), 'size', 'paused', 'label']
  }

  #canvas: HTMLCanvasElement
  #player?: AlogorithmSpinnerPlayer
  #ro?: ResizeObserver

  constructor() {
    super()
    const root = this.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>
      :host { display: inline-block; width: 1.5em; height: 1.5em; vertical-align: middle; line-height: 0; }
      :host([hidden]) { display: none; }
      canvas { width: 100%; height: 100%; display: block; }
    </style><canvas part="canvas"></canvas>`
    this.#canvas = root.querySelector('canvas')!
  }

  #options(): Partial<AlogorithmSpinnerOptions> {
    const o: Partial<AlogorithmSpinnerOptions> = {}
    for (const [attr, key] of Object.entries(ATTRIBUTES)) (o as Record<string, unknown>)[key] = parse(key, this.getAttribute(attr))
    return o
  }

  #applySize() {
    const size = this.getAttribute('size')
    if (size === null) return
    const v = /^\d+(\.\d+)?$/.test(size) ? size + 'px' : size
    this.style.width = v
    this.style.height = v
  }

  #applyLabel() {
    if (!this.hasAttribute('role')) this.setAttribute('role', 'status')
    this.setAttribute('aria-label', this.getAttribute('label') ?? 'Loading')
  }

  connectedCallback() {
    this.#applySize()
    this.#applyLabel()
    this.#player = createPlayer(this.#canvas, this.#options())
    if (this.hasAttribute('paused')) this.#player.pause()
    this.#ro = new ResizeObserver(() => {
      const r = this.getBoundingClientRect()
      this.#player?.resize(Math.min(r.width, r.height) || r.width)
    })
    this.#ro.observe(this)
  }

  disconnectedCallback() {
    this.#ro?.disconnect()
    this.#player?.destroy()
    this.#player = undefined
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null) {
    if (name === 'size') return this.#applySize()
    if (name === 'label') return this.#applyLabel()
    if (!this.#player) return
    if (name === 'paused') return value === null ? this.#player.play() : this.#player.pause()
    const key = ATTRIBUTES[name]
    if (key) this.#player.update({ [key]: parse(key, value) })
  }

  /** seed から自動で選ばれたパレットの名前 */
  get paletteName(): string | undefined {
    return this.#player?.paletteName
  }
  pause() {
    this.setAttribute('paused', '')
  }
  play() {
    this.removeAttribute('paused')
  }
}

/** カスタム要素を登録する（同じ名前が登録済みなら何もしない） */
export function defineAlogorithmSpinner(tagName = 'alogorithm-spinner') {
  if (typeof customElements === 'undefined') return
  if (!customElements.get(tagName)) customElements.define(tagName, class extends AlogorithmSpinnerElement {})
}

declare global {
  interface HTMLElementTagNameMap {
    'alogorithm-spinner': AlogorithmSpinnerElement
  }
}
