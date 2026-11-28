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
  function showView(name) {
    $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + name));
    $$(".tab").forEach(t => t.classList.toggle("active", t.dataset.view === name));
    if (name === "map") setTimeout(() => map.invalidateSize(), 50);
    if (name === "record") renderRecord();
  }
  $$(".tab").forEach(t => t.addEventListener("click", () => showView(t.dataset.view)));

  // ---------- 地図 ----------
  const map = L.map("map", { zoomControl: false, attributionControl: true }).setView([35.7170, 139.7710], 17);
  L.control.zoom({ position: "topleft" }).addTo(map);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  const zoneMarkers = {};
  function zoneIcon(z) {
    const list = ANIMALS.filter(a => a.zone === z.id);
    const seen = list.filter(a => isSeen(a.id)).length;
    const done = list.length && seen === list.length;
    const emoji = z.isWaypoint ? "🌉" : (list[0] ? list[0].emoji : "📍");
    const count = z.isWaypoint ? "" : `<small>${seen}/${list.length}</small>`;
    return L.divIcon({
      className: "", iconSize: [0, 0],
      html: `<div class="zone-pin ${done ? "done" : ""}" style="--c:${AREA_COLOR[z.area]};transform:translate(-50%,-70%)">
               <div class="bubble">${done ? "✅" : emoji}${count}</div><div class="label">${esc(z.name.replace(/（.*）/, ""))}</div></div>`
    });
  }
  function zonePopup(z) {
    const list = ANIMALS.filter(a => a.zone === z.id);
    if (!list.length) return `<div class="popup-title">${esc(z.name)}</div><div>東園と西園をつなぐ橋です。</div>`;
    return `<div class="popup-title">${esc(z.area)}｜${esc(z.name)}</div><ul class="popup-list">` +
      list.map(a => `<li data-id="${a.id}" class="${isSeen(a.id) ? "seen" : ""}">${isSeen(a.id) ? "✅" : a.emoji} ${esc(a.name)}</li>`).join("") + "</ul>";
  }
  map.fitBounds(ZONES.map(z => [z.lat, z.lng]), { padding: [24, 24] });
  ZONES.forEach(z => {
    const m = L.marker([z.lat, z.lng], { icon: zoneIcon(z) }).addTo(map);
    m.bindPopup(() => zonePopup(z), { maxWidth: 260 });
    zoneMarkers[z.id] = m;
  });
  map.on("popupopen", e => {
    e.popup.getElement().querySelectorAll("li[data-id]").forEach(li => li.addEventListener("click", () => openDetail(li.dataset.id)));
  });
  const refreshMap = () => ZONES.forEach(z => zoneMarkers[z.id].setIcon(zoneIcon(z)));

  // おすすめ順路
  let routeLine = null;
  $("#btnRoute").addEventListener("click", e => {
    if (routeLine) { map.removeLayer(routeLine); routeLine = null; e.currentTarget.classList.remove("on"); return; }
    const pts = window.ROUTE.map(id => [ZONE[id].lat, ZONE[id].lng]);
    routeLine = L.polyline(pts, { color: "#2f7d4f", weight: 5, opacity: .75, dashArray: "8 8" }).addTo(map);
    map.fitBounds(routeLine.getBounds(), { padding: [30, 30] });
    e.currentTarget.classList.add("on");
    toast("🧭 表門 → 東園 → いそっぷ橋 → 西園 の順路です");
  });

  // ---------- 現在地 ----------
  let me = null, meMarker = null, meCircle = null, watchId = null, firstFix = true;
  function startLocate() {
    if (!("geolocation" in navigator)) { toast("この端末では位置情報が使えません"); return; }
    if (watchId !== null) { // もう一度押したら現在地へ移動
      if (me) map.setView([me.lat, me.lng], 18);
      return;
    }
    status("📍 現在地を取得中…");
    watchId = navigator.geolocation.watchPosition(p => {
      me = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy };
      if (!meMarker) {
        meMarker = L.marker([me.lat, me.lng], { icon: L.divIcon({ className: "", html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), zIndexOffset: 1000 }).addTo(map);
        meCircle = L.circle([me.lat, me.lng], { radius: me.acc, color: "#1a73e8", weight: 1, fillOpacity: .08 }).addTo(map);
      } else { meMarker.setLatLng([me.lat, me.lng]); meCircle.setLatLng([me.lat, me.lng]).setRadius(me.acc); }
      $("#btnLocate").classList.add("on");
      if (firstFix) { firstFix = false; map.setView([me.lat, me.lng], 18); }
      const near = nearestZone();
      status(near ? `📍 現在地に一番近いのは「${near.z.name}」（約${Math.round(near.d)}m）` : "📍 現在地を表示中");
      if ($("#sortNear").checked) renderList();
    }, err => {
      watchId = null;
      status(err.code === 1 ? "位置情報の利用が許可されていません。ブラウザの設定から許可してください。" : "現在地を取得できませんでした。", 5000);
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 });
  }
  let statusTimer;
  function status(msg, hideAfter) {
    const el = $("#locStatus"); el.textContent = msg; el.hidden = false;
    clearTimeout(statusTimer); if (hideAfter) statusTimer = setTimeout(() => (el.hidden = true), hideAfter);
  }
  function dist(a, b) {
    const R = 6371000, r = Math.PI / 180;
    const dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function nearestZone() {
    if (!me) return null;
    let best = null;
    ZONES.filter(z => !z.isWaypoint).forEach(z => { const d = dist(me, z); if (!best || d < best.d) best = { z, d }; });
    return best;
  }
  $("#btnLocate").addEventListener("click", startLocate);

  // 近くの動物
  $("#btnNearby").addEventListener("click", () => {
    if (!me) { startLocate(); toast("現在地を取得したらもう一度押してください"); return; }
    const near = nearestZone();
    zoneMarkers[near.z.id].openPopup();
    map.setView([near.z.lat, near.z.lng], 18);
  });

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
  $("#sortNear").addEventListener("change", e => { if (e.target.checked && !me) startLocate(); renderList(); });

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
    if ($("#sortNear").checked && me) list.sort((a, b) => dist(me, ZONE[a.zone]) - dist(me, ZONE[b.zone]));
    $("#animalList").innerHTML = list.length ? list.map(a => {
      const z = ZONE[a.zone];
      const d = ($("#sortNear").checked && me) ? ` ・約${Math.round(dist(me, z))}m` : "";
      return `<li class="animal-item ${isSeen(a.id) ? "seen" : ""}" data-id="${a.id}">
        <div class="emoji">${a.emoji}</div>
        <div class="meta"><div class="name">${esc(a.name)}</div>
          <div class="zone"><span class="area-tag ${z.area}">${z.area}</span>${esc(z.name)}${d}</div></div>
        <button class="icon-btn star ${store.fav[a.id] ? "on" : ""}" data-act="fav" aria-label="見たい">${store.fav[a.id] ? "★" : "☆"}</button>
        <button class="check ${isSeen(a.id) ? "on" : ""}" data-act="seen" aria-label="見た">✓</button>
      </li>`;
    }).join("") : `<li class="empty">該当する動物がいません</li>`;
  }
  $("#animalList").addEventListener("click", e => {
    const li = e.target.closest(".animal-item"); if (!li) return;
    const act = e.target.closest("[data-act]");
    if (act) { act.dataset.act === "seen" ? toggleSeen(li.dataset.id) : toggleFav(li.dataset.id); return; }
    openDetail(li.dataset.id);
  });
  const disc = document.createElement("p");
  disc.className = "disclaimer-inline";
  disc.innerHTML = $(".disclaimer").innerHTML;
  $("#view-list").appendChild(disc);

  // ---------- 詳細シート ----------
  let current = null;
  function openDetail(id) {
    current = id; renderDetail();
    $("#sheet").hidden = false;
  }
  function renderDetail() {
    const a = BY_ID[current]; if (!a) return;
    const z = ZONE[a.zone];
    const seenAt = store.seen[a.id] ? new Date(store.seen[a.id]) : null;
    $("#sheetContent").innerHTML = `
      <div class="d-head"><div class="d-emoji">${a.emoji}</div>
        <div><h2 class="d-name">${esc(a.name)}</h2><div class="d-en">${esc(a.en)}</div></div></div>
      <div class="d-tags">
        <span class="tag"><span class="area-tag ${z.area}">${z.area}</span>${esc(z.name)}</span>
        <span class="tag">${esc(a.cat)}</span>
        <span class="tag ${a.status}">${STATUS_LABEL[a.status] || a.status}</span>
      </div>
      <div class="d-sec"><h3>🌿 生態</h3><p>${esc(a.info)}</p></div>
      <div class="d-sec"><h3>💡 豆知識</h3><ul>${a.trivia.map(t => `<li>${esc(t)}</li>`).join("")}</ul></div>
      <div class="d-actions">
        <button class="btn ${isSeen(a.id) ? "" : "primary"}" id="dSeen">${isSeen(a.id) ? "✓ 見た！（取り消す）" : "👀 見た！"}</button>
        <button class="btn" id="dFav">${store.fav[a.id] ? "★ 見たい" : "☆ 見たい"}</button>
        <button class="btn" id="dMap">🗺️</button>
      </div>
      ${seenAt ? `<div class="d-seen-at">${seenAt.toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" })} に見ました</div>` : ""}
      <textarea class="d-memo" id="dMemo" placeholder="メモ（例：寝てた、ごはん中だった…）">${esc(store.memo[a.id] || "")}</textarea>`;
    $("#dSeen").onclick = () => { toggleSeen(a.id); renderDetail(); };
    $("#dFav").onclick = () => { toggleFav(a.id); renderDetail(); };
    $("#dMap").onclick = () => { closeDetail(); showView("map"); map.setView([z.lat, z.lng], 18); setTimeout(() => zoneMarkers[z.id].openPopup(), 300); };
    $("#dMemo").oninput = e => { const v = e.target.value; if (v) store.memo[a.id] = v; else delete store.memo[a.id]; save(); };
  }
  function closeDetail() { $("#sheet").hidden = true; current = null; }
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
    { id: "big5", icon: "🐘", name: "大物ハンター", desc: "ゾウ・キリン・ゴリラ・トラ・ホッキョクグマ", test: s => ["asianzou", "kirin", "gorilla", "sumatoratora", "hokkyokuguma"].every(id => store.seen[id]) },
    { id: "rare", icon: "🦄", name: "珍獣ハンター", desc: "オカピ・コビトカバ・アイアイ", test: s => ["okapi", "kobitokaba", "aiai"].every(id => store.seen[id]) },
    { id: "cr", icon: "🛡️", name: "守りたい命", desc: "CR(絶滅寸前)を5種", test: s => s.filter(id => BY_ID[id].status === "CR").length >= 5 },
    { id: "bird", icon: "🪶", name: "バードウォッチャー", desc: "鳥類を15種", test: s => s.filter(id => BY_ID[id].cat === "鳥類").length >= 15 },
    { id: "reptile", icon: "🐊", name: "は虫類好き", desc: "爬虫類・両生類を8種", test: s => s.filter(id => ["爬虫類", "両生類"].includes(BY_ID[id].cat)).length >= 8 },
    { id: "night", icon: "🌙", name: "夜の住人", desc: "アイアイ・スローロリス・ショウガラゴ", test: s => ["aiai", "slowloris", "galago"].every(id => store.seen[id]) },
    { id: "wild", icon: "🔭", name: "野鳥も見た", desc: "不忍池の鳥を2種", test: s => s.filter(id => BY_ID[id].zone === "shinobazu").length >= 2 }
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
      if (navigator.share) await navigator.share({ title: "上野どうぶつ図鑑マップ", text, url: location.href });
      else { await navigator.clipboard.writeText(text + "\n" + location.href); toast("コピーしました"); }
    } catch (e) {}
  });

  // ---------- 豆知識ガチャ ----------
  const ALL_TRIVIA = ANIMALS.flatMap(a => a.trivia.map(t => ({ a, t })));
  $("#btnGacha").addEventListener("click", () => {
    const { a, t } = ALL_TRIVIA[Math.floor(Math.random() * ALL_TRIVIA.length)];
    const z = ZONE[a.zone];
    const card = $("#gachaCard");
    card.innerHTML = `<span class="gacha-emoji">${a.emoji}</span><p class="who">${esc(a.name)}</p><p>${esc(t)}</p><p style="font-size:12px;color:var(--sub)">📍 ${z.area}・${esc(z.name)}</p>`;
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
    renderList(); refreshMap();
    if ($("#view-record").classList.contains("active")) renderRecord();
  }
  refreshAll(); nextQuiz();

  // ---------- オフライン対応 ----------
  if ("serviceWorker" in navigator && location.protocol === "https:") {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
