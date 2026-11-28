// 公式の展示エリア（東園→西園のおおよその順路順）
window.ZONES = [
 {
  "id": "nihon",
  "name": "日本の動物",
  "area": "東園"
 },
 {
  "id": "kiji",
  "name": "キジ類・カワウソ・猛禽類",
  "area": "東園"
 },
 {
  "id": "zou",
  "name": "ゾウのすむ森",
  "area": "東園"
 },
 {
  "id": "prairie",
  "name": "プレーリーにすむ動物たち・世界のサル",
  "area": "東園"
 },
 {
  "id": "kuma",
  "name": "クマたちの丘",
  "area": "東園"
 },
 {
  "id": "tsuru",
  "name": "ツル・ヘビクイワシ・トキ",
  "area": "東園"
 },
 {
  "id": "gorilla",
  "name": "ゴリラ・トラのすむ森",
  "area": "東園"
 },
 {
  "id": "polar",
  "name": "ホッキョクグマとアザラシの海",
  "area": "東園"
 },
 {
  "id": "panda",
  "name": "パンダのもり",
  "area": "西園"
 },
 {
  "id": "aiai",
  "name": "アイアイのすむ森",
  "area": "西園"
 },
 {
  "id": "ryosei",
  "name": "両生爬虫類館",
  "area": "西園"
 },
 {
  "id": "shoju",
  "name": "小獣館",
  "area": "西園"
 },
 {
  "id": "yoru",
  "name": "夜の森・バク",
  "area": "西園"
 },
 {
  "id": "africa",
  "name": "アフリカの動物",
  "area": "西園"
 },
 {
  "id": "tori_w",
  "name": "西園の鳥たち",
  "area": "西園"
 },
 {
  "id": "step",
  "name": "子ども動物園 すてっぷ",
  "area": "西園"
 }
];
window.ROUTE = window.ZONES.map(z => z.id);

// 簡略マップ（公式マップの配置を参考にした独自のイメージ図。縮尺・形は正確ではありません）
window.MAP_LABEL = {
  polar: "ホッキョクグマ・アザラシ", kuma: "クマたちの丘", gorilla: "ゴリラ・トラ", tsuru: "ツル・トキ",
  zou: "ゾウ", prairie: "サル・バイソン", kiji: "猛禽・カワウソ", nihon: "日本の動物",
  panda: "パンダのもり", aiai: "アイアイ", ryosei: "両生爬虫類館", shoju: "小獣館",
  yoru: "夜の森・バク", africa: "アフリカの動物", tori_w: "西園の鳥", step: "すてっぷ"
};
window.MAPS = {
  "東園": {
    viewBox: "0 0 300 300",
    outline: "M18,140 L55,92 L115,48 L195,18 L262,16 L280,95 L284,168 L205,186 L190,238 L172,272 L128,276 L72,256 L62,205 Z",
    water: [{ cx: 72, cy: 222, rx: 14, ry: 10 }],
    landmarks: [
      { x: 150, y: 290, text: "正門（表門）↓ JR上野駅", gate: true },
      { x: 2, y: 150, text: "←いそっぷ橋", gate: true, anchor: "start" }, { x: 2, y: 163, text: "（西園へ）", gate: true, anchor: "start" },
      { x: 72, y: 207, text: "五重塔", small: true }
    ],
    pos: { polar: [72, 56], kuma: [96, 110], gorilla: [232, 52], tsuru: [158, 92], zou: [158, 140], prairie: [118, 170], kiji: [236, 150], nihon: [118, 230] }
  },
  "西園": {
    viewBox: "0 0 300 430",
    outline: "M30,130 L150,22 L215,28 L232,120 L262,250 L262,340 L230,395 L165,418 L120,410 L55,330 L22,200 Z",
    water: [{ cx: 118, cy: 290, rx: 62, ry: 82 }],
    landmarks: [
      { x: 118, y: 292, text: "不忍池", water: true },
      { x: 48, y: 108, text: "池之端門", gate: true },
      { x: 158, y: 428, text: "弁天門", gate: true },
      { x: 292, y: 222, text: "いそっぷ橋 →（東園へ）", gate: true, anchor: "end" }
    ],
    pos: { africa: [150, 58], shoju: [200, 108], ryosei: [62, 140], aiai: [70, 188], tori_w: [138, 150], panda: [212, 168], yoru: [222, 262], step: [218, 340] }
  }
};
