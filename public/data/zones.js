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
