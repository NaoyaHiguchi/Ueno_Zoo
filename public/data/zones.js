// 展示エリア（座標はおおよその目安です）
window.ZONES = [
  // ===== 東園 =====
  { id: "omotemon",  name: "表門・旧パンダ舎周辺", area: "東園", lat: 35.71545, lng: 139.77245 },
  { id: "saruyama",  name: "サル山",               area: "東園", lat: 35.71515, lng: 139.77180 },
  { id: "zou",       name: "ゾウのすむ森",         area: "東園", lat: 35.71610, lng: 139.77120 },
  { id: "tori_e",    name: "東園の鳥類舎・猛禽舎", area: "東園", lat: 35.71560, lng: 139.77105 },
  { id: "nihon",     name: "日本の動物・日本の鳥", area: "東園", lat: 35.71655, lng: 139.77195 },
  { id: "kuma",      name: "クマたちの丘",         area: "東園", lat: 35.71705, lng: 139.77240 },
  { id: "polar",     name: "ホッキョクグマとアザラシの海", area: "東園", lat: 35.71745, lng: 139.77300 },
  { id: "gorilla",   name: "ゴリラ・トラの住む森", area: "東園", lat: 35.71680, lng: 139.77350 },
  { id: "lion",      name: "ライオン舎周辺",       area: "東園", lat: 35.71620, lng: 139.77300 },
  { id: "aesop",     name: "いそっぷ橋（東園⇔西園）", area: "東園", lat: 35.71735, lng: 139.77060, isWaypoint: true },
  // ===== 西園 =====
  { id: "aiai",      name: "アイアイのすむ森",     area: "西園", lat: 35.71820, lng: 139.76960 },
  { id: "shoju",     name: "小獣館",               area: "西園", lat: 35.71855, lng: 139.76895 },
  { id: "ryosei",    name: "両生爬虫類館",         area: "西園", lat: 35.71775, lng: 139.76930 },
  { id: "africa",    name: "アフリカの動物（キリン・シマウマ・オカピ）", area: "西園", lat: 35.71880, lng: 139.76790 },
  { id: "kaba",      name: "カバ・サイの展示",     area: "西園", lat: 35.71830, lng: 139.76820 },
  { id: "mizudori",  name: "ペンギン・フラミンゴ・水辺の鳥", area: "西園", lat: 35.71720, lng: 139.76880 },
  { id: "panda_w",   name: "パンダのもり・レッサーパンダ", area: "西園", lat: 35.71655, lng: 139.76930 },
  { id: "step",      name: "子ども動物園すてっぷ", area: "西園", lat: 35.71770, lng: 139.76790 },
  { id: "shinobazu", name: "不忍池（野鳥の観察）", area: "西園", lat: 35.71600, lng: 139.76990 }
];

// おすすめ順路（ゾーンID順）
window.ROUTE = [
  "omotemon", "saruyama", "tori_e", "zou", "nihon", "kuma", "polar", "gorilla", "lion",
  "aesop", "ryosei", "aiai", "shoju", "kaba", "africa", "step", "mizudori", "panda_w", "shinobazu"
];
