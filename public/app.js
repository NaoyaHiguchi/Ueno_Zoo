(() => {
  "use strict";
  const ANIMALS = window.ANIMALS;
  const ZONES = window.ZONES;
  const ZONE = Object.fromEntries(ZONES.map(z => [z.id, z]));
  const BY_ID = Object.fromEntries(ANIMALS.map(a => [a.id, a]));
  const STATUS = {
    CR: ["絶滅危惧IA類", "var(--cr)"], EN: ["絶滅危惧IB類", "var(--en)"], VU: ["絶滅危惧II類", "var(--vu)"],
    NT: ["準絶滅危惧", "var(--nt)"], LC: ["低懸念", "var(--lc)"], DD: ["情報不足", "var(--lc)"], DOM: ["家畜・飼育品種", "var(--lc)"]
  };
  const AREA_VAR = { "東園": "var(--east)", "西園": "var(--west)" };
  // エリアごとのテーマカラー（パステルの濃い側。淡い色は CSS の color-mix で作る）
  const PAL = { coral: "#e0685e", peach: "#e5873f", lavender: "#8a72d4", butter: "#c39417", rose: "#d65f8c",
    mint: "#2a9a7a", sage: "#5d9a4f", sky: "#3a86c8", indigo: "#5a66cc" };
  const ZC = {
    nihon: PAL.coral, kiji: PAL.peach, zou: PAL.lavender, prairie: PAL.butter, kuma: PAL.rose, tsuru: PAL.mint, gorilla: PAL.sage, polar: PAL.sky,
    panda: PAL.rose, aiai: PAL.lavender, ryosei: PAL.mint, shoju: PAL.butter, yoru: PAL.indigo, africa: PAL.peach, tori_w: PAL.sky, step: PAL.coral
  };
  const zc = id => ZC[id] || "#888";
  const SEAL_COLORS = [PAL.coral, PAL.peach, PAL.butter, PAL.mint, PAL.sky, PAL.lavender, PAL.rose, PAL.sage, PAL.indigo];
  const AREA_EN = { "東園": "EAST", "西園": "WEST" };
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ICON = {
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4 4 9-9.5"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.8l2.5 5.2 5.7.8-4.1 4 1 5.6L12 16.7l-5.1 2.7 1-5.6-4.1-4 5.7-.8z"/></svg>',
    map: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0113 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/></svg>',
    ext: '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:14px;height:14px"><path d="M14 5h5v5M19 5l-8 8M17 14v5H5V7h5"/></svg>'
  };
  const short = n => n.replace(/（.*?）/g, "");

  // ---------- 保存（端末内） ----------
  const KEY = "uenozoo.v1";
  let store = { seen: {}, fav: {}, memo: {} };
  try { store = Object.assign(store, JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  const isSeen = id => !!store.seen[id];
  function toggleSeen(id) {
    if (store.seen[id]) delete store.seen[id];
    else { store.seen[id] = Date.now(); toast(`${short(BY_ID[id].name)}を見た`); }
    save(); refreshAll(); checkNewBadges();
  }
  function toggleFav(id) { if (store.fav[id]) delete store.fav[id]; else store.fav[id] = 1; save(); refreshAll(); }

  // ---------- トースト ----------
  let toastTimer;
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2200);
  }

  // ---------- 再読み込みしても表示を維持 ----------
  const SKEY = KEY + ".ui";
  let curView = "area";
  let restoring = false;
  function saveUI() {
    if (restoring) return;
    const ui = { view: curView, zone: curZone, animal: current, filter, scroll: {} };
    $$(".view").forEach(v => { ui.scroll[v.id] = v.scrollTop; });
    try { sessionStorage.setItem(SKEY, JSON.stringify(ui)); localStorage.setItem(SKEY, JSON.stringify(ui)); } catch (e) {}
  }
  let saveTimer;
  const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(saveUI, 200); };

  // ---------- タブ ----------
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

  // ---------- マップ（東園／西園 → エリア → 動物） ----------
  let curArea = "東園", curZone = null;
  try { curArea = localStorage.getItem(KEY + ".area") || "東園"; } catch (e) {}
  const zonesOf = area => window.ROUTE.map(id => ZONE[id]).filter(z => z.area === area);
  const animalsOf = zid => ANIMALS.filter(a => a.zone === zid);
  const pad = n => String(n).padStart(2, "0");

  function renderArea() {
    $$("#areaSeg button").forEach(b => b.classList.toggle("active", b.dataset.area === curArea));
    $("#zoneList").innerHTML = zonesOf(curArea).map((z, i) => {
      const list = animalsOf(z.id), n = list.filter(a => isSeen(a.id)).length, done = n === list.length;
      const withImg = list.filter(a => a.img);
      const faces = withImg.slice(0, 5).map(a => `<img src="${a.img}" alt="" loading="lazy" class="${isSeen(a.id) ? "seen" : ""}">`).join("");
      const more = list.length - Math.min(5, withImg.length);
      return `<li class="zone-row" data-zone="${z.id}" style="--c:${zc(z.id)}">
        <div class="zr-num">${pad(i + 1)}</div>
        <div><div class="zr-name">${esc(z.name)}</div><div class="zr-faces">${faces}${more > 0 ? `<span>+${more}</span>` : ""}</div></div>
        <div class="zr-count"><b>${n}</b><small> / ${list.length}</small>${done ? '<span class="done">COMPLETE</span>' : ""}</div>
        <div class="zr-bar"><i style="width:${n / list.length * 100}%"></i></div>
      </li>`;
    }).join("") + `<li class="zone-hint">${curArea === "東園" ? "西園へは、いそっぷ橋を渡って行けます。" : "東園へは、いそっぷ橋を渡って戻れます。"}</li>`;
    renderMap();
    if (curZone) renderZone();
  }

  function renderMap() {
    const M = (window.MAPS || {})[curArea]; if (!M) return;
    const col = AREA_VAR[curArea];
    const zs = zonesOf(curArea);
    const vb = M.viewBox.split(" ").map(Number);
    let svg = `<svg viewBox="${M.viewBox}" class="area-map" role="img" aria-label="${curArea}のマップ">`;
    svg += `<path d="${M.outline}" class="m-park"/>`;
    (M.water || []).forEach(w => {
      svg += `<path d="${w.d}" class="m-water"/>`;
      if (w.label) svg += `<text x="${w.lx}" y="${w.ly}" text-anchor="middle" class="m-wlabel">${esc(w.label)}</text><text x="${w.lx}" y="${w.ly + 16}" text-anchor="middle" class="m-small">カモやカワウの姿も</text>`;
    });
    (M.trees || []).forEach(([x, y]) => { svg += `<circle cx="${x}" cy="${y}" r="5.5" class="m-tree"/>`; });
    (M.paths || []).forEach(d => { svg += `<path d="${d}" class="m-path-edge"/>`; });
    (M.paths || []).forEach(d => { svg += `<path d="${d}" class="m-path"/>`; });
    zs.forEach((z, i) => {
      const Z = M.zones[z.id]; if (!Z) return;
      const [x, y, w, h] = Z.box;
      const list = animalsOf(z.id), n = list.filter(a => isSeen(a.id)).length, done = n === list.length;
      const label = (window.MAP_LABEL || {})[z.id] || z.name;
      const c = done ? "var(--forest)" : zc(z.id);
      svg += `<g class="m-zone ${done ? "done" : ""}" data-zone="${z.id}" tabindex="0" role="button" aria-label="${esc(z.name)}">
        <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" class="m-encl" style="fill:color-mix(in srgb, ${c} 20%, var(--m-encl));stroke:${c}"/>
        <text x="${x + w / 2}" y="${y + h / 2 + 3.5}" text-anchor="middle" class="m-count" style="fill:${c}">${n}/${list.length}</text>
        <rect x="${x + 5}" y="${y + h - 5}" width="${w - 10}" height="2" class="m-bar-bg"/>
        <rect x="${x + 5}" y="${y + h - 5}" width="${(w - 10) * n / list.length}" height="2" style="fill:${c};stroke:none"/>
        <circle cx="${x}" cy="${y}" r="9.5" class="m-badge" style="fill:${c}"/>
        <text x="${x}" y="${y + 3.8}" text-anchor="middle" class="m-num">${done ? "✓" : i + 1}</text>
        <text x="${x + w / 2}" y="${y + h + 12}" text-anchor="middle" class="m-label">${esc(label)}</text>
      </g>`;
    });
    (M.landmarks || []).forEach(l => {
      if (l.icon) { // 五重塔（簡易シルエット）
        const X = l.ix, Y = l.iy + 4;
        svg += `<g class="m-pagoda">${[0, 1, 2, 3, 4].map(k => `<rect x="${X - 7 + k}" y="${Y - k * 4.4}" width="${14 - 2 * k}" height="1.8"/>`).join("")}<rect x="${X - .6}" y="${Y - 26}" width="1.2" height="6"/></g>`;
      }
      svg += `<text x="${l.x}" y="${l.y}" text-anchor="${l.anchor || "middle"}" class="${l.gate ? "m-gate" : "m-small"}">${esc(l.text)}</text>`;
    });
    const cx = vb[2] - 16, cy = 18;
    svg += `<g class="m-compass"><circle cx="${cx}" cy="${cy}" r="11"/><path d="M${cx},${cy - 8} L${cx + 3.5},${cy + 2} L${cx},${cy} L${cx - 3.5},${cy + 2} Z"/><text x="${cx}" y="${cy + 9}" text-anchor="middle">N</text></g>`;
    $("#areaMap").innerHTML = svg + "</svg>";
  }
  $("#areaMap").addEventListener("click", e => { const g = e.target.closest("[data-zone]"); if (g) openZone(g.dataset.zone); });

  function renderZone() {
    const z = ZONE[curZone], list = animalsOf(z.id), n = list.filter(a => isSeen(a.id)).length;
    $("#zoneDetail").style.setProperty("--zc", zc(z.id));
    $("#zoneTitle").innerHTML = `<span class="area-label" style="color:${AREA_VAR[z.area]}">${z.area} ${AREA_EN[z.area]}</span>${esc(z.name)}`;
    $("#zoneProgress").textContent = `見た ${n} / ${list.length}`;
    $("#zoneAnimals").innerHTML = list.map(cardHTML).join("");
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

  // ---------- 図鑑 ----------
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
    const list = ANIMALS.filter(a => {
      const z = ZONE[a.zone];
      if (filter.area && z.area !== filter.area) return false;
      if (filter.cat && a.cat !== filter.cat) return false;
      if (filter.state === "seen" && !isSeen(a.id)) return false;
      if (filter.state === "unseen" && isSeen(a.id)) return false;
      if (filter.state === "fav" && !store.fav[a.id]) return false;
      if (q && !kata((a.name + a.en + z.name).toLowerCase()).includes(q)) return false;
      return true;
    });
    $("#animalList").innerHTML = list.length ? list.map(cardHTML).join("") : `<li class="empty">該当する動物がいません</li>`;
  }
  function cardHTML(a) {
    const z = ZONE[a.zone];
    return `<li class="card ${isSeen(a.id) ? "seen" : ""}" data-id="${a.id}" style="--zc:${zc(a.zone)}">
      <div class="card-photo">
        ${a.img ? `<img src="${a.img}" alt="" loading="lazy">` : `<div class="card-ph">${esc(short(a.name).slice(0, 1))}</div>`}
        <button class="seen-btn" data-act="seen" aria-label="${isSeen(a.id) ? "見たを取り消す" : "見た"}">${ICON.check}</button>
      </div>
      <div class="card-meta">
        <div class="card-name-row">
          <div class="card-name">${esc(a.name)}${a.pause ? '<span class="pause-mini">休止中</span>' : ""}</div>
          <button class="fav-btn ${store.fav[a.id] ? "on" : ""}" data-act="fav" aria-label="見たい">${ICON.star}</button>
        </div>
        <div class="card-sub"><span class="dot"></span>${esc(z.name)}</div>
      </div>
    </li>`;
  }
  const onItemClick = e => {
    const li = e.target.closest(".card"); if (!li) return;
    const act = e.target.closest("[data-act]");
    if (act) { act.dataset.act === "seen" ? toggleSeen(li.dataset.id) : toggleFav(li.dataset.id); return; }
    openDetail(li.dataset.id);
  };
  $("#animalList").addEventListener("click", onItemClick);
  $("#zoneAnimals").addEventListener("click", onItemClick);
  // 下にスクロールしたら絞り込みを隠し、検索欄だけ残す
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
    $(".sheet-body").scrollTop = 0;
  }
  function renderDetail() {
    const a = BY_ID[current]; if (!a) return;
    const z = ZONE[a.zone];
    const st = STATUS[a.status];
    const seenAt = store.seen[a.id] ? new Date(store.seen[a.id]) : null;
    $(".sheet-body").style.setProperty("--zc", zc(a.zone));
    $("#sheetContent").innerHTML = `
      ${a.img ? `<figure class="d-photo"><img src="${a.img}" alt="${esc(a.name)}"><details class="credit"><summary aria-label="写真の情報">i</summary><div>Photo: ${esc(a.credit.artist)} / <a href="${a.credit.page}" target="_blank" rel="noopener">${esc(a.credit.license)}</a>（Wikimedia Commons）</div></details></figure>` : `<div class="d-photo none"></div>`}
      <div class="d-body">
        <div class="d-where" style="--zc:${zc(z.id)}"><span>${z.area}</span>${esc(z.name)}</div>
        <h2 class="d-name">${esc(a.name)}</h2>
        <div class="d-en">${esc(a.en)}${a.sci && /^[A-Z]/.test(a.sci) ? ` ・ <i>${esc(a.sci)}</i>` : ""}</div>
        <div class="d-tags">
          <span>${esc(a.cat)}</span>
          ${st ? `<span class="st"><i style="background:${st[1]}"></i>${st[0]}${a.status !== "DOM" ? `（${a.status}）` : ""}</span>` : ""}
          ${a.pause ? `<span class="st"><i style="background:var(--mute)"></i>展示休止中</span>` : ""}
        </div>
        <div class="d-actions">
          <button class="btn ${isSeen(a.id) ? "done" : "primary"}" id="dSeen" aria-label="${isSeen(a.id) ? "見たを取り消す" : "見た"}">${ICON.check}${isSeen(a.id) ? "記録済み" : "見た"}</button>
          <button class="btn ${store.fav[a.id] ? "on-fav" : ""}" id="dFav">${ICON.star}見たい</button>
          <button class="btn" id="dMap">${ICON.map}場所</button>
        </div>
        ${seenAt ? `<div class="d-seen-at">${seenAt.toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} に見ました</div>` : ""}
        <div class="d-sec"><h3>生態<span>ECOLOGY</span></h3><p>${esc(a.info)}</p></div>
        <div class="d-sec"><h3>豆知識<span>TRIVIA</span></h3><ol class="trivia">${a.trivia.map(t => `<li>${esc(t)}</li>`).join("")}</ol></div>
        <div class="d-sec"><h3>データ<span>DATA</span></h3><dl class="facts">
          ${a.dist ? `<dt>分布</dt><dd>${esc(a.dist)}</dd>` : ""}
          ${a.size ? `<dt>大きさ</dt><dd>${esc(a.size)}</dd>` : ""}
          ${a.food ? `<dt>食べ物</dt><dd>${esc(a.food)}</dd>` : ""}
          ${a.red ? `<dt>レッドリスト</dt><dd>${esc(a.red)}</dd>` : ""}
        </dl>
        <a class="official" href="${a.url}" target="_blank" rel="noopener">公式の生き物図鑑で詳しく見る${ICON.ext}</a></div>
        <div class="d-sec"><h3>メモ<span>NOTE</span></h3>
        <textarea class="d-memo" id="dMemo" placeholder="寝ていた、ごはん中だった、など">${esc(store.memo[a.id] || "")}</textarea></div>
      </div>`;
    $("#dSeen").onclick = () => { toggleSeen(a.id); renderDetail(); };
    $("#dFav").onclick = () => { toggleFav(a.id); renderDetail(); };
    $("#dMap").onclick = () => { closeDetail(); curArea = z.area; showView("area"); renderArea(); openZone(z.id); };
    $("#dMemo").oninput = e => { const v = e.target.value; if (v) store.memo[a.id] = v; else delete store.memo[a.id]; save(); };
  }
  function closeDetail() { $("#sheet").hidden = true; current = null; saveSoon(); }
  $$("#sheet [data-close]").forEach(el => el.addEventListener("click", closeDetail));

  // ---------- 記録・印（バッジ） ----------
  const BADGES = [
    { id: "first", icon: "初", name: "はじめの一歩", desc: "1種", test: s => s.length >= 1 },
    { id: "ten", icon: "十", name: "10種", desc: "10種見る", test: s => s.length >= 10 },
    { id: "thirty", icon: "卅", name: "30種", desc: "30種見る", test: s => s.length >= 30 },
    { id: "fifty", icon: "半", name: "半分", desc: "50種見る", test: s => s.length >= 50 },
    { id: "all", icon: "全", name: "完全制覇", desc: "全種見る", test: s => s.length >= ANIMALS.length },
    { id: "east", icon: "東", name: "東園制覇", desc: "東園を全部", test: () => areaDone("東園") },
    { id: "west", icon: "西", name: "西園制覇", desc: "西園を全部", test: () => areaDone("西園") },
    { id: "big5", icon: "大", name: "大物", desc: "ゾウ・キリン・ゴリラ・トラ・ホッキョクグマ", test: () => ["asian-elephant", "giraffe", "western-lowland-gorilla", "sumatran-tiger", "polar-bear"].every(id => store.seen[id]) },
    { id: "rare", icon: "珍", name: "珍獣", desc: "コビトカバ・アイアイ・ツチブタ・ハリモグラ", test: () => ["pygmy-hippopotamus", "aye-aye", "aardvark", "short-beaked-echidna"].every(id => store.seen[id]) },
    { id: "cr", icon: "守", name: "守りたい命", desc: "CRを5種", test: s => s.filter(id => BY_ID[id].status === "CR").length >= 5 },
    { id: "bird", icon: "鳥", name: "鳥好き", desc: "鳥類を15種", test: s => s.filter(id => BY_ID[id].cat === "鳥類").length >= 15 },
    { id: "reptile", icon: "鱗", name: "は虫類好き", desc: "爬虫類・両生類を8種", test: s => s.filter(id => ["爬虫類", "両生類"].includes(BY_ID[id].cat)).length >= 8 },
    { id: "night", icon: "夜", name: "夜の住人", desc: "アイアイ・スンダスローロリス・ショウガラゴ", test: () => ["aye-aye", "greater-slow-loris", "lesser-bushbaby"].every(id => store.seen[id]) },
    { id: "japan", icon: "和", name: "日本の生き物", desc: "「日本の動物」を全部", test: () => ANIMALS.filter(a => a.zone === "nihon").every(a => store.seen[a.id]) },
    { id: "hoshi", icon: "未", name: "未来へつなぐ", desc: "CR・ENを15種", test: s => s.filter(id => ["CR", "EN"].includes(BY_ID[id].status)).length >= 15 }
  ];
  function areaDone(area) { return ANIMALS.filter(a => ZONE[a.zone].area === area).every(a => store.seen[a.id]); }
  const seenIds = () => Object.keys(store.seen).filter(id => BY_ID[id]);
  let gotBadges = new Set(BADGES.filter(b => b.test(seenIds())).map(b => b.id));
  function checkNewBadges() {
    const s = seenIds();
    BADGES.forEach(b => { if (!gotBadges.has(b.id) && b.test(s)) { gotBadges.add(b.id); setTimeout(() => toast(`「${b.icon}」の印を手に入れた`), 900); } });
    BADGES.forEach(b => { if (!b.test(s)) gotBadges.delete(b.id); });
  }

  function renderRecord() {
    const s = seenIds(), total = ANIMALS.length;
    $("#seenCount").textContent = s.length; $("#totalCount").textContent = `/ ${total} 種`;
    $("#totalFill").style.width = `${s.length / total * 100}%`;
    $("#areaBars").innerHTML = ["東園", "西園"].map(area => {
      const all = ANIMALS.filter(a => ZONE[a.zone].area === area), n = all.filter(a => store.seen[a.id]).length;
      return `<div><div class="ab-label"><span>${area}</span><span><b>${n}</b> / ${all.length}</span></div><div class="ab-track"><i style="width:${n / all.length * 100}%;background:${AREA_VAR[area]}"></i></div></div>`;
    }).join("");
    $("#badges").innerHTML = BADGES.map((b, i) => `<div class="seal ${b.test(s) ? "got" : ""}" style="--sc:${SEAL_COLORS[i % SEAL_COLORS.length]}"><div class="seal-mark">${b.icon}</div><b>${b.name}</b><small>${b.desc}</small></div>`).join("");
    const tl = s.map(id => [id, store.seen[id]]).sort((a, b) => b[1] - a[1]);
    $("#timeline").innerHTML = tl.length ? tl.map(([id, t]) => {
      const a = BY_ID[id], d = new Date(t);
      return `<li data-id="${id}"><time>${d.toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" })}</time>${a.img ? `<img src="${a.img}" alt="" loading="lazy">` : `<span class="tl-ph"></span>`}<div><div class="tl-name">${esc(a.name)}</div>${store.memo[id] ? `<div class="memo">${esc(store.memo[id])}</div>` : ""}</div></li>`;
    }).join("") : `<li class="empty">まだ記録がありません。<br>写真の右下のチェックを押すと記録されます。</li>`;
  }
  $("#timeline").addEventListener("click", e => { const li = e.target.closest("li[data-id]"); if (li) openDetail(li.dataset.id); });
  $("#btnReset").addEventListener("click", () => {
    if (!confirm("見た・見たい・メモの記録をすべて消しますか？")) return;
    store = { seen: {}, fav: {}, memo: {} }; save(); gotBadges = new Set(); refreshAll(); toast("記録をリセットしました");
  });
  $("#btnShare").addEventListener("click", async () => {
    const s = seenIds();
    const seals = BADGES.filter(b => b.test(s)).map(b => b.icon).join("");
    const text = `上野動物園で ${s.length} / ${ANIMALS.length} 種の動物を見ました。${seals ? `\nあつめた印：${seals}` : ""}`;
    try {
      if (navigator.share) await navigator.share({ title: "上野どうぶつ図鑑", text, url: location.href });
      else { await navigator.clipboard.writeText(text + "\n" + location.href); toast("コピーしました"); }
    } catch (e) {}
  });

  // ---------- 豆知識 ----------
  const ALL_TRIVIA = ANIMALS.flatMap(a => a.trivia.map(t => ({ a, t })));
  $("#btnGacha").addEventListener("click", () => {
    const { a, t } = ALL_TRIVIA[Math.floor(Math.random() * ALL_TRIVIA.length)];
    const z = ZONE[a.zone];
    const card = $("#gachaCard");
    card.style.setProperty("--zc", zc(a.zone));
    card.innerHTML = `${a.img ? `<img src="${a.img}" alt="">` : ""}<div class="gacha-body"><div class="gacha-who">${esc(a.name)}</div><div class="gacha-where">${z.area}・${esc(z.name)}</div><p class="gacha-text">${esc(t)}</p></div>`;
    card.classList.remove("pop"); void card.offsetWidth; card.classList.add("pop");
    card.onclick = () => openDetail(a.id);
    $("#btnGacha").textContent = "もうひとつひく";
  });

  // ---------- クイズ ----------
  const shuffle = arr => { const r = arr.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  let score = 0, played = 0;
  function nextQuiz() {
    const pool = ANIMALS.filter(a => a.status !== "DOM");
    const ans = pool[Math.floor(Math.random() * pool.length)];
    const t = ans.trivia[Math.floor(Math.random() * ans.trivia.length)];
    const hint = t.split(short(ans.name)).join("〇〇");
    const others = shuffle(pool.filter(a => a.id !== ans.id && a.cat === ans.cat)).slice(0, 3);
    const opts = shuffle([ans, ...others]);
    $("#quiz").innerHTML = `<div class="q"><b>Q.</b>${esc(hint)}</div>` +
      opts.map(o => `<button class="opt" data-id="${o.id}">${esc(o.name)}</button>`).join("") +
      `<div class="result" id="quizResult"><span class="score-line">正解 ${score} / ${played} 問</span></div>`;
    $$("#quiz .opt").forEach(b => b.addEventListener("click", () => {
      if ($("#quiz").dataset.done === "1") return;
      $("#quiz").dataset.done = "1"; played++;
      const ok = b.dataset.id === ans.id; if (ok) score++;
      $$("#quiz .opt").forEach(x => { if (x.dataset.id === ans.id) x.classList.add("correct"); else if (x === b) x.classList.add("wrong"); });
      $("#quizResult").innerHTML = `${ok ? "正解。" : "残念。"}答えは<b>${esc(ans.name)}</b>（${ZONE[ans.zone].area}・${esc(ZONE[ans.zone].name)}）でした。<span class="score-line">正解 ${score} / ${played} 問</span>`;
    }));
    $("#quiz").dataset.done = "0";
  }
  $("#btnQuiz").addEventListener("click", nextQuiz);

  // ---------- ふたりで対決クイズ ----------
  // 2人が交互に答える。問題は豆知識から作り、1試合の中では同じ動物を出さない。
  const DKEY = KEY + ".duel";
  let duelPrefs = { a: "", b: "", n: 10 };
  try { duelPrefs = Object.assign(duelPrefs, JSON.parse(localStorage.getItem(DKEY) || "{}")); } catch (e) {}
  let duel = null; // { names:[a,b], score:[0,0], q:現在の問題番号(0始まり), total, used:Set, cur:{ans,hint,opts}, answered }

  function makeQuestion(used) {
    const pool = ANIMALS.filter(a => a.status !== "DOM" && !used.has(a.id));
    const ans = pool[Math.floor(Math.random() * pool.length)];
    const t = ans.trivia[Math.floor(Math.random() * ans.trivia.length)];
    const hint = t.split(short(ans.name)).join("〇〇");
    const same = ANIMALS.filter(a => a.status !== "DOM" && a.id !== ans.id && a.cat === ans.cat);
    const others = shuffle(same.length >= 3 ? same : ANIMALS.filter(a => a.id !== ans.id)).slice(0, 3);
    return { ans, hint, opts: shuffle([ans, ...others]) };
  }

  function renderDuelSetup() {
    $("#duel").innerHTML = `
      <div class="duel-setup">
        <p class="duel-lead">ふたりで交互に答えて、正解の多いほうが勝ち。<br>負けたほうがジュースをおごる…なんてルールもおすすめ。</p>
        <div class="duel-names">
          <label class="pa"><span>ひとりめ</span><input id="duelA" maxlength="10" placeholder="なまえ" value="${esc(duelPrefs.a)}"></label>
          <span class="duel-vs">VS</span>
          <label class="pb"><span>ふたりめ</span><input id="duelB" maxlength="10" placeholder="なまえ" value="${esc(duelPrefs.b)}"></label>
        </div>
        <div class="duel-len" role="radiogroup" aria-label="問題数">
          ${[6, 10, 16].map(n => `<button class="chip ${duelPrefs.n === n ? "active" : ""}" data-n="${n}" role="radio" aria-checked="${duelPrefs.n === n}">${n}問</button>`).join("")}
          <span class="duel-len-note">ひとり${duelPrefs.n / 2}問ずつ</span>
        </div>
        <button class="btn primary wide" id="duelStart">対決スタート</button>
      </div>`;
    $$("#duel .duel-len .chip").forEach(c => c.addEventListener("click", () => {
      duelPrefs.n = +c.dataset.n;
      $$("#duel .duel-len .chip").forEach(x => { x.classList.toggle("active", x === c); x.setAttribute("aria-checked", x === c); });
      $("#duel .duel-len-note").textContent = `ひとり${duelPrefs.n / 2}問ずつ`;
    }));
    $("#duelStart").addEventListener("click", () => {
      duelPrefs.a = $("#duelA").value.trim(); duelPrefs.b = $("#duelB").value.trim();
      try { localStorage.setItem(DKEY, JSON.stringify(duelPrefs)); } catch (e) {}
      duel = { names: [duelPrefs.a || "ひとりめ", duelPrefs.b || "ふたりめ"], score: [0, 0], q: 0, total: duelPrefs.n, used: new Set(), cur: null, answered: false };
      nextDuelQuestion();
    });
  }

  function duelBoard() {
    const turn = duel.q % 2;
    return `<div class="duel-board">
      <div class="db-p pa ${turn === 0 && !duel.done ? "turn" : ""}"><span class="db-name">${esc(duel.names[0])}</span><b>${duel.score[0]}</b></div>
      <div class="db-mid"><span>${duel.done ? "FINAL" : `${duel.q + 1} / ${duel.total}`}</span></div>
      <div class="db-p pb ${turn === 1 && !duel.done ? "turn" : ""}"><b>${duel.score[1]}</b><span class="db-name">${esc(duel.names[1])}</span></div>
    </div>`;
  }

  function nextDuelQuestion() {
    duel.cur = makeQuestion(duel.used); duel.used.add(duel.cur.ans.id); duel.answered = false;
    const turn = duel.q % 2, who = duel.names[turn];
    $("#duel").innerHTML = duelBoard() + `
      <div class="duel-q ${turn ? "pb" : "pa"}">
        <div class="duel-turn"><b>${esc(who)}</b> の番</div>
        <div class="q"><b>Q.</b>${esc(duel.cur.hint)}</div>
        ${duel.cur.opts.map(o => `<button class="opt" data-id="${o.id}">${esc(o.name)}</button>`).join("")}
        <div class="duel-result" id="duelResult"></div>
      </div>
      <button class="btn ghost wide duel-quit" id="duelQuit">対決をやめる</button>`;
    $$("#duel .opt").forEach(b => b.addEventListener("click", () => answerDuel(b)));
    $("#duelQuit").addEventListener("click", () => { if (confirm("対決を途中でやめますか？")) { duel = null; renderDuelSetup(); } });
  }

  function answerDuel(btn) {
    if (duel.answered) return;
    duel.answered = true;
    const turn = duel.q % 2, ans = duel.cur.ans, ok = btn.dataset.id === ans.id;
    if (ok) duel.score[turn]++;
    $$("#duel .opt").forEach(x => { if (x.dataset.id === ans.id) x.classList.add("correct"); else if (x === btn) x.classList.add("wrong"); x.disabled = true; });
    const last = duel.q + 1 >= duel.total;
    $("#duelResult").innerHTML = `
      <p class="dr-msg ${ok ? "ok" : "ng"}">${ok ? "正解！" : "残念…"}</p>
      <p class="dr-ans">答えは <a href="#" data-id="${ans.id}">${esc(ans.name)}</a>（${ZONE[ans.zone].area}・${esc(ZONE[ans.zone].name)}）</p>
      <button class="btn primary wide" id="duelNext">${last ? "結果を見る" : `次は ${esc(duel.names[1 - turn])} の番`}</button>`;
    $("#duelResult a").addEventListener("click", e => { e.preventDefault(); openDetail(ans.id); });
    // スコアの表示だけ更新
    const board = $("#duel .duel-board"); if (board) board.outerHTML = duelBoard();
    $("#duelNext").addEventListener("click", () => {
      duel.q++;
      if (duel.q >= duel.total) showDuelResult(); else nextDuelQuestion();
      $("#duel").scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  function showDuelResult() {
    duel.done = true;
    const [a, b] = duel.score;
    const winner = a === b ? -1 : (a > b ? 0 : 1);
    const title = winner < 0 ? "引き分け！" : `${esc(duel.names[winner])} の勝ち！`;
    const sub = winner < 0 ? "息ぴったりのふたりですね。" : `${a} 対 ${b} で ${esc(duel.names[winner])} の勝利。`;
    $("#duel").innerHTML = duelBoard() + `
      <div class="duel-final ${winner === 1 ? "pb" : winner === 0 ? "pa" : ""}">
        <div class="df-crown" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 8l4 4 4.5-6.5L16.5 12l4-4-1.8 10.5H5.3z"/><path d="M5.5 21h13"/></svg></div>
        <p class="df-title">${title}</p>
        <p class="df-sub">${sub}</p>
        <div class="df-actions">
          <button class="btn primary" id="duelAgain">もう一回</button>
          <button class="btn" id="duelReset">名前を変える</button>
        </div>
      </div>`;
    $("#duelAgain").addEventListener("click", () => {
      duel = { names: duel.names, score: [0, 0], q: 0, total: duel.total, used: new Set(), cur: null, answered: false };
      nextDuelQuestion();
    });
    $("#duelReset").addEventListener("click", () => { duel = null; renderDuelSetup(); });
  }
  renderDuelSetup();

  // ---------- 全体更新 ----------
  function refreshAll() {
    const s = seenIds();
    $("#progressMini").textContent = s.length;
    $("#progressTotal").textContent = `/${ANIMALS.length}`;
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
