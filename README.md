# alogorithm-spinner

A loading / "thinking" indicator in one tag. A faceted blob, shaded like a sphere, whose points, outline and colors keep moving. It is the animated form of the ideaman's logo mark, which [alogorithm2](https://github.com/ideamans/alogorithm2) generates.

`<alogorithm-spinner>` is a custom element with no dependencies (Canvas 2D, about 6 KB gzipped). It works in plain HTML, in static (MPA) sites and in any framework.

ローディングや AI の回答中に出す、動き続けるインジケーターです。日本語の説明は[下](#日本語)にあります。

## Install

Script tag, no build step:

```html
<script src="https://cdn.jsdelivr.net/npm/@ideamans/alogorithm-spinner" defer></script>

<alogorithm-spinner size="24"></alogorithm-spinner>
```

With a bundler:

```bash
npm install @ideamans/alogorithm-spinner
```

```js
import '@ideamans/alogorithm-spinner' // registers <alogorithm-spinner>
```

## Examples

```html
<!-- next to text: without size it is 1.5em, so it follows the font size -->
<p><alogorithm-spinner></alogorithm-spinner> Generating an answer…</p>

<!-- your brand colors -->
<alogorithm-spinner size="32" palette="#ff3d6e,#ffd21f,#25b8f0"></alogorithm-spinner>

<!-- a different shape for each seed -->
<alogorithm-spinner size="48" seed="thinking"></alogorithm-spinner>

<!-- light from the upper right, slowly orbiting -->
<alogorithm-spinner size="64" light-angle="45" light-spin="30"></alogorithm-spinner>
```

Show it while waiting and remove it (or set `hidden`) when done.

## Attributes

| Attribute | Default | Meaning |
|---|---|---|
| `seed` | `alogorithm2` | Decides the shape, the grid and the palette. The same seed always looks the same |
| `palette` | `auto` | `auto` (picked from the seed), a name (`Spectral` `RdYlBu` `RdYlGn` `PuOr` `PiYG` `BrBG` `RdBu` `YlGnBu` `YlOrRd` `RdPu` `Vivid`) or comma-separated hex colors |
| `shape` | `blob` | `blob`, `circle` or `square` (rounded) |
| `size` | – | Width and height. A number means px; any CSS length works. Without it the element is `1.5em` |
| `speed` | `0.8` | Overall speed. `0` stops |
| `point-amp` | `0.3` | How much the grid points move. Capped at about `0.375` so that triangles never flip |
| `blob-amp` | `0.55` | How much the outline breathes (0–1) |
| `flow` | `0.18` | How fast the colors flow along the gradient |
| `spin` | `0.12` | How fast the color axes rotate |
| `sparkle` | `0.07` | Per-triangle color shimmer |
| `cell` | `0.2` | Triangle size, as a ratio of the width |
| `variance` | `1.2` | Irregularity of the grid |
| `extra-points` | `6` | Outline control points minus 3 |
| `randomness` | `4` | How irregular the outline is |
| `light-angle` | `135` | Light direction in degrees (0 = right, counter-clockwise, 135 = upper left) |
| `light-elevation` | `45` | Light height in degrees |
| `light-spin` | `0` | Light orbit speed in degrees per second (negative = clockwise) |
| `shade` | `0.75` | Strength of the sphere shading |
| `specular` | `0.5` | Specular highlight |
| `gloss` | `0.4` | Smooth gloss overlay (0 = pure low-poly) |
| `paused` | – | Present = stopped |
| `label` | `Loading` | `aria-label`. The element has `role="status"` unless you set a role |

`seed` `palette` `cell` `variance` `extra-points` `randomness` rebuild the shape. The others only change the motion, so they can change while it runs.

## How it moves

Nothing fades. The model is built once from the seed: grid points (a jittered grid, as in Trianglify), a Delaunay triangulation, blob control points (as in blobs v2) and a palette. After that, each frame only moves the points and recolors the triangles.

- Points move with a smooth flow field (a sum of travelling waves) plus a small per-point wobble. Its strength is limited so that visible triangles never flip; a test runs 100 seeds for 120 seconds to check this
- The outline control points breathe in and out
- The colors mix an x and a y gradient in Lab, as Trianglify does. The axes rotate and the colors move back and forth along the gradient
- Each triangle is shaded as part of a sphere (Lambert + specular) whose radius follows the outline, plus a soft gloss gradient

It draws one still frame under `prefers-reduced-motion: reduce`. It skips elements that are off screen, and all instances share one `requestAnimationFrame`.

## JavaScript API

```js
import { createPlayer } from '@ideamans/alogorithm-spinner/core' // no side effects

const player = createPlayer(document.querySelector('canvas'), { seed: 'ai', palette: 'Vivid' })
player.update({ speed: 1.2 })
player.resize(48) // CSS px
player.pause()
player.destroy()
```

`defineAlogorithmSpinner('my-tag')` registers the element under another name. `createModel` and `drawFrame` draw a single frame onto any 2D context.

## Development

```bash
bun install
bun run build   # dist/
bun test
python3 -m http.server 8771   # http://127.0.0.1:8771/demo/ (playground)
```

---

## 日本語

[アイデアマンズのロゴ（alogorithm2）](https://github.com/ideamans/alogorithm2)の作り方（三角格子とblob）を、動くインジケーターにしたものです。ローディングや AI の回答中の表示に使います。

```html
<script src="https://cdn.jsdelivr.net/npm/@ideamans/alogorithm-spinner" defer></script>
<alogorithm-spinner size="24"></alogorithm-spinner>
```

- `size` を付けなければ `1.5em` で、周りの文字の大きさに合わせて表示されます
- `seed` が同じなら、いつ見ても同じ形・配色です。アイコンを変えたければ `seed` を変えます
- 色は `palette="#ff3d6e,#ffd21f,#25b8f0"` のように、自社の色で指定できます
- 光源の向きの既定は左上（`light-angle="135"`）です。`light-spin` を指定すると、光源が回り続けます
- 属性は上の表のとおりです。`demo/index.html` のプレイグラウンドで、スライダーを動かしながら値を決められます

## License

MIT. The outline and the random generator follow [blobs](https://github.com/g-harel/blobs) (MIT); see [LICENSE](LICENSE).
