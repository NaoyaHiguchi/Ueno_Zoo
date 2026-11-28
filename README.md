# 上野どうぶつ図鑑マップ

上野動物園の地図に、動物の生態や豆知識を載せたスマホ向けWebサイトです（約100種）。

## 機能
- 🗺️ 地図：東園・西園のエリアごとにピンを表示。タップするとそこにいる動物の一覧が出る
- 📍 現在地表示、👀 現在地から一番近いエリアを開く、🧭 おすすめ順路
- 📖 図鑑：検索、東園／西園・分類での絞り込み、近い順の並べ替え
- ✅ 「見た！」チェックリスト、★見たいリスト、動物ごとのメモ（記録は端末内に保存）
- 🏅 記録：達成率、バッジ、見た時刻のタイムライン、結果のシェア
- 💡 豆知識ガチャ、豆知識クイズ
- 📶 オフライン対応：一度開くとアプリ本体と表示した地図がキャッシュされる。ホーム画面にも追加できる

## Cloudflare で公開する
Cloudflare ダッシュボード →「Workers & Pages」→「作成」→ GitHub リポジトリをインポート。
- プロジェクト名：`ueno-zoo`（`wrangler.jsonc` の `name` と同じにする）
- ビルドコマンド：空欄
- デプロイコマンド：`npx wrangler deploy`

公開されるのは `public/` フォルダの中身です。

## データの修正
- 動物：`public/data/animals-east.js`、`public/data/animals-west.js`
- エリアの位置（緯度経度）：`public/data/zones.js`

※ 展示場所はおおよその目安です。展示中の動物は変わることがあるので、[公式サイト](https://www.tokyo-zoo.net/zoo/ueno/)で確認してください。
地図データ © OpenStreetMap contributors / Leaflet (BSD-2-Clause, `public/vendor/leaflet/LICENSE`)
