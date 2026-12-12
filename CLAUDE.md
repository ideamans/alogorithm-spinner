# CLAUDE.md - alogorithm-spinner

ローディング・AI の回答中に出す `<alogorithm-spinner>`（公開 npm `@ideamans/alogorithm-spinner`）。alogorithm2 のロゴの作り方（Trianglify 風の三角格子＋ blobs の輪郭）を、動き続けるインジケーターにしたもの。依存なし。

- `src/core.ts` モデル（初回に1回だけ作って固定）と1フレームの描画。DOM に依存しない
- `src/player.ts` キャンバスに貼って動かす。全インスタンスで rAF 1本・画面外は描かない・reduced motion で静止
- `src/element.ts` カスタム要素。属性名（kebab-case）とオプション名の対応は `ATTRIBUTES`
- `demo/index.html` プレイグラウンド（`dist/alogorithm-spinner.min.js` を読む。先に `bun run build`）

## 決まり

- **フェードを使わない。** 点・三角形の接続・blob の制御点・パレットは seed から1回だけ作り、毎フレーム動かすのは点の位置と塗りだけ
- **三角形を裏返さない。** 点の動きは「流れの場（進行波の和・勾配で上限）」＋「三角形の高さに比例する小さな揺れ」。
  `core.ts` の `FIELD_GRAD` `MAX_*` を上げたら `bun test`（seed 100 個 × 120 秒）で裏返りが出ないことを確かめる
- 同じ seed なら同じ見た目（blob の形は alogorithm2 の同じ seed のロゴと一致する。三角形の並びは一致しない）

## 属性・既定値を変えたら

README の表・`llms.txt`・`demo/index.html` の `FIELDS`・`core.ts` の `DEFAULTS` をそろえる。

## リリース

`package.json` の version を上げてコミット → `git tag vX.Y.Z && git push origin vX.Y.Z`。
`.github/workflows/publish.yml` が Trusted Publishing で出す（初回 0.1.0 だけは手元から `npm publish --access public`）。
