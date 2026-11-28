(() => {
  "use strict";
  const ANIMALS = window.ANIMALS;
  const ZONES = window.ZONES;
  const ZONE = Object.fromEntries(ZONES.map(z => [z.id, z]));
  const BY_ID = Object.fromEntries(ANIMALS.map(a => [a.id, a]));
  const STATUS_LABEL = { CR: "絶滅危惧IA類(CR)", EN: "絶滅危惧IB類(EN)", VU: "絶滅危惧II類(VU)", NT: "準絶滅危惧(NT)", LC: "低懸念(LC)", DD: "情報不足(DD)", DOM: "家畜・飼育品種" };
  const AREA_COLOR = { "東園": "#e07a2f", "西園": "#2f6fe0" };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // ---------- 保存（端末内） ----------
  const KEY = "uenozoo.v1";
  let store = { seen: {}, fav: {}, memo: {} };
  try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  const isSeen = id => !!store.seen[id];
  function toggleSeen(id) {
    if (store.seen[id]) delete store.seen[id];
    else { store.seen[id] = Date.now(); toast(`${BY_ID[id].emoji} ${BY_ID[id].name} を見た！`); }
    save(); refreshAll(); checkNewBadges();
  }
  function toggleFav(id) { if (store.fav[id]) delete store.fav[id]; else store.fav[id] = 1; save(); refreshAll(); }

  // ---------- トースト ----------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2200);
  }

  // ---------- タブ ----------
  // ---------- 再読み込みしても表示を維持 ----------
  const SKEY = KEY + ".ui";
  let curView = "area";
  let restoring = false;
  function saveUI() {
    if (restoring) return;
    const ui = {
      view: curView, zone: curZone, animal: current,
      filter, scroll: {}
    };
    $$(".view").forEach(v => { ui.scroll[v.id] = v.scrollTop; });
    try { sessionStorage.setItem(SKEY, JSON.stringify(ui)); localStorage.setItem(SKEY, JSON.stringify(ui)); } catch (e) {}
  }
  let saveTimer;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveUI, 200); };

  function showView(name) {
    curView = name;
    $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name));
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
    if (name === "record") renderRecord();
    saveSoon();
  }
  $$(".tab").forEach(t => t.addEventListener("click", () => {
    // 「マップ」タブを押したら、エリアの中にいても園内マップのページに戻る
    if (t.dataset.view === "area") { closeZone(); $("#view-area").scrollTo({ top: 0, behavior: "smooth" }); }
    showView(t.dataset.view);
  }));

  // ---------- エリア（東園／西園 → エリア → 動物） ----------
  let curArea = "東園", curZone = null;
  try { curArea = localStorage.getItem(KEY + ".area") || "東園"; } catch (e) {}
  const zonesOf = area => window.ROUTE.map(id => ZONE[id]).filter(z => z.area === area);
  const animalsOf = zid => ANIMALS.filter(a => a.zone === zid);
  const NUM = "①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮";

  function renderArea() {
    $$("#areaSeg button").forEach(b => b.classList.toggle("active", b.dataset.area === curArea));
    $("#zoneList").innerHTML = zonesOf(curArea).map((z, i) => {
      const list = animalsOf(z.id), n = list.filter(a => isSeen(a.id)).length, done = n === list.length;
      return `<li class="zone-card ${done ? "done" : ""}" data-zone="${z.id}" style="--c:${AREA_COLOR[z.area]}">
        <div class="zc-num">${NUM[i] || i + 1}</div>
        <div class="zc-main">
          <div class="zc-name">${esc(z.name)}</div>
          <div class="zc-emojis">${list.slice(0, 8).map(a => isSeen(a.id) ? "✅" : a.emoji).join("")}</div>
          <div class="track"><div class="fill" style="width:${n / list.length * 100}%"></div></div>
        </div>
        <div class="zc-count">${done ? "🎉" : ""}${n}/${list.length}</div>
      </li>`;
    }).join("") + `<li class="zone-hint">${curArea === "東園" ? "西園へは「いそっぷ橋」を渡って行けます 🌉" : "東園へは「いそっぷ橋」を渡って戻れます 🌉"}</li>`;
    renderMap();
    if (curZone) renderZone();
  }
  function renderMap() {
    const M = (window.MAPS || {})[curArea]; if (!M) return;
    const col = AREA_COLOR[curArea];
    const zs = zonesOf(curArea);
    const vb = M.viewBox.split(" ").map(Number);
    let svg = `<svg viewBox="${M.viewBox}" class="area-map" role="img" aria-label="${curArea}のマップ">
      <defs><pattern id="grass" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" class="m-grass"/><circle cx="2" cy="2" r=".7" class="m-grass-dot"/><circle cx="6" cy="6" r=".7" class="m-grass-dot"/></pattern></defs>`;
    svg += `<path d="${M.outline}" class="m-park-shadow" transform="translate(0,3)"/><path d="${M.outline}" class="m-park"/>`;
    (M.water || []).forEach(w => {
      svg += `<path d="${w.d}" class="m-water"/>`;
      if (w.label) svg += `<text x="${w.lx}" y="${w.ly}" text-anchor="middle" class="m-wlabel">${esc(w.label)}</text><text x="${w.lx}" y="${w.ly + 16}" text-anchor="middle" class="m-small">🦆 カモやカワウも</text>`;
    });
    (M.paths || []).forEach(d => { svg += `<path d="${d}" class="m-path-edge"/>`; });
    (M.paths || []).forEach(d => { svg += `<path d="${d}" class="m-path"/>`; });
    (M.trees || []).forEach(([x, y]) => { svg += `<circle cx="${x}" cy="${y}" r="5" class="m-tree"/><circle cx="${x - 1.5}" cy="${y - 1.5}" r="2" class="m-tree-hi"/>`; });
    zs.forEach((z, i) => {
      const Z = M.zones[z.id]; if (!Z) return;
      const [x, y, w, h] = Z.box;
      const list = animalsOf(z.id), n = list.filter(a => isSeen(a.id)).length, done = n === list.length;
      const label = (window.MAP_LABEL || {})[z.id] || z.name;
      svg += `<g class="m-zone ${done ? "done" : ""}" data-zone="${z.id}" tabindex="0" role="button" aria-label="${esc(z.name)}">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" class="m-encl" style="stroke:${done ? "#2f7d4f" : col}"/>
        <text x="${x + w / 2}" y="${y + h / 2 + 3}" text-anchor="middle" class="m-count">${n}/${list.length}</text>
        <rect x="${x + 6}" y="${y + h - 3}" width="${w - 12}" height="4" rx="2" class="m-bar-bg"/>
        <rect x="${x + 6}" y="${y + h - 3}" width="${(w - 12) * n / list.length}" height="4" rx="2" fill="${done ? "#2f7d4f" : col}"/>
        <circle cx="${x}" cy="${y}" r="10" fill="${done ? "#2f7d4f" : col}" class="m-badge"/>
        <text x="${x}" y="${y + 4}" text-anchor="middle" class="m-num">${done ? "✓" : i + 1}</text>
        <text x="${x + w / 2}" y="${y + h + 13}" text-anchor="middle" class="m-label">${esc(label)}</text>
      </g>`;
    });
    (M.landmarks || []).forEach(l => {
      if (l.icon) svg += `<text x="${l.ix}" y="${l.iy}" text-anchor="middle" class="m-icon">${l.icon}</text>`;
      svg += `<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor || "middle"}" class="${l.gate ? "m-gate" : "m-small"}">${esc(l.text)}</text>`;
    });
    // 方位記号
    const cx = vb[2] - 18, cy = 20;
    svg += `<g class="m-compass"><circle cx="${cx}" cy="${cy}" r="12"/><path d="M${cx},${cy - 9} L${cx + 4},${cy + 3} L${cx},${cy} L${cx - 4},${cy + 3} Z"/><text x="${cx}" y="${cy + 10}" text-anchor="middle">N</text></g>`;
    $("#areaMap").innerHTML = svg + "</svg>";
  }
  $("#areaMap").addEventListener("click", e => { const g = e.target.closest("[data-zone]"); if (g) openZone(g.dataset.zone); });

  function renderZone() {
    const z = ZONE[curZone], list = animalsOf(z.id), n = list.filter(a => isSeen(a.id)).length;
    $("#zoneTitle").innerHTML = `<span class="area-tag ${z.area}">${z.area}</span>${esc(z.name)}`;
    $("#zoneProgress").textContent = `見た ${n} / ${list.length}`;
    $("#zoneAnimals").innerHTML = list.map(itemHTML).join("");
  }
  function openZone(id) {
    setTimeout(saveSoon, 0);
    curZone = id; renderZone();
    $("#zonePane").hidden = true; $("#zoneDetail").hidden = false; $("#view-area").scrollTop = 0;
  }
  function closeZone() { curZone = null; $("#zoneDetail").hidden = true; $("#zonePane").hidden = false; saveSoon(); }
  $$("#areaSeg button").forEach(b => b.addEventListener("click", () => {
    curArea = b.dataset.area; try { localStorage.setItem(KEY + ".area", curArea); } catch (e) {}
    closeZone(); renderArea();
  }));
  $("#zoneList").addEventListener("click", e => { const li = e.target.closest("[data-zone]"); if (li) openZone(li.dataset.zone); });
  $("#btnBack").addEventListener("click", closeZone);

  // ---------- 図鑑一覧 ----------
  const filter = { q: "", area: "", state: "", cat: "" };
  const cats = [...new Set(ANIMALS.map(a => a.cat))];
  $("#catChips").innerHTML = `<button class="chip active" data-cat="">全分類</button>` + cats.map(c => `<button class="chip" data-cat="${c}">${c}</button>`).join("");
  function bindChips(sel, key) {
    $$(sel + " .chip").forEach(c => c.addEventListener("click", () => {
      $$(sel + " .chip").forEach(x => x.classList.remove("active")); c.classList.add("active");
      filter[key] = c.dataset[key]; renderList();
    }));
  }
  bindChips("#areaChips", "area"); bindChips("#stateChips", "state"); bindChips("#catChips", "cat");
  $("#search").addEventListener("input", e => { filter.q = e.target.value.trim(); renderList(); });

  const kata = s => s.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
  function renderList() {
    const q = kata(filter.q.toLowerCase());
    let list = ANIMALS.filter(a => {
      const z = ZONE[a.zone];
      if (filter.area && z.area !== filter.area) return false;
      if (filter.cat && a.cat !== filter.cat) return false;
      if (filter.state === "seen" && !isSeen(a.id)) return false;
      if (filter.state === "unseen" && isSeen(a.id)) return false;
      if (filter.state === "fav" && !store.fav[a.id]) return false;
      if (q && !kata((a.name + a.en + z.name).toLowerCase()).includes(q)) return false;
      return true;
    });
    $("#animalList").innerHTML = list.length ? list.map(itemHTML).join("") : `<li class="empty">該当する動物がいません</li>`;
  }
  function itemHTML(a) {
      const z = ZONE[a.zone], d = "";
      return `<li class="animal-item ${isSeen(a.id) ? "seen" : ""}" data-id="${a.id}">
        <div class="emoji">${a.img ? `<img class="thumb" src="${a.img}" alt="" loading="lazy">` : a.emoji}</div>
        <div class="meta"><div class="name">${esc(a.name)}${a.pause ? ' <span class="pause-mini">休止中</span>' : ""}</div>
          <div class="zone"><span class="area-tag ${z.area}">${z.area}</span>${esc(z.name)}${d}</div></div>
        <button class="icon-btn star ${store.fav[a.id] ? "on" : ""}" data-act="fav" aria-label="見たい">${store.fav[a.id] ? "★" : "☆"}</button>
        <button class="check ${isSeen(a.id) ? "on" : ""}" data-act="seen" aria-label="見た">✓</button>
      </li>`;
  }
  const onItemClick = e => {
    const li = e.target.closest(".animal-item"); if (!li) return;
    const act = e.target.closest("[data-act]");
    if (act) { act.dataset.act === "seen" ? toggleSeen(li.dataset.id) : toggleFav(li.dataset.id); return; }
    openDetail(li.dataset.id);
  };
  $("#animalList").addEventListener("click", onItemClick);
  $("#zoneAnimals").addEventListener("click", onItemClick);
  // 図鑑：下にスクロールしたら絞り込みを隠し、検索欄だけ残す
  (() => {
    const v = $("#view-list"), f = $("#filters");
    let lastY = 0;
    v.addEventListener("scroll", () => {
      const y = v.scrollTop;
      if (y < 20) { f.classList.remove("compact"); lastY = y; return; }
      if (y > lastY + 8 && y > 60) { f.classList.add("compact"); lastY = y; }
      else if (y < lastY - 24) { f.classList.remove("compact"); lastY = y; }
      else if (y > lastY) lastY = y;
    }, { passive: true });
  })();
  const disc = document.createElement("p");
  disc.className = "disclaimer-inline";
  disc.innerHTML = $(".disclaimer").innerHTML;
  $("#view-list").appendChild(disc);

  // ---------- 詳細シート ----------
  let current = null;
  function openDetail(id) {
    setTimeout(saveSoon, 0);
    current = id; renderDetail();
    $("#sheet").hidden = false;
  }
  function renderDetail() {
    const a = BY_ID[current]; if (!a) return;
    const z = ZONE[a.zone];
    const seenAt = store.seen[a.id] ? new Date(store.seen[a.id]) : null;
    $("#sheetContent").innerHTML = `
      ${a.img ? `<figure class="d-photo"><img src="${a.img}" alt="${esc(a.name)}"><details class="credit"><summary aria-label="写真の情報">ⓘ</summary><div>📷 ${esc(a.credit.artist)} / <a href="${a.credit.page}" target="_blank" rel="noopener">${esc(a.credit.license)}</a>（Wikimedia Commons）</div></details></figure>` : ""}
      <div class="d-head"><div class="d-emoji">${a.emoji}</div>
        <div><h2 class="d-name">${esc(a.name)}</h2><div class="d-en">${esc(a.en)}</div></div></div>
      <div class="d-tags">
        <span class="tag"><span class="area-tag ${z.area}">${z.area}</span>${esc(z.name)}</span>
        <span class="tag">${esc(a.cat)}</span>
        ${a.status ? `<span class="tag ${a.status}">${STATUS_LABEL[a.status] || a.status}</span>` : ""}
        ${a.pause ? `<span class="tag pause">展示休止中</span>` : ""}
      </div>
      <div class="d-sec"><h3>🌿 生態</h3><p>${esc(a.info)}</p></div>
      <div class="d-sec"><h3>💡 豆知識</h3><ul>${a.trivia.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
      <div class="d-sec"><h3>📋 データ</h3><dl class="facts">
        ${a.sci ? `<dt>学名</dt><dd><i>${esc(a.sci)}</i></dd>` : ""}
        ${a.dist ? `<dt>分布</dt><dd>${esc(a.dist)}</dd>` : ""}
        ${a.size ? `<dt>大きさ</dt><dd>${esc(a.size)}</dd>` : ""}
        ${a.food ? `<dt>食べ物</dt><dd>${esc(a.food)}</dd>` : ""}
        ${a.red ? `<dt>レッドリスト</dt><dd>${esc(a.red)}</dd>` : ""}
      </dl>
      <a class="official" href="${a.url}" target="_blank" rel="noopener">公式の生き物図鑑で詳しく見る ↗</a></div>
      <div class="d-actions">
        <button class="btn ${isSeen(a.id) ? "" : "primary"}" id="dSeen">${isSeen(a.id) ? "✓ 見た！（取り消す）" : "👀 見た！"}</button>
        <button class="btn" id="dFav">${store.fav[a.id] ? "★ 見たい" : "☆ 見たい"}</button>
        <button class="btn" id="dMap">🗺️ エリア</button>
      </div>
      ${seenAt ? `<div class="d-seen-at">${seenAt.toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} に見ました</div>` : ""}
      <textarea class="d-memo" id="dMemo" placeholder="メモ（例：寝てた、ごはん中だった…）">${esc(store.memo[a.id] || "")}</textarea>`;
    $("#dSeen").onclick = () => { toggleSeen(a.id); renderDetail(); };
    $("#dFav").onclick = () => { toggleFav(a.id); renderDetail(); };
    $("#dMap").onclick = () => { closeDetail(); curArea = z.area; showView("area"); renderArea(); openZone(z.id); };
    $("#dMemo").oninput = e => { const v = e.target.value; if (v) store.memo[a.id] = v; else delete store.memo[a.id]; save(); };
  }
  function closeDetail() { $("#sheet").hidden = true; current = null; saveSoon(); }
  $$("#sheet [data-close]").forEach(el => el.addEventListener("click", closeDetail));

  // ---------- 記録・バッジ ----------
  const BADGES = [
    { id: "first", icon: "🐣", name: "はじめの一歩", desc: "1種見る", test: s => s.length >= 1 },
    { id: "ten", icon: "🥉", name: "10種達成", desc: "10種見る", test: s => s.length >= 10 },
    { id: "thirty", icon: "🥈", name: "30種達成", desc: "30種見る", test: s => s.length >= 30 },
    { id: "fifty", icon: "🥇", name: "半分制覇", desc: "50種見る", test: s => s.length >= 50 },
    { id: "all", icon: "👑", name: "完全制覇", desc: "全部見る", test: s => s.length >= ANIMALS.length },
    { id: "east", icon: "🌅", name: "東園マスター", desc: "東園を全部", test: s => areaDone("東園") },
    { id: "west", icon: "🌇", name: "西園マスター", desc: "西園を全部", test: s => areaDone("西園") },
    { id: "big5", icon: "🐘", name: "大物ハンター", desc: "ゾウ・キリン・ゴリラ・トラ・ホッキョクグマ", test: s => ["asian-elephant", "giraffe", "western-lowland-gorilla", "sumatran-tiger", "polar-bear"].every(id => store.seen[id]) },
    { id: "rare", icon: "🦄", name: "珍獣ハンター", desc: "コビトカバ・アイアイ・ツチブタ・ハリモグラ", test: s => ["pygmy-hippopotamus", "aye-aye", "aardvark", "short-beaked-echidna"].every(id => store.seen[id]) },
    { id: "cr", icon: "🛡️", name: "守りたい命", desc: "CR(絶滅寸前)を5種", test: s => s.filter(id => BY_ID[id].status === "CR").length >= 5 },
    { id: "bird", icon: "🪶", name: "バードウォッチャー", desc: "鳥類を15種", test: s => s.filter(id => BY_ID[id].cat === "鳥類").length >= 15 },
    { id: "reptile", icon: "🐊", name: "は虫類好き", desc: "爬虫類・両生類を8種", test: s => s.filter(id => ["爬虫類", "両生類"].includes(BY_ID[id].cat)).length >= 8 },
    { id: "night", icon: "🌙", name: "夜の住人", desc: "アイアイ・スンダスローロリス・ショウガラゴ", test: s => ["aye-aye", "greater-slow-loris", "lesser-bushbaby"].every(id => store.seen[id]) },
    { id: "japan", icon: "🗾", name: "日本の生き物通", desc: "「日本の動物」エリアを全部", test: s => ANIMALS.filter(a => a.zone === "nihon").every(a => store.seen[a.id]) },
    { id: "hoshi", icon: "🆘", name: "未来へつなぐ", desc: "CR・ENを15種", test: s => s.filter(id => ["CR", "EN"].includes(BY_ID[id].status)).length >= 15 }
  ];
  function areaDone(area) { return ANIMALS.filter(a => ZONE[a.zone].area === area).every(a => store.seen[a.id]); }
  const seenIds = () => Object.keys(store.seen).filter(id => BY_ID[id]);
  let gotBadges = new Set(BADGES.filter(b => b.test(seenIds())).map(b => b.id));
  function checkNewBadges() {
    const s = seenIds();
    BADGES.forEach(b => { if (!gotBadges.has(b.id) && b.test(s)) { gotBadges.add(b.id); setTimeout(() => toast(`🏅 バッジ獲得：${b.icon} ${b.name}`), 900); } });
    BADGES.forEach(b => { if (!b.test(s)) gotBadges.delete(b.id); });
  }

  function renderRecord() {
    const s = seenIds(), total = ANIMALS.length;
    $("#seenCount").textContent = s.length; $("#totalCount").textContent = `/ ${total} 種`;
    const C = 2 * Math.PI * 52, fg = $("#ringFg");
    fg.style.strokeDasharray = C; fg.style.strokeDashoffset = C * (1 - s.length / total);
    $("#areaBars").innerHTML = ["東園", "西園"].map(area => {
      const all = ANIMALS.filter(a => ZONE[a.zone].area === area), n = all.filter(a => store.seen[a.id]).length;
      return `<div class="bar">${area} ${n} / ${all.length}<div class="track"><div class="fill" style="width:${n / all.length * 100}%;background:${AREA_COLOR[area]}"></div></div></div>`;
    }).join("");
    $("#badges").innerHTML = BADGES.map(b => `<div class="badge ${b.test(s) ? "got" : ""}"><span class="b-icon">${b.icon}</span><b>${b.name}</b>${b.desc}</div>`).join("");
    const tl = s.map(id => [id, store.seen[id]]).sort((a, b) => b[1] - a[1]);
    $("#timeline").innerHTML = tl.length ? tl.map(([id, t]) => {
      const a = BY_ID[id], d = new Date(t);
      return `<li data-id="${id}"><time>${d.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}</time><div>${a.emoji} ${esc(a.name)}${store.memo[id] ? `<div class="memo">${esc(store.memo[id])}</div>` : ""}</div></li>`;
    }).join("") : `<li class="empty">まだ記録がありません。図鑑の ✓ を押してみよう！</li>`;
  }
  $("#timeline").addEventListener("click", e => { const li = e.target.closest("li[data-id]"); if (li) openDetail(li.dataset.id); });
  $("#btnReset").addEventListener("click", () => {
    if (!confirm("見た！・見たい・メモの記録をすべて消しますか？")) return;
    store = { seen: {}, fav: {}, memo: {} }; save(); gotBadges = new Set(); refreshAll(); toast("リセットしました");
  });
  $("#btnShare").addEventListener("click", async () => {
    const s = seenIds();
    const badges = BADGES.filter(b => b.test(s)).map(b => b.icon).join("");
    const text = `上野動物園で ${s.length} / ${ANIMALS.length} 種の動物を見ました！ ${badges}\n` + s.slice(0, 20).map(id => BY_ID[id].emoji).join("");
    try {
      if (navigator.share) await navigator.share({ title: "上野どうぶつ図鑑", text, url: location.href });
      else { await navigator.clipboard.writeText(text + "\n" + location.href); toast("コピーしました"); }
    } catch (e) {}
  });

  // ---------- 豆知識ガチャ ----------
  const ALL_TRIVIA = ANIMALS.flatMap(a => a.trivia.map(t => ({ a, t })));
  $("#btnGacha").addEventListener("click", () => {
    const { a, t } = ALL_TRIVIA[Math.floor(Math.random() * ALL_TRIVIA.length)];
    const z = ZONE[a.zone];
    const card = $("#gachaCard");
    card.innerHTML = `${a.img ? `<img class="gacha-img" src="${a.img}" alt="">` : `<span class="gacha-emoji">${a.emoji}</span>`}<p class="who">${esc(a.name)}</p><p>${esc(t)}</p><p style="font-size:12px;color:var(--sub)">📍 ${z.area}・${esc(z.name)}</p>`;
    card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop");
    card.onclick = () => openDetail(a.id);
  });

  // ---------- クイズ ----------
  const shuffle = arr => { const r = arr.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  let score = 0, played = 0;
  function nextQuiz() {
    const pool = ANIMALS.filter(a => a.status !== "DOM" && !a.id.includes("panda"));
    const ans = pool[Math.floor(Math.random() * pool.length)];
    const t = ans.trivia[Math.floor(Math.random() * ans.trivia.length)];
    // 名前を伏せ字にする
    const stem = ans.name.replace(/（.*）/, "");
    const hint = t.split(stem).join("〇〇");
    const others = shuffle(pool.filter(a => a.id !== ans.id && a.cat === ans.cat)).slice(0, 3);
    const opts = shuffle([ans, ...others]);
    $("#quiz").innerHTML = `<div class="q">Q. この豆知識はどの動物？<br>「${esc(hint)}」</div>` +
      opts.map(o => `<button class="opt" data-id="${o.id}">${o.emoji} ${esc(o.name)}</button>`).join("") +
      `<div class="result" id="quizResult">正解 ${score} / ${played} 問</div>`;
    $$("#quiz .opt").forEach(b => b.addEventListener("click", () => {
      if ($("#quiz").dataset.done === "1") return;
      $("#quiz").dataset.done = "1"; played++;
      const ok = b.dataset.id === ans.id; if (ok) score++;
      $$("#quiz .opt").forEach(x => { if (x.dataset.id === ans.id) x.classList.add("correct"); else if (x === b) x.classList.add("wrong"); });
      $("#quizResult").innerHTML = `${ok ? "⭕ 正解！" : "❌ ざんねん！"} 正解は <b>${esc(ans.name)}</b>（${ZONE[ans.zone].area}・${esc(ZONE[ans.zone].name)}）<br>正解 ${score} / ${played} 問`;
    }));
    $("#quiz").dataset.done = "0";
  }
  $("#btnQuiz").addEventListener("click", nextQuiz);

  // ---------- 全体更新 ----------
  function refreshAll() {
    const s = seenIds();
    $("#progressMini").textContent = `見た ${s.length} / ${ANIMALS.length}`;
    renderList(); renderArea();
    if ($("#view-record").classList.contains("active")) renderRecord();
  }
  refreshAll(); nextQuiz();

  // 前回の表示を復元
  (() => {
    let ui = null;
    try { ui = JSON.parse(sessionStorage.getItem(SKEY) || localStorage.getItem(SKEY) || "null"); } catch (e) {}
    if (!ui) return;
    restoring = true;
    try {
      if (ui.filter) {
        Object.assign(filter, ui.filter);
        $("#search").value = filter.q || "";
        [["#areaChips", "area"], ["#stateChips", "state"], ["#catChips", "cat"]].forEach(([sel, k]) =>
          $$(sel + " .chip").forEach(c => c.classList.toggle("active", (c.dataset[k] || "") === (filter[k] || ""))));
        renderList();
      }
      if (ui.zone && ZONE[ui.zone]) { curArea = ZONE[ui.zone].area; renderArea(); openZone(ui.zone); }
      if (ui.view) showView(ui.view);
      requestAnimationFrame(() => {
        Object.entries(ui.scroll || {}).forEach(([id, y]) => { const el = document.getElementById(id); if (el) el.scrollTop = y; });
        if (ui.animal && BY_ID[ui.animal]) openDetail(ui.animal);
        restoring = false;
      });
    } catch (e) { restoring = false; }
  })();
  $$(".view").forEach(v => v.addEventListener("scroll", saveSoon, { passive: true }));
  $("#search").addEventListener("input", saveSoon);
  $$(".chip-row .chip").forEach(c => c.addEventListener("click", saveSoon));
  window.addEventListener("pagehide", saveUI);
  document.addEventListener("visibilitychange", () => { if (document.hidden) saveUI(); });

  // ---------- オフライン対応 ----------
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").then(() => navigator.serviceWorker.ready).then(() => {
      const imgs = ANIMALS.filter(a => a.img).map(a => a.img);
      let i = 0;
      const next = () => { if (i >= imgs.length) return; fetch(imgs[i++]).catch(() => {}).finally(() => setTimeout(next, 150)); };
      setTimeout(next, 3000);
    }).catch(() => {});
  }
})();
