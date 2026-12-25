// 사이트 공통: 단지 데이터, 검색 자동완성, 관심 단지/최근 본 단지, 공유, 알림.
// 저장은 이 브라우저(localStorage)에만 남고, 막혀 있어도 사이트는 그대로 동작합니다.
(function () {
  const ROOT = window.DJ_ROOT || "";
  const DJ = (window.DJ = {});
  DJ.records = window.DJRecords;

  // ---------- 저장소 ----------
  function load(key, fallback) {
    try { return DJ.records.get(key, fallback); }
    catch (e) { return fallback; }
  }
  // 고친 시각도 함께 적어 둡니다 (djdex-t). 카카오로 로그인하면 sync.js 가 이걸 보고 기기끼리 새 것을 남깁니다.
  // 기기마다 따로인 것(지도 위치·카드 순서·새 소식 수)은 적지 않습니다.
  DJ.LOCAL_ONLY = ["kmap", "seed", "watchN"];
  function save(key, value) {
    if (DJ.sync && DJ.sync.linking) return false; // 계정 전환 전 화면의 오래된 객체를 새 보관함에 쓰지 않음
    try {
      if (!DJ.records.put(key, value)) throw new Error("기록을 저장할 수 없습니다");
      if (!DJ.LOCAL_ONLY.includes(key)) {
        const t = DJ.records.times();
        t[key] = Date.now();
        DJ.records.setTimes(t);
        if (DJ.onSave) DJ.onSave(key);
      }
      return true;
    } catch (e) { if (DJ.toast) DJ.toast("기록을 저장하지 못했어요", "브라우저 저장 공간을 확인하고 다시 시도해 주세요."); return false; }
  }
  DJ.load = load; DJ.save = save;

  // ---------- 내 설정 (관심 화면 '내 설정', prefs.js). 로그인하면 기기끼리 같이 맞춰짐 ----------
  // region: 사이트를 열면 먼저 볼 지역, unit: 면적 단위, dp: 관심 단지 84㎡ 시세가 이만큼(만원) 바뀌면 새 소식 (0 = 받지 않음),
  // checks: 내가 더한 현장 체크 항목 (현장 모드·임장 코스 체크리스트에 함께)
  DJ.prefs = () => Object.assign({ region: "", unit: "", dp: 500, checks: [] }, load("prefs", {}));
  DJ.setPref = function (k, v) {
    const p = load("prefs", {});
    p[k] = v;
    save("prefs", p);
    document.dispatchEvent(new CustomEvent("dj:prefs", { detail: k }));
  };

  // ---------- 데이터 ----------
  let dataPromise = null;
  DJ.data = function () {
    if (!dataPromise) {
      dataPromise = fetch(ROOT + "complexes.json").then(r => r.json()).then(d => {
        d.bySlug = {};
        d.complexes.forEach(c => { d.bySlug[c.s] = c; });
        return d;
      });
    }
    return dataPromise;
  };
  DJ.href = c => ROOT + "apt/" + c.s + ".html";
  // '서구 둔산동'. 구가 없는 지역(세종)은 구 자리에 동이 들어 있어 한 번만.
  DJ.place = c => (c.gu === c.d ? c.d : c.gu + " " + c.d);
  // 받침에 맞춘 조사: DJ.josa("래미안", "이/가") → "래미안이", DJ.josa("자이(아)", "을/를") → "자이(아)를"
  // 괄호 속 말이나 끝 기호는 건너뛰고 마지막 글자로 봅니다. 숫자·영문은 읽는 소리 기준.
  DJ.josa = function (word, pair) {
    const [withB, without] = pair.split("/");
    const w = String(word).replace(/\([^)]*\)\s*$/, "").replace(/[^0-9A-Za-z가-힣]+$/, "");
    const ch = w.slice(-1);
    let batchim = false, rieul = false;
    if (/[가-힣]/.test(ch)) {
      const k = (ch.charCodeAt(0) - 0xac00) % 28;
      batchim = k !== 0; rieul = k === 8;
    } else if (/[0-9]/.test(ch)) {
      batchim = "013678".includes(ch); rieul = "178".includes(ch); // 영 일 삼 육 칠 팔 / 일 칠 팔(ㄹ)
    } else if (/[A-Za-z]/.test(ch)) {
      batchim = /[lmnr]/i.test(ch); rieul = /[lr]/i.test(ch);
    }
    if (withB === "으로") return word + (batchim && !rieul ? "으로" : "로");
    return word + (batchim ? withB : without);
  };

  // ---------- DOM 도우미 (문자열은 textContent 로만 넣습니다) ----------
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  DJ.el = el;

  // ---------- 알림 ----------
  // action: {label, href} 를 주면 알림 안에 '다음 행동' 링크가 붙고 좀 더 오래(7초) 보입니다. 자동으로 이동하지는 않아요.
  DJ.toast = function (title, body, ms, action) {   // ms: 오래 보여 줄 때 (실패 이유처럼 읽어야 하는 알림)
    const zone = document.getElementById("toast-zone");
    if (!zone) return;
    if (Array.from(zone.querySelectorAll(".toast:not(.out) > strong")).some(s => s.textContent === title)) return;   // 같은 알림이 떠 있으면 다시 쌓지 않음
    const t = el("div", "toast");
    t.append(el("strong", "", title));
    if (body) t.append(el("span", "", body));
    if (action && action.href && action.label) {
      const a = el("a", "toast-act", action.label);
      a.href = action.href;
      t.classList.add("has-act");
      t.append(a);
      if (action.undo) {   // UX v2: 링크 단추 옆에 '취소'도 함께 (담은 직후 되돌리기)
        const u = el("button", "toast-act toast-undo", "취소"); u.type = "button";
        u.addEventListener("click", () => { u.disabled = true; t.classList.add("out"); setTimeout(() => t.remove(), 300); try { action.undo(); } catch (e) { /* 되돌리기 실패는 호출한 쪽이 처리 */ } });
        t.append(u);
      }
      ms = ms || 7000;
    }
    else if (action && action.onClick && action.label) {   // UX v2: 눌러서 되돌리는 단추 (ux-motion.js DJ.toastUndo)
      const b = el("button", "toast-act", action.label); b.type = "button";
      b.addEventListener("click", () => { b.disabled = true; t.classList.add("out"); setTimeout(() => t.remove(), 300); try { action.onClick(); } catch (e) { /* 되돌리기 실패는 호출한 쪽이 처리 */ } });
      t.classList.add("has-act"); t.append(b);
      ms = ms || 3500;
    }
    zone.append(t);
    setTimeout(() => t.classList.add("out"), ms || 3200);
    setTimeout(() => t.remove(), (ms || 3200) + 600);
  };

  DJ.unlock = function () {}; // 예전 페이지 호환용 (업적 기능은 없앴습니다)

  // 비회원도 기기에 기록합니다. 인증이 다른 탭에서 바뀌었거나 계정 연결 중일 때만 편집을 막습니다.
  DJ.locked = () => !DJ.records.current() || !!(DJ.sync && DJ.sync.linking);
  DJ.askLogin = function (what) {
    if (!DJ.locked()) return false;
    DJ.toast("지금은 기록을 저장할 수 없어요", DJ.sync && DJ.sync.linking ? "계정 기록을 연결한 뒤 다시 눌러 주세요." : "화면을 새로 열거나 브라우저의 저장소 설정을 확인해 주세요.");
    return true;
  };

  // ---------- 찜 / 최근 본 ----------
  DJ.favs = () => DJ.locked() ? [] : load("favs", []);
  DJ.isFav = s => DJ.favs().includes(s);
  // 눌렀을 때 한 번 톡 튀는 반응(transform 만). 움직임 줄이기면 아무것도 안 함. 호출하는 쪽이 '성공했을 때만' 부름
  DJ.popOnce = function (el) { if (DJ.calm || !el) return; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop"); };
  DJ.toggleFav = function (s) {
    if (DJ.askLogin("관심 단지")) return DJ.isFav(s);
    let f = DJ.favs();
    const on = !f.includes(s);
    if (on && f.length >= 100) { DJ.toast("관심 단지가 100곳 이상이에요", "기존 기록은 유지됩니다. 후보를 정리한 뒤 새 단지를 담아 주세요."); return false; }
    f = on ? [s, ...f] : f.filter(x => x !== s);
    if (!save("favs", f)) return DJ.isFav(s);
    DJ.paintFavCount();
    DJ.tap();
    return on;
  };
  // 메뉴의 '관심 단지' 옆 숫자. 새 소식이 있는 관심 단지가 있으면 그 수를 빨간 숫자로
  DJ.paintFavCount = function () {
    const n = DJ.favs().length, news = n ? load("watchN", 0) : 0;
    // 아래 탭(MY)의 숫자는 '새 소식'만(빨강). 담아 둔 관심 단지 수는 무슨 숫자인지 알 수 없어서 탭에서는 뺌 (위쪽 메뉴·MY 화면에는 글자와 함께 있음)
    document.querySelectorAll("[data-fav-count]").forEach(b => {
      const tab = !!b.closest(".tabbar"), k = tab ? news : (news || n);
      b.hidden = !k;
      const num = k > 99 ? "99+" : String(k), sr = document.createElement("span");
      sr.className = "sr-only"; sr.textContent = news ? ` 관심 단지 새 소식 ${news}곳` : ` 담아 둔 관심 단지 ${n}곳`;
      b.replaceChildren(document.createTextNode(num), sr);
      b.classList.toggle("news", !!news); b.classList.toggle("dot", tab);   // 탭에서는 숫자 대신 빨간 점(무슨 숫자인지 모르는 문제)
      b.title = news ? `관심 단지 새 소식 ${news}곳` : `담아 둔 관심 단지 ${n}곳`;
    });
  };

  // ---------- 관심 단지 새 소식: 지난번 확인했을 때와 견줘 새 거래·시세 변화 (이 브라우저에만) ----------
  // 임장 후보를 지켜보다 실제 거래가 생기면 다음 임장·가격 협상 때를 바로 알 수 있게.
  // watch = {단지: [거래 수, 마지막 거래일, 84㎡ 시세(만원), 확인한 날]}. 관심 단지에 넣거나 단지 페이지를 열면 그때 상태로 맞춥니다.
  DJ.snap = c => [c.tc || 0, c.ld || "", c.p || 0, DJ.today()];
  DJ.news = function (c) {
    const old = load("watch", {})[c.s];
    if (!old) return null;
    const n = {}, more = (c.tc || 0) - old[0];
    if (more > 0) n.trades = more;
    else if (c.ld && old[1] && c.ld > old[1]) n.trades = 1;
    if (n.trades && c.ld) n.last = [c.ld, c.lr, c.lp];
    if (n.trades && c.h) n.high = true;
    const dp = DJ.prefs().dp;   // 84㎡ 시세가 이만큼(기본 500만 원) 넘게 바뀜. 0이면 시세 변화는 알리지 않음
    if (dp && c.p && old[2] && Math.abs(c.p - old[2]) >= dp) n.dp = [old[2], c.p];
    return Object.keys(n).length ? Object.assign(n, { since: old[3] }) : null;
  };
  DJ.watchSeen = function (c) {
    const w = load("watch", {});
    w[c.s] = DJ.snap(c);
    save("watch", w);
  };
  // 관심 단지 중 소식이 있는 곳 [{c, n}] (처음 보는 관심 단지는 지금 상태를 기준으로 저장만)
  DJ.watchSync = function (bySlug) {
    const w = load("watch", {}), out = [];
    let changed = false;
    DJ.favs().forEach(s => {
      const c = bySlug[s];
      if (!c) return;
      if (!w[s]) { w[s] = DJ.snap(c); changed = true; return; }
      const n = DJ.news(c);
      if (n) out.push({ c, n });
    });
    if (changed) save("watch", w);
    save("watchN", out.length);
    DJ.paintFavCount();
    return out;
  };
  // short: 단지 페이지에서는 바로 위 가격 배지에 최근 거래가 있어 빼요
  DJ.newsText = function (n, short) {
    const eok = v => (v >= 10000 ? (+(v / 10000).toFixed(1)) + "억" : Math.round(v).toLocaleString() + "만");
    const out = [];
    if (n.trades) out.push(`새 거래 ${n.trades}건`);
    if (n.last && !short) out.push(`최근 ${n.last[0].slice(5)}${n.last[1] || n.last[2] ? " · " : ""}${n.last[1] ? n.last[1] + "㎡ " : ""}${n.last[2] || ""}`.trim());
    if (n.dp) out.push(`84㎡ 시세 ${eok(n.dp[0])} → ${eok(n.dp[1])}`);
    return out;
  };
  DJ.recent = () => load("recent", []);
  DJ.addRecent = function (c) {
    const r = DJ.recent().filter(x => x.s !== c.s);
    r.unshift(c);   // {s, gu, g} + 단지 페이지에서는 이름·지수·가격·지역·주소까지 (떠 있는 '최근 본' 목록용)
    save("recent", r.slice(0, 30));
  };

  // ---------- 임장 기록: 현장 체크리스트·호가·메모 (현장 모드와 임장 코스가 함께 씀, 이 브라우저에만) ----------
  // visit:<단지> = {c: [기본 항목 체크], x: {이 단지 항목 id: true}, m: 메모, q: [[평, 층, 호가(만원), 적은 날]], d: 다녀온 날}
  DJ.CHECK = [
    "역·버스 정류장까지 실제로 걸어 보기 (몇 분 걸리는지)",
    "언덕·계단 (단지 안과 역 가는 길)",
    "단지 관리 상태 (외벽·조경·주차장·엘리베이터)",
    "밤 주차 여유 (퇴근 뒤 자리가 있는지)",
    "소음 (큰길·철도·학교·상가)",
    "동 간 거리와 향 (앞 동에 가려 해가 드는지)",
    "아이 학교 가는 길 (횡단보도·안전)",
    "상가·마트·병원·학원 (걸어서 닿는지)",
    "부동산에 들러 매물·호가·분위기 묻기",
  ];
  DJ.hash = t => { let h = 5381; for (const ch of String(t)) h = ((h * 33) ^ ch.codePointAt(0)) >>> 0; return h.toString(36); };
  DJ.visit = s => Object.assign({ c: [], x: {}, m: "", q: [] }, load("visit:" + s, {}));
  DJ.saveVisit = (s, v) => save("visit:" + s, v);
  // 이 단지 자료로 짚는 현장 확인 거리 [id, 할 일, 왜]: 숫자로 본 약점을 현장에서 직접 확인하게
  DJ.visitItems = function (c, region) {
    const out = [], f = c.f || {}, hl = c.hl || [];
    const m = v => v < 1000 ? Math.round(v) + "m" : (v / 1000).toFixed(1) + "km";
    const rank = top => top <= 50 ? `${region || ""} 상위 ${Math.max(1, Math.round(top))}%` : `${region || ""} 하위 ${Math.max(1, Math.round(100 - top))}%`;
    if (hl[1] != null && hl[1] >= 12) out.push(["hill-st", `${c.stn || "역"}에서 걸어 올라와 보기`, `역보다 약 ${Math.round(hl[1])}m 높아요`]);
    else if (hl[0] != null && hl[0] >= 35) out.push(["hill", "단지 안 경사·계단 걸어 보기", `주변 고저차 약 ${Math.round(hl[0])}m`]);
    if ("subway" in f && (f.subway == null || f.subway > 800))
      out.push(["bus", "버스 정류장과 배차 간격 확인", f.subway == null ? "걸어갈 만한 거리에 역이 없어요" : `${c.stn || "역"}까지 직선 ${m(f.subway)}`]);
    if (f.elementary != null && f.elementary > 500) out.push(["school", "초등학교까지 아이 걸음으로 걸어 보기", `직선 ${m(f.elementary)}`]);
    if (c.pk != null && (c.pk < 1 || (c.pq != null && c.pq >= 70))) out.push(["park", "밤 9시 넘어 주차장 빈자리 보기", `세대당 ${c.pk}대${c.pq != null ? " · " + rank(c.pq).trim() : ""}`]);
    if (c.nz) {   // 소음 체크: 큰길(고속·간선은 150m, 대로는 60m)이나 철도(150m) 가까이
      const [road, kind, rail] = c.nz, big = kind === "고속도로" || kind === "간선도로";
      if (road != null && road <= (big ? 150 : 60)) out.push(["noise", "큰길 쪽 동에서 소음 들어 보기 (창문 닫고·열고)", `${kind}까지 직선 ${m(road)}`]);
      else if (rail != null && rail <= 150) out.push(["noise", "열차 지나갈 때 소음·진동 확인", `철도까지 직선 ${m(rail)}`]);
    }
    const age = c.y ? new Date().getFullYear() - c.y : null;
    if (age != null && age >= 25) out.push(["old", "외벽 균열·배관·엘리베이터 상태 보기", `${age}년 차 · 재건축·리모델링 이야기도 부동산에 묻기`]);
    if (c.fm && c.fq != null && c.fq <= 30) out.push(["fee", "관리사무소에 관리비가 높은 이유 묻기", `㎡당 ${c.fm.toLocaleString()}원 · ${rank(c.fq).trim()}`]);
    if (c.jr != null && c.jr >= 70) out.push(["jeonse", "전세 매물과 호가도 함께 묻기", `전세가율 ${c.jr}% · 매매와 전세 차이가 작아요`]);
    if (c.h) out.push(["high", "지금 호가가 신고가보다 높은지 묻기", `최근 신고가${c.lp ? " " + c.lp : ""}`]);
    else if (c.dd != null && c.dd <= -10) out.push(["dip", "급매·가격을 낮춘 매물이 있는지 묻기", `고점보다 ${Math.abs(Math.round(c.dd))}% 낮아요`]);
    DJ.prefs().checks.forEach(t => out.push(["my:" + DJ.hash(t), t, "내가 더한 항목"]));   // 내 설정의 체크 항목
    return out;
  };
  // 임장 코스에 단지 더하기 (관심 화면 임장 코스와 같은 목록, 8곳까지). 더한 수를 돌려줌, 꽉 차면 -1
  DJ.addToCourse = function (slugs) {
    const st = load("course", {});
    if (!Array.isArray(st.list)) st.list = DJ.favs().slice(0, 8);
    let n = 0;
    for (const x of slugs) {
      if (st.list.includes(x)) continue;
      if (st.list.length >= 8) { if (n) st.auto = false; save("course", st); return n || -1; }
      st.list.push(x); n++;
    }
    if (n) st.auto = false;   // 직접 고친 코스 (관심 단지를 따라가지 않음)
    save("course", st);
    return n;
  };
  // 임장 코스 공통 (관심 화면 코스·현장 모드·단지 페이지 '코스에 넣기'가 같은 순서·같은 목록을 쓰게)
  DJ.SPEED = { walk: { kmh: 4.5, detour: 1.3, label: "걸어서" }, car: { kmh: 25, detour: 1.4, label: "차로" } };
  DJ.km = (a, b) => {   // 두 단지 사이 직선거리 (km)
    const R = 6371, r = Math.PI / 180;
    const dLa = (b.la - a.la) * r, dLn = (b.ln - a.ln) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.la * r) * Math.cos(b.la * r) * Math.sin(dLn / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  };
  // 직선거리(m) → 걸어서 약 몇 분. 화면 어디서나 같은 계산 (djdex/site.py 의 walk_min 과 같은 값)
  DJ.walkMin = m => DJ.moveMin(m / 1000, "walk");
  DJ.moveMin = (km, mode) => { const sp = DJ.SPEED[mode] || DJ.SPEED.walk; return Math.max(1, Math.round(km * sp.detour / sp.kmh * 60)); };
  // 가장 짧은 방문 순서 (시작·끝 자유): 8곳까지라 모든 순서를 다 견줍니다. pts → 인덱스 순서
  DJ.courseOrder = function (pts) {
    const n = pts.length;
    if (n <= 2) return pts.map((_, i) => i);
    const M = pts.map(a => pts.map(b => DJ.km(a, b)));
    let best = null, bestLen = Infinity;
    const used = new Array(n).fill(false), path = [];
    (function walk(len) {
      if (len >= bestLen) return;
      if (path.length === n) { bestLen = len; best = path.slice(); return; }
      for (let i = 0; i < n; i++) {
        if (used[i]) continue;
        if (path.length === n - 1 && path[0] > i) continue;   // 거꾸로 된 같은 길은 한 번만
        used[i] = true; path.push(i);
        walk(len + (path.length > 1 ? M[path[path.length - 2]][i] : 0));
        path.pop(); used[i] = false;
      }
    })(0);
    return best;
  };
  // 지금 내 코스의 단지 (직접 고치기 전까지는 관심 단지), 위치가 있는 이 지역 단지만 방문 순서대로
  DJ.courseStops = function (d) {
    const st = load("course", {});
    let list = DJ.locked() ? [] : (!Array.isArray(st.list) || !st.list.length || st.auto) ? DJ.favs().slice(0, 8) : st.list;
    list = list.filter(s => d.bySlug[s] && d.bySlug[s].la != null);
    const pts = list.map(s => d.bySlug[s]);
    return { mode: st.mode || "walk", stops: DJ.courseOrder(pts).map(i => pts[i]) };
  };
  DJ.removeFromCourse = function (slug) {
    const st = load("course", {});
    const list = (!Array.isArray(st.list) || !st.list.length || st.auto) ? DJ.favs().slice(0, 8) : st.list;
    save("course", Object.assign(st, { list: list.filter(s => s !== slug), auto: false }));
  };
  // 체크한 수 / 전체 (이 단지 항목 + 기본 항목)
  DJ.visitDone = (v, items) => [items.filter(([id]) => v.x[id]).length + DJ.CHECK.filter((_, i) => v.c[i]).length, items.length + DJ.CHECK.length];
  // 다녀온 카드: 현장 기록(다녀온 날 / 체크 / 메모 / 호가)이 하나라도 있으면 도장을 찍을 값. 이 기기 안의 기록만 읽음. 없으면 null
  DJ.been = function (c) {
    const v = DJ.visit(c.s), [n, all] = DJ.visitDone(v, DJ.visitItems(c, document.body.dataset.region));
    if (!v.d && !n && !(v.m || "").trim() && !(v.q || []).length) return null;
    return { d: v.d || "", n, all, memo: !!(v.m || "").trim() };
  };

  // ---------- 카드첩: 열어 본 단지 카드를 모읍니다 (이 브라우저에만) ----------
  // {단지: 처음 모은 날}. 지역은 단지 코드 앞 두 자리(시도: 30 대전, 36 세종, 11 서울)로 나눠 셉니다.
  // 카드첩을 처음 여는 기기는 그동안 본 단지(최근 본·관심 단지)로 채워 둡니다.
  DJ.today = function () {
    const t = new Date();
    return t.getFullYear() + "-" + String(t.getMonth() + 1).padStart(2, "0") + "-" + String(t.getDate()).padStart(2, "0");
  };
  DJ.sido = s => String(s).slice(0, 2);
  DJ.album = function () {
    let a = load("album", null);
    if (!a || typeof a !== "object" || Array.isArray(a)) {
      a = {};
      DJ.recent().forEach(r => { if (r && r.s) a[r.s] = DJ.today(); });
      DJ.favs().forEach(s => { if (!a[s]) a[s] = DJ.today(); });
      save("album", a);
    }
    return a;
  };
  // 새로 모은 카드면 그 지역에서 몇 장째인지, 이미 있던 카드면 0
  DJ.collect = function (s) {
    if (DJ.locked()) return 0;
    if (DJ.prefs().collect === false) return 0;   // 빠른 설정에서 '카드첩에 모으기'를 끈 경우(이미 모은 카드는 그대로)
    const a = DJ.album();
    if (a[s]) return 0;
    a[s] = DJ.today();
    save("album", a);
    return Object.keys(a).filter(k => DJ.sido(k) === DJ.sido(s)).length;
  };
  // 이 지역 단지 목록 중 모은 카드 수
  DJ.albumCount = function (complexes) {
    const a = DJ.album();
    return complexes.reduce((n, c) => n + (a[c.s] ? 1 : 0), 0);
  };

  // ---------- 복사·공유 ----------
  // 누른 그 순간(동기)에 숨긴 글상자로 복사합니다. 앱 안 브라우저·아이폰에서도 되는 방법이라 먼저 쓰고,
  // 안 되면 클립보드 API. 둘 다 안 되면 false
  function copyNow(text) {
    const active = document.activeElement;
    const ta = el("textarea");
    ta.value = text; ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px;";
    document.body.append(ta);
    ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    ta.remove();
    if (window.getSelection) window.getSelection().removeAllRanges();
    if (active && active.focus) active.focus({ preventScroll: true });
    return ok;
  }
  // 짧은 진동(8ms): 담기·저장 같은 '눌렀다'는 손맛. 줄이기 설정이거나 진동이 안 되는 기기에서는 아무 일도 안 함
  DJ.tap = function () { try { if (!DJ.calm && navigator.vibrate) navigator.vibrate(8); } catch (e) {} };
  DJ.copy = function (text) {
    if (copyNow(text)) return Promise.resolve(true);
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => false);
    return Promise.resolve(false);
  };
  // 면적 단위 (㎡ / 평): <html class="u-py"> 로 고르고 기기에 기억합니다. 바꾸면 'dj:unit' 이벤트
  const PY = 3.3058;
  DJ.unit = () => document.documentElement.classList.contains("u-py") ? "py" : "m2";
  const syncUnit = () => document.querySelectorAll("[data-area-unit]").forEach(b =>
    b.setAttribute("aria-pressed", String(b.dataset.areaUnit === DJ.unit())));
  DJ.setUnit = function (u, keep) {
    document.documentElement.classList.toggle("u-py", u === "py");
    try { localStorage.setItem("dj-unit", u); } catch (e) { /* 저장 못 해도 이번 화면은 바뀜 */ }
    if (keep !== false && DJ.prefs().unit !== u) DJ.setPref("unit", u);
    syncUnit();
    document.dispatchEvent(new CustomEvent("dj:unit", { detail: u }));
  };
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-area-unit]");
    if (b) DJ.setUnit(b.dataset.areaUnit);
  });
  // 다른 기기에서 받아 온 설정(면적 단위)을 이 화면에 (sync.js 도 받아 온 뒤 부름)
  DJ.applyPrefs = function () { const u = DJ.prefs().unit; if (u && u !== DJ.unit()) DJ.setUnit(u, false); };
  DJ.applyPrefs();
  syncUnit();
  // 글자로 쓰는 면적 (select 처럼 태그를 못 넣는 곳): '97㎡(전용 77)' · '29평(전용 23)', 공급면적을 모르면 '전용 77㎡'
  DJ.area = function (ex, su, dec) {
    if (ex == null) return "";
    const py = DJ.unit() === "py";
    const exs = py ? Math.round(ex / PY) : (dec ? (+ex).toFixed(dec) : Math.floor(ex));
    if (su) return py ? `${Math.round(su / PY)}평(전용 ${exs})` : `${Math.round(su)}㎡(전용 ${exs})`;
    return `전용 ${exs}${py ? "평" : "㎡"}`;
  };
  // 복사가 막힌 브라우저: 페이지 안 작은 창에 링크를 골라 둔 채로 띄움 (시스템 입력창 대신)
  DJ.copyBox = function (text) {
    const back = el("div", "copybox-back"), box = el("div", "copybox");
    box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "링크 복사");
    const inp = el("input"); inp.readOnly = true; inp.value = text;
    const close = () => { back.remove(); box.remove(); };
    const ok = el("button", "btn primary", "닫기"); ok.type = "button"; ok.onclick = close; back.onclick = close;
    box.append(el("strong", "", "링크를 길게 눌러 복사해 주세요"), inp, ok);
    document.body.append(back, box);
    inp.focus(); inp.select(); inp.setSelectionRange(0, text.length);
  };
  DJ.copyLink = async function (url, sub) {
    if (await DJ.copy(url)) { DJ.toast("링크를 복사했어요", sub || "카카오톡이나 메신저에 붙여 넣어 보내세요"); return true; }
    DJ.copyBox(url);   // 복사가 완전히 막힌 브라우저에서만
    return false;
  };
  // 인쇄용 종이(sheet)만 찍기 (임장 코스·임장 노트). 휴대폰 브라우저는 print() 가 바로 돌아와 그 뒤에 페이지를 찍으므로
  // 종이를 바로 치우지 않고 두었다가 다음 인쇄 때 바꿉니다 (화면엔 보이지 않음). PC 는 인쇄 창이 닫히면 치움.
  // 카카오톡·네이버 같은 앱 안 브라우저는 인쇄가 되지 않아, 다른 브라우저로 열라고 알려 줌
  DJ.inApp = () => /KAKAOTALK|NAVER\(inapp|DaumApps|Instagram|FBAN|FBAV|Line\/|; wv\)/i.test(navigator.userAgent);
  DJ.printSheet = function (sheet) {
    if (DJ.inApp()) {
      DJ.toast("이 앱 안에서는 인쇄가 안 돼요", "오른쪽 위 메뉴에서 '다른 브라우저로 열기'를 누른 뒤 다시 눌러 주세요. 크롬·사파리에선 'PDF로 저장'도 돼요.", 9000);
      return Promise.resolve(false);
    }
    document.querySelectorAll(".print-sheet").forEach(x => x.remove());
    sheet.classList.add("print-sheet");
    document.body.append(sheet);
    document.body.classList.add("printing");
    const imgs = [...sheet.querySelectorAll("img")].map(i => i.decode().catch(() => {}));
    return Promise.race([Promise.all(imgs), new Promise(ok => setTimeout(ok, 3000))]).then(() => {   // 사진이 뜬 뒤
      if (!matchMedia("(pointer: coarse)").matches)
        addEventListener("afterprint", () => setTimeout(() => { sheet.remove(); document.body.classList.remove("printing"); }, 300), { once: true });
      window.print();
      return true;
    });
  };
  DJ.share = async function (title, text, url) {
    url = url || location.href;
    try {
      if (navigator.share) { await navigator.share({ title, text, url }); return; }
    } catch (e) { if (e && e.name === "AbortError") return; }
    await DJ.copyLink(url);
  };

  // ---------- 검색 자동완성 ----------
  // 단지 이름뿐 아니라 동·역 이름, '7억 이하 30평대' 같은 조건까지 한 칸에서 찾습니다.
  // 조건은 '조건으로 찾기'로, 동은 메인 단지 목록으로, 역은 역세권 화면의 그 역으로 바로 보냅니다.
  // 빈칸을 누르면 최근 찾은 것·최근 본 단지와 찾는 예시를 보여줍니다.
  const PY_IDS = [["u20", 0, 20], ["20", 20, 30], ["30", 30, 40], ["40", 40, 50], ["50", 50, 1e9]];
  const pyId = py => PY_IDS.find(([, lo, hi]) => py >= lo && py < hi)[0];
  const WORDS = [   // 조건 낱말 → 조건으로 찾기 값
    [/준신축/, { age: "semi" }, "준신축까지"], [/신축/, { age: "new" }, "신축"],
    [/역세권|역\s*근처|역\s*가까운/, { stn: 500 }, "역 500m 안"], [/초품아/, { sch: 300 }, "초등학교 300m 안"],
    [/대단지/, { must: "big" }, "대단지"], [/학원가/, { must: "academy" }, "학원가"],
    [/신고가/, { must: "high" }, "최근 신고가"], [/주차/, { must: "park" }, "주차 넉넉"],
  ];
  // '7억 이하 30평대', '6억5천', '84㎡', '국평', '신축 역세권' → {budget, py, age, stn, sch, must, label, rest}
  DJ.parseCond = function (q) {
    let s = " " + String(q) + " ";
    const out = { py: [], must: [], label: [] };
    s = s.replace(/(\d+(?:\.\d+)?)\s*억\s*(?:(\d)\s*천)?(\s*대)?\s*(이하|아래|까지|미만|이내|안쪽|안|이상|넘[는게은]?|초과|부터)?/,
      (m, a, b, dae, dir) => {
        if (dir && /이상|넘|초과|부터/.test(dir)) return m;   // 최소 가격은 조건으로 찾기에 없어서 그대로 둡니다
        let v = +a + (b ? +b / 10 : 0);
        if (dae) v = Math.floor(v) + 1;   // '7억대' → 8억 이하
        if (v > 0 && v < 200) { out.budget = +v.toFixed(1); out.label.push(`${out.budget}억 이하`); }
        return " ";
      });
    s = s.replace(/국평|국민\s*평형/, () => { out.py.push("30"); out.label.push("30평대"); return " "; });
    s = s.replace(/(\d{2,3})\s*평\s*(?:대|형)?(\s*이상)?/g, (m, a, up) => {
      const id = pyId(+a);
      const ids = up ? PY_IDS.filter(([, lo]) => lo >= PY_IDS.find(p => p[0] === id)[1]).map(p => p[0]) : [id];
      ids.forEach(x => { if (!out.py.includes(x)) out.py.push(x); });
      out.label.push(up ? `${a}평 이상` : (id === "u20" ? "20평 미만" : id === "50" ? "50평 이상" : `${id}평대`));
      return " ";
    });
    // 전용면적(㎡) → 공급 평 어림 (전용 × 1.33 ÷ 3.3058). 59㎡ → 20평대, 84㎡ → 30평대
    s = s.replace(/(\d{2,3})\s*(?:㎡|m2|m²|제곱미터|제곱)(?:\s*형)?/gi, (m, a) => {
      const id = pyId(+a * 1.33 / 3.3058);
      if (!out.py.includes(id)) out.py.push(id);
      out.label.push(`${a}㎡`);
      return " ";
    });
    WORDS.forEach(([re, v, label]) => {
      if (!re.test(s)) return;
      s = s.replace(re, " ");
      if (v.must) out.must.push(v.must); else Object.assign(out, v);
      out.label.push(label);
    });
    out.rest = s.replace(/\s+/g, " ").trim();
    return out.label.length ? out : null;
  };
  // 조건으로 찾기 주소. 남은 글자가 구 이름이면 지역 조건으로
  DJ.condHref = function (cond, gu) {
    const p = new URLSearchParams();
    if (cond.budget) p.set("budget", cond.budget);
    if (cond.py.length) p.set("py", cond.py.join(","));
    if (cond.age) p.set("age", cond.age);
    if (cond.stn) p.set("stn", cond.stn);
    if (cond.sch) p.set("sch", cond.sch);
    if (cond.must.length) p.set("must", cond.must.join(","));
    if (gu) p.set("gu", gu);
    return ROOT + "finder.html?" + p.toString() + "#results";
  };
  // 조건에 맞는 단지 수 (조건으로 찾기와 같은 셈: 평형별 추정 시세 tp)
  function condCount(cs, cond, gu) {
    const NOW = new Date().getFullYear();
    const pyOk = py => !cond.py.length || cond.py.includes(pyId(py));
    return cs.filter(c => {
      if (gu && c.gu !== gu) return false;
      if (cond.budget || cond.py.length) {
        const tp = c.tp && c.tp.length ? c.tp : (c.p ? [[34, c.p]] : []);
        if (!tp.some(([py, pr]) => pyOk(py) && (!cond.budget || pr <= cond.budget * 10000))) return false;
      }
      if (cond.age && !(c.y && c.y >= NOW - (cond.age === "new" ? 5 : 15))) return false;
      if (cond.stn && !(c.f.subway != null && c.f.subway <= cond.stn)) return false;
      if (cond.sch && !(c.f.elementary != null && c.f.elementary <= cond.sch)) return false;
      for (const m of cond.must) {
        if (m === "big" && !(c.hh >= 1000)) return false;
        if (m === "high" && !c.h) return false;
        if (m === "park" && !(c.pk >= 1.2)) return false;
        if (m === "academy" && !(c.hm != null && c.hm <= 20)) return false;
      }
      return true;
    }).length;
  }
  const STN_R = 700;   // 역세권 화면과 같은 거리
  // 지역 안의 동·구·역 목록 (한 번만 셉니다)
  function places(d) {
    if (d._places) return d._places;
    const dong = new Map(), gu = new Map(), stn = new Map(), all = new Set();
    d.complexes.forEach(c => {
      all.add(c.gu);
      if (c.sm) return;   // 소규모(빌라형)는 메인 목록·역세권 화면처럼 세지 않음
      const k = c.gu + "|" + c.d;
      dong.set(k, (dong.get(k) || 0) + 1);
      if (c.gu !== c.d) gu.set(c.gu, (gu.get(c.gu) || 0) + 1);
      if (c.stn && c.f.subway != null && c.f.subway <= STN_R) stn.set(c.stn, (stn.get(c.stn) || 0) + 1);
    });
    d._places = {
      dong: [...dong].map(([k, n]) => { const [g, dn] = k.split("|"); return { gu: g, d: dn, n }; }),
      gu: [...gu].map(([g, n]) => ({ gu: g, n })),
      stn: [...stn].map(([s, n]) => ({ s, n })),
      guAll: [...all],   // 조건으로 찾기의 지역 값 (구, 구가 없는 곳은 동)
    };
    return d._places;
  }
  // 최근 찾은 것 (이 기기에만, 지역마다 따로)
  const HIST = "searches";
  const absUrl = u => { const a = new URL(u, location.href); return a.pathname + a.search + a.hash; };
  function remember(row, region) {
    if (!row.href) return;
    const u = absUrl(row.href);
    const h = load(HIST, []).filter(x => x.u !== u);
    h.unshift({ k: row.kind, t: row.label, s: row.sub, u, g: row.g || "", r: region });
    save(HIST, h.slice(0, 12));
  }

  DJ.search = function (input, onPick, opts) {
    opts = opts || {};
    const wide = !!opts.grouped;   // false: 단지만 (비교·임장 코스에 더하기)
    const list = el("ul", "ac-list" + (opts.inline ? " ac-inline" : ""));
    list.id = "ac-" + Math.random().toString(36).slice(2, 8);
    list.setAttribute("role", "listbox");
    list.hidden = true;
    input.setAttribute("autocomplete", "off");
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", list.id);
    input.setAttribute("aria-expanded", "false");
    input.parentElement.classList.add("ac-wrap");
    input.after(list);
    let rows = [], active = -1, region = "";
    const norm = s => String(s || "").replace(/\s/g, "").toLowerCase();

    function show(on) { list.hidden = !on; input.setAttribute("aria-expanded", on ? "true" : "false"); }
    function group(title, extra) {
      const li = el("li", "ac-group");
      li.setAttribute("role", "presentation");
      li.append(el("span", "", title));
      if (extra) li.append(extra);
      list.append(li);
    }
    function item(row) {
      const k = rows.push(row) - 1;
      const li = el("li", "ac-item ac-" + row.kind);
      li.id = list.id + "-" + k;
      li.setAttribute("role", "option");
      const ICON = { dong: "pin", gu: "map", stn: "train", cond: "filter" };
      if (row.g) li.append(el("span", "grade g-" + row.g, row.g));
      else li.append(DJ.icon(ICON[row.kind] || "search"));
      li.firstChild.classList.add("ac-ic");
      li.append(el("span", "ac-name", row.label), el("span", "ac-sub", row.sub || ""));
      if (row.go) li.append(el("span", "ac-go", row.go));
      li.addEventListener("mousedown", e => { e.preventDefault(); pick(k); });
      list.append(li);
    }
    function aptRow(c) {
      return { kind: "apt", label: c.n, g: c.g, c, href: DJ.href(c),
               sub: [DJ.place(c), c.pt ? "84㎡ " + c.pt : "", c.i != null ? c.i + "점" : ""].filter(Boolean).join(" · ") };
    }

    function empty(d) {
      const here = new URL(ROOT || "./", location.href).pathname;
      if (wide) {
        const h = load(HIST, []).filter(x => x.r === region).slice(0, 5);
        if (h.length) {
          const clr = el("button", "link-btn", "지우기");
          clr.type = "button";
          clr.addEventListener("mousedown", e => {
            e.preventDefault();
            save(HIST, load(HIST, []).filter(x => x.r !== region));
            render("");
          });
          group("최근 찾은 것", clr);
          h.forEach(x => item({ kind: x.k, label: x.t, sub: x.s, g: x.g, href: x.u }));
        }
      }
      // 최근 본 단지 (이 지역 것만)
      const seen = new Set(rows.map(r => r.href && absUrl(r.href)));
      const rec = DJ.recent().map(r => d.bySlug[r.s]).filter(c => c && !seen.has(absUrl(DJ.href(c))))
        .slice(0, wide ? Math.max(2, 5 - rows.length) : 6);
      if (rec.length) { group("최근 본 단지"); rec.forEach(c => item(aptRow(c))); }
      if (wide) {
        // 이 지역에 맞춘 찾는 예시: 단지가 가장 많은 역·동, 중간 가격대 예산
        const P = places(d);
        const ex = [];
        const st = P.stn.slice().sort((a, b) => b.n - a.n)[0];
        if (st) ex.push(st.s);
        const ps = d.complexes.map(c => c.p).filter(Boolean).sort((a, b) => a - b);
        if (ps.length) ex.push(`${Math.max(1, Math.round(ps[Math.floor(ps.length / 2)] / 10000))}억 이하 30평대`);
        const dn = P.dong.filter(x => x.d !== x.gu || P.gu.length === 0).sort((a, b) => b.n - a.n)[0];
        if (dn) ex.push(dn.d);
        ex.push("신축 역세권");
        const li = el("li", "ac-try");
        li.setAttribute("role", "presentation");
        li.append(el("span", "ac-try-h", "이렇게 찾아보세요"));
        ex.forEach(t => {
          const b = el("button", "chip sm", t);
          b.type = "button";
          b.tabIndex = -1;
          b.addEventListener("mousedown", e => { e.preventDefault(); input.value = t; render(t); });
          li.append(b);
        });
        list.append(li);
      }
      show(list.children.length > 0);
    }

    function render(raw) {
      DJ.data().then(d => {
        region = d.region || "";
        list.replaceChildren();
        rows = []; active = -1;
        input.removeAttribute("aria-activedescendant");
        const text = String(raw || "").trim();
        if (!text) { if (opts.recent !== false) empty(d); else show(false); return; }
        const cond = wide ? DJ.parseCond(text) : null;
        const q = norm(cond ? cond.rest : text);
        const P = wide ? places(d) : null;
        if (cond) {
          const gu = q && P.guAll.find(g => norm(g) === q || norm(g).replace(/[구군시동읍면]$/, "") === q);
          const n = condCount(d.complexes, cond, gu);
          group("조건으로 찾기");
          item({ kind: "cond", label: (gu ? gu + " · " : "") + cond.label.join(" · "),
                 sub: n ? `맞는 단지 ${n.toLocaleString()}곳 · 조건을 더 고를 수 있어요` : "조건에 맞는 아파트가 없습니다 · 지역이나 예산을 조정해 보세요",
                 go: "조건으로 찾기", href: DJ.condHref(cond, gu) });
          if (gu || !q) { show(true); return; }
        }
        if (wide && q) {
          const starts = (s, x) => norm(s).startsWith(x) || norm(s).replace(/(동|가|읍|면|역)$/, "") === x;
          const areas = [
            ...P.gu.filter(g => starts(g.gu, q)).map(g => ({ kind: "gu", label: g.gu, sub: `단지 ${g.n.toLocaleString()}곳 · 목록에서 보기`,
              href: ROOT + "index.html?area=" + encodeURIComponent(g.gu) + "#list", n: g.n })),
            ...P.dong.filter(x => starts(x.d, q)).map(x => ({ kind: "dong", label: x.d,
              sub: (x.gu !== x.d ? x.gu + " · " : "") + `단지 ${x.n.toLocaleString()}곳 · 목록에서 보기`,
              href: ROOT + "index.html?area=" + encodeURIComponent(x.gu) + (x.gu !== x.d ? "&dong=" + encodeURIComponent(x.d) : "") + "#list", n: x.n })),
          ].sort((a, b) => (norm(b.label) === q) - (norm(a.label) === q) || b.n - a.n).slice(0, 3);
          if (areas.length) { group("동네"); areas.forEach(item); }
          const sts = P.stn.filter(x => starts(x.s, q) || norm(x.s).includes(q) && q.length >= 2)
            .sort((a, b) => b.n - a.n).slice(0, 3);
          if (sts.length) {
            group("역");
            sts.forEach(x => item({ kind: "stn", label: x.s, sub: `${STN_R}m 안 단지 ${x.n.toLocaleString()}곳`,
              href: ROOT + "stations.html?st=" + encodeURIComponent(x.s) }));
          }
        }
        const apts = d.complexes.filter(c => norm(c.n).includes(q) || norm(c.d).includes(q) || norm(c.gu).includes(q))
          .sort((a, b) => (norm(b.n).startsWith(q) - norm(a.n).startsWith(q)) || (norm(b.n).includes(q) - norm(a.n).includes(q)) || ((b.i || 0) - (a.i || 0)))
          .slice(0, wide && rows.length ? 6 : 8);
        if (apts.length) { if (wide && rows.length) group("단지"); apts.forEach(c => item(aptRow(c))); }
        if (!rows.length) {
          list.append(el("li", "ac-empty", wide
            ? "검색 결과가 없습니다. 단지·동·역 이름이나 '7억 이하 30평대' 같은 조건으로 찾아보세요."
            : "찾는 단지가 없습니다. 동 이름으로도 검색해 보세요."));
        }
        show(true);
      });
    }
    function pick(k) {
      const r = rows[k];
      if (!r) return;
      show(false);
      if (wide) remember(r, region);
      if (r.c) { input.value = r.c.n; onPick(r.c); return; }
      if (r.href) location.href = r.href;
    }
    function mark(k) {
      const lis = list.querySelectorAll(".ac-item");
      active = k;
      lis.forEach((li, i) => li.classList.toggle("active", i === k));
      if (lis[k]) { input.setAttribute("aria-activedescendant", lis[k].id); lis[k].scrollIntoView({ block: "nearest" }); }
    }
    input.addEventListener("input", () => render(input.value));
    input.addEventListener("focus", () => render(input.value));
    input.addEventListener("blur", () => setTimeout(() => show(false), 150));
    input.addEventListener("keydown", e => {
      const n = list.querySelectorAll(".ac-item").length;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        if (list.hidden) { render(input.value); return; }
        if (n) mark((active + (e.key === "ArrowDown" ? 1 : -1) + n) % n);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (rows.length && input.value.trim() || active >= 0) pick(active >= 0 ? active : 0);
      } else if (e.key === "Escape") { show(false); }
    });
    DJ.data().then(d => { region = d.region || ""; });
    return { render, list };
  };

  // ---------- 게임 카드 ----------
  // 단지 하나를 카드로 그립니다. opts.compare: 상대 단지(항목별로 앞선 쪽 표시)
  DJ.card = function (c, stats, opts) {
    opts = opts || {};
    const card = el("article", "gcard g-" + c.g);
    card.setAttribute("data-holo", "");
    const head = el("div", "gcard-head");
    head.append(el("span", "grade big g-" + c.g, c.g));
    const t = el("div", "gcard-title");
    const a = el("a", "", c.n); a.href = DJ.href(c);
    t.append(a, el("span", "muted", DJ.place(c) + (c.y ? " · " + c.y + "년" : "") + (c.hh ? " · " + c.hh.toLocaleString() + "세대" : "")));
    head.append(t, el("span", "gcard-score", c.i == null ? "-" : String(c.i)));
    card.append(head);
    const rows = el("div", "gstats");
    stats.forEach((st, k) => {
      const v = c.st[k];
      const row = el("div", "gstat");
      row.append(el("span", "gstat-name", st.n));
      const bar = el("span", "gbar");
      const fill = el("span", "");
      fill.style.width = (v == null ? 0 : Math.max(2, v)) + "%";
      bar.append(fill);
      row.append(bar, el("span", "gstat-val", v == null ? "-" : String(v)));
      const others = opts.others || (opts.compare ? [opts.compare] : null);
      if (others) {
        const ov = others.map(o => o.st[k]).filter(x => x != null);
        if (v != null && ov.every(o => v > o)) { row.classList.add("win"); row.querySelector(".gstat-name").append(el("span", "lead-mark", " ▲")); }
        else if (v == null || ov.some(o => o > v)) row.classList.add("lose");
      }
      rows.append(row);
    });
    card.append(rows);
    const foot = el("div", "gcard-foot");
    foot.append(el("span", "", c.pt ? "84㎡ " + c.pt : "가격 정보 없음"));
    if (c.dd != null && c.dd <= -5) foot.append(el("span", "", "고점 대비 " + Math.round(c.dd) + "%"));
    if (c.h) foot.append(el("span", "badge-high", "신고가"));
    // opts.fav: 카드에서 바로 관심 단지에 담기 (조건으로 찾기 결과처럼 여러 곳을 훑어볼 때)
    if (opts.fav) {
      const b = el("button", "gfav");
      b.type = "button";
      b.append(DJ.icon("star"));
      const paint = () => { const on = DJ.isFav(c.s); b.setAttribute("aria-pressed", String(on)); b.setAttribute("aria-label", on ? `${c.n} 관심 단지에서 빼기` : `${c.n} 관심 단지에 담기`); b.title = on ? "관심 단지에서 빼기" : "관심 단지에 담기"; };
      b.addEventListener("click", e => {
        e.preventDefault(); e.stopPropagation();
        const was = DJ.isFav(c.s), now = DJ.toggleFav(c.s); paint();
        if (now && !was) DJ.popOnce(b);   // 실제로 담긴 순간에만(저장 실패·로그인 안내·100곳 초과에서는 반응 없음)
      });
      paint();
      foot.append(b);
    }
    card.append(foot);
    return card;
  };

  // 선 아이콘 (base.html 의 symbol)
  DJ.icon = function (id) {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg"), use = document.createElementNS(NS, "use");
    svg.setAttribute("class", "ic"); svg.setAttribute("aria-hidden", "true");
    use.setAttribute("href", "#i-" + id);
    svg.append(use);
    return svg;
  };
  // 임장 메모: 현장에 가기 전 이 단지에서 확인할 것. 카드 뒷면에 세 줄까지 (역 → 시세 흐름 → 전세가율 → 학원가 → 주차 → 연식 순)
  DJ.memo = function (c) {
    const out = [], f = c.f || {};
    if (c.stn && f.subway != null) out.push(["역", `${c.stn} 직선 ${f.subway < 1000 ? Math.round(f.subway) + "m" : (f.subway / 1000).toFixed(1) + "km"}`]);
    // 언덕(위성 지형 어림): 역보다 꽤 높거나 주변이 비탈이면 걸어 볼 것
    const hl = c.hl || [];
    if (hl[1] != null && hl[1] >= 12) out.push(["언덕", `역보다 약 ${Math.round(hl[1])}m 높아요`]);
    else if (hl[0] != null && hl[0] >= 35) out.push(["언덕", `주변 고저차 약 ${Math.round(hl[0])}m`]);
    if (c.h) out.push(["시세", `최근 신고가${c.lp ? " " + c.lp : ""}`]);
    else if (c.dd != null && c.dd <= -5) out.push(["시세", `고점 대비 ${Math.round(c.dd)}%`]);
    if (c.jr) out.push(["전세가율", c.jr + "%"]);
    if (c.hn && c.hm != null) out.push(["학원가", `${c.hn} ${c.hm}분`]);
    if (c.pk) out.push(["주차", `세대당 ${c.pk}대`]);
    const age = c.y ? new Date().getFullYear() - c.y : null;
    if (age != null && age >= 30) out.push(["연식", `${age}년 차 · 재건축 연한`]);
    return out.slice(0, 3);
  };
  // 작은 카드 (오늘의 카드·카드첩): 앞면은 등급과 지수, 이름, 위치, 84㎡ 가격 (누르면 단지 페이지).
  // 오른쪽 아래 버튼으로 뒤집으면 '임장 메모'. S·A 는 금박·백금박 카드
  DJ.miniCard = function (c) {
    const wrap = el("div", "mcw g-" + c.g);
    // C5-W2: housecard.js(DJ.hc)가 있으면 MY·홈과 같은 수집 카드(금속 테두리·그림·지수·가격)를 앞면·뒷면(임장 메모)에 쓰고, 없으면 예전 모양.
    // 뒤집기·임장 메모·다녀옴 도장·링크·공유 동작은 그대로 (저장 구조·계산 변경 없음)
    const hc = DJ.hc && DJ.hc.collect;
    const been = DJ.been(c);   // 다녀온 카드: 현장 기록이 있으면 금박 도장
    let a;
    if (hc) {
      a = hc(c);   // 도장(다녀옴)은 collect 가 같은 DJ.been 으로 붙임
      a.classList.add("mcard-hc"); wrap.classList.add("mcw-hc");
      if (c.h) a.querySelector(".hc-inner").append(el("span", "mcard-high", "신고가"));
    } else {
      a = el("a", "mcard g-" + c.g);
      a.href = DJ.href(c);
      const top = el("span", "mcard-top");
      top.append(el("span", "grade g-" + c.g, c.g), el("span", "mcard-score", c.i == null ? "-" : String(c.i)));
      const foot = el("span", "mcard-foot", c.pt ? "84㎡ " + c.pt : "가격 정보 없음");
      const facts = [c.y ? c.y + "년" : "", c.hh ? c.hh.toLocaleString() + "세대" : ""].filter(Boolean).join(" · ");
      a.append(top);
      if (facts) a.append(el("span", "mcard-facts", facts));
      a.append(el("strong", "mcard-name", c.n), el("span", "mcard-where", DJ.place(c)), foot);
      if (c.h) a.append(el("span", "mcard-high", "신고가"));
      if (been) {
        const when = been.d ? " " + been.d.slice(5).replace("-", ".") : "";
        const st = el("span", "mcard-been", `다녀옴${when}`);   // 한 줄로 짧게. 확인한 수는 읽어 주는 글과 눌러 볼 때 제목에
        st.title = `현장 확인 ${been.n}/${been.all}`;
        a.append(st);
      }
    }
    if (been) wrap.classList.add("been");
    a.setAttribute("aria-label", `${c.n}, ${DJ.place(c)}, ${c.g}등급 ${c.i == null ? "" : c.i + "점"}${been ? ", 다녀온 곳, 현장 확인 " + been.n + "/" + been.all : ""}`);
    wrap.append(a);
    wrap.link = a;
    const lines = DJ.memo(c);
    if (!lines.length) return wrap;
    // 뒷면(임장 메모): 앞면과 같은 금속 테두리 틀. 예전 모양일 때는 예전 틀
    let memo;
    if (hc) {
      memo = el("div", "hc hc-collect hc-back mcard-memo g-" + c.g);
      const fr = el("span", "hc-frame"), inn = el("span", "hc-inner");
      fr.append(inn); memo.append(fr);
      memo.hidden = true;
      inn.append(el("b", "mm-title", "임장 메모"), el("span", "mm-name", c.n));
      const dl = el("dl", "mm-list");
      lines.forEach(([k, v]) => dl.append(el("dt", "", k), el("dd", "", v)));
      const go = el("a", "mm-go", "단지 자세히 →");
      go.href = DJ.href(c);
      inn.append(dl, go);
    } else {
      memo = el("div", "mcard mcard-memo g-" + c.g);
      memo.hidden = true;
      memo.append(el("b", "mm-title", "임장 메모"), el("span", "mm-name", c.n));
      const dl = el("dl", "mm-list");
      lines.forEach(([k, v]) => dl.append(el("dt", "", k), el("dd", "", v)));
      const go = el("a", "mm-go", "단지 자세히 →");
      go.href = DJ.href(c);
      memo.append(dl, go);
    }
    const turn = el("button", "mcard-turn");
    turn.type = "button";
    turn.append(DJ.icon("book"));
    const label = on => { turn.setAttribute("aria-pressed", on ? "true" : "false"); turn.setAttribute("aria-label", on ? `${c.n} 카드 앞면 보기` : `${c.n} 임장 메모 보기`); turn.title = on ? "카드 앞면" : "임장 메모"; };
    label(false);
    turn.addEventListener("click", () => {
      const toMemo = memo.hidden;
      const swap = () => { memo.hidden = !toMemo; a.hidden = toMemo; label(toMemo); };
      if (DJ.calm) { swap(); return; }
      wrap.classList.add("turning");   // 90도까지 돌아가면 면을 바꾸고 마저 돌아옴
      setTimeout(() => { swap(); wrap.classList.remove("turning"); wrap.classList.add("turned"); setTimeout(() => wrap.classList.remove("turned"), 220); }, 150);
    });
    wrap.append(memo, turn);
    return wrap;
  };

  // ---------- 임장 배지 ----------
  // 모으는 재미가 있되, 배지마다 '임장에 왜 필요한지'가 있습니다. 배지를 모으다 보면 임장 체크리스트를 한 번씩 해 보게 됩니다.
  // seen: 단지 페이지에서 본 단지 {단지: [등급, 구, 동, 신고가 1/0]}, acts: 해 본 일 {이름: 횟수}, days: 오늘의 카드를 연 날, badges: 받은 배지 {id: 날}
  DJ.seen = function () {
    let m = load("seen", null);
    if (!m || typeof m !== "object") {   // 처음: 그동안 본 단지(최근 본)로 채움
      m = {};
      DJ.recent().forEach(r => { if (r && r.s) m[r.s] = [r.g || "", r.gu || "", "", 0]; });
      save("seen", m);
    }
    return m;
  };
  DJ.note = function (s, g, gu, dong, high) {
    const m = DJ.seen();
    if (!m[s] || !m[s][2]) { m[s] = [g || "", gu || "", dong || "", high ? 1 : 0]; save("seen", m); }
  };
  DJ.act = function (name) {
    const a = load("acts", {});
    a[name] = (a[name] || 0) + 1;
    save("acts", a);
    DJ.checkBadges();
  };
  DJ.markDay = function () {
    const days = load("days", []);
    if (!days.includes(DJ.today())) { days.push(DJ.today()); save("days", days.slice(-60)); }
  };
  const seenList = st => Object.entries(st.seen);
  const most = arr => { const m = {}; arr.forEach(k => { m[k] = (m[k] || 0) + 1; }); return Math.max(0, ...Object.values(m)); };
  DJ.BADGES = [
    { id: "first", group: "둘러보기", icon: "home", name: "첫 단지", goal: 1, n: st => seenList(st).length,
      how: "단지 페이지를 하나 열어 보세요.", why: "한 곳을 숫자와 지도로 꼼꼼히 보고 나면 현장에서 무엇을 확인할지가 정해집니다.",
      tip: "현장에서 볼 것이 정해져요", go: ["랭킹에서 고르기", "rank.html"] },
    { id: "dong", group: "둘러보기", icon: "map", name: "동네 한 바퀴", goal: 3,
      n: st => most(seenList(st).filter(([, v]) => v[2]).map(([s, v]) => DJ.sido(s) + v[1] + v[2])),
      how: "같은 동의 단지 세 곳을 열어 보세요.", why: "임장은 한 단지가 아니라 동네 안에서 비교하는 일입니다. 옆 단지와의 가격 차이를 알아야 적정 가격을 가늠할 수 있습니다.",
      tip: "옆 단지와 비교해야 적정가가 보여요", go: ["지도에서 고르기", "map.html"] },
    { id: "ten", group: "둘러보기", icon: "walk", name: "발품 10곳", goal: 10, n: st => seenList(st).length,
      how: "단지 열 곳을 열어 보세요.", why: "여러 단지를 볼수록 '이 동네에서 이 가격이면 높은지 낮은지'를 가늠하는 기준이 생깁니다.",
      tip: "많이 볼수록 시세 감이 생겨요", go: ["랭킹에서 고르기", "rank.html"] },
    { id: "gus", group: "둘러보기", icon: "pin", name: "세 동네 시세", goal: 3,
      n: st => new Set(seenList(st).filter(([, v]) => v[1]).map(([s, v]) => DJ.sido(s) + v[1])).size,
      how: "서로 다른 구(세종은 동) 세 곳의 단지를 열어 보세요.", why: "다른 지역 시세를 알아야 후보 지역이 어느 수준인지, 같은 예산으로 어디까지 고를 수 있는지 보입니다.",
      tip: "내 후보 지역의 위치가 보여요", go: ["지역별 요약 보기", "index.html#world"] },
    { id: "top", group: "둘러보기", icon: "rank", name: "상급지 기준", goal: 3, n: st => seenList(st).filter(([, v]) => v[0] === "S").length,
      how: "S등급 단지 세 곳을 열어 보세요.", why: "지역 상위 단지를 알아 두면 다른 단지와 무엇이 다르고 가격 차이가 얼마인지 비교할 기준이 생깁니다.",
      tip: "다른 단지를 잴 기준이 생겨요", go: ["랭킹 보기", "rank.html"] },
    { id: "trade", group: "따져보기", icon: "receipt", name: "실거래 확인", goal: 1, n: st => st.acts.trade || 0,
      how: "단지 페이지에서 실거래 표나 가격 그래프의 기간·보기 방식을 바꿔 보세요.", why: "호가가 아니라 실제로 계약된 가격이 판단의 출발점입니다. 언제, 몇 층이, 얼마에 거래됐는지가 협상 근거가 됩니다.",
      tip: "실제 계약된 값이 협상 근거예요" },
    { id: "jeonse", group: "따져보기", icon: "coin", name: "전세가율 체크", goal: 1, n: st => st.acts.jeonse || 0,
      how: "실거래 표의 전세 탭이나 그래프의 '전세·차액'을 열어 보세요.", why: "전세가율은 매매가 대비 전세가 수준입니다. 높을수록 매매가와 전세가의 차이(갭)가 작아 적은 돈으로 살 수 있고, 낮을수록 매수에 필요한 자기자본이 커집니다.",
      tip: "매매가와 전세가 차이를 확인해요" },
    { id: "loc", group: "따져보기", icon: "train", name: "입지 동선", goal: 1, n: st => st.acts.loc || 0,
      how: "단지 페이지의 '교통·학군·생활 입지' 지도를 마지막 단계까지 넘겨 보세요.", why: "역까지 걸어 보고 학교 가는 길과 마트·병원을 확인하는 것이 임장의 기본 동선입니다. 지도로 동선을 미리 정해 두면 현장에서 시간을 아낄 수 있습니다.",
      tip: "현장 동선을 미리 짤 수 있어요" },
    { id: "cmp", group: "따져보기", icon: "compare", name: "나란히 비교", goal: 1, n: st => st.acts.cmp || 0,
      how: "단지 비교에서 두 곳 이상을 견줘 보세요.", why: "후보를 나란히 놓아야 가격 차이의 이유(연식·입지·세대수)가 보입니다.",
      tip: "가격 차이의 이유가 보여요", go: ["단지 비교", "compare.html"] },
    { id: "hot", group: "따져보기", icon: "fire", name: "시장 흐름", goal: 3, n: st => seenList(st).filter(([, v]) => v[3]).length,
      how: "최근 신고가가 난 단지 세 곳을 열어 보세요.", why: "신고가 거래가 나온 단지는 매물과 호가가 빠르게 바뀔 수 있습니다. 현장에서 실제 매물 상황을 확인해 볼 곳입니다.",
      tip: "최근 거래가 활발한 곳을 확인해요", go: ["동네 온도 보기", "index.html#heat"] },
    { id: "find", group: "정리하기", icon: "filter", name: "내 조건 정리", goal: 1, n: st => st.acts.find || 0,
      how: "조건으로 찾기에서 예산이나 생활 조건을 골라 보세요.", why: "예산과 출퇴근·학군 조건을 먼저 정해야 임장 갈 지역이 좁혀집니다.",
      tip: "임장 갈 지역이 좁혀져요", go: ["조건으로 찾기", "finder.html"] },
    { id: "fav", group: "정리하기", icon: "star", name: "임장 후보 3곳", goal: 3, n: st => st.favs.length,
      how: "관심 단지를 세 곳 저장해 보세요.", why: "후보를 추려 두면 가까운 단지끼리 묶어 하루 동선으로 둘러볼 수 있습니다.",
      tip: "하루 동선으로 묶어 돌 수 있어요" },
    { id: "days", group: "정리하기", icon: "calendar", name: "꾸준한 시세 확인", goal: 5, n: st => st.days.length,
      how: "서로 다른 날 다섯 번, 카드첩의 오늘의 비교 후보를 열어 보세요.", why: "시세는 꾸준히 봐야 흐름이 보입니다. 자주 확인할수록 시세보다 낮은 매물도 알아보기 쉽습니다.",
      tip: "꾸준히 봐야 흐름이 보여요", go: ["오늘의 비교 후보", "cards.html#today"] },
    { id: "dongall", group: "정리하기", icon: "flag", name: "동네 완주", goal: 1,
      n: st => {   // 세 곳 이상인 동의 단지 카드를 모두 모음 (단지 자료가 있을 때만 셈)
        if (!st.data) return null;
        const g = {};
        st.data.complexes.forEach(c => { const k = c.gu + "|" + c.d; (g[k] || (g[k] = [])).push(c.s); });
        return Object.values(g).filter(v => v.length >= 3 && v.every(s => st.album[s])).length;
      },
      how: "단지가 세 곳 이상인 동 하나의 단지를 모두 살펴보세요.", why: "한 동네를 빠짐없이 보면 동네 시세가 정리되어, 매물이 나왔을 때 가격 수준을 바로 판단할 수 있습니다.",
      tip: "동네 시세표가 머릿속에 그려져요", go: ["카드첩 보기", "cards.html#album"] },
  ];
  DJ.badgeState = data => ({ seen: DJ.seen(), favs: DJ.favs(), acts: load("acts", {}), days: load("days", []), album: DJ.album(), data });
  DJ.earned = () => load("badges", {});
  // MY 메뉴 점: 새 배지가 생겼고 아직 카드첩·MY 를 열지 않았을 때만(이 탭이 열려 있는 동안만 기억, 저장 안 함)
  DJ.paintDot = function () {
    const page = document.body.dataset.page || "";
    let flag = !!DJ.badgeDot; try { flag = flag || sessionStorage.getItem("dj-badge-dot") === "1"; } catch (e) { /* 막혀 있으면 이 화면에서만 */ }
    if (/^(my|cards)$/.test(page)) { try { sessionStorage.removeItem("dj-badge-dot"); } catch (e) { /* 무시 */ } DJ.badgeDot = false; flag = false; }   // MY·카드첩을 열면 점을 지움
    document.querySelectorAll('[data-tab="my"], [data-nav="my"]').forEach(a => {
      a.classList.toggle("has-dot", flag);
      if (flag) a.setAttribute("aria-label", "MY, 새 배지가 있어요"); else a.removeAttribute("aria-label");
    });
  };
  document.addEventListener("DOMContentLoaded", () => DJ.paintDot());
  // 새로 받은 배지가 있으면 저장하고 알림. 여러 개면 한 번에 묶어서
  DJ.checkBadges = function (data) {
    if (DJ.locked()) return [];
    const st = DJ.badgeState(data), got = DJ.earned(), fresh = [];
    DJ.BADGES.forEach(b => {
      if (got[b.id]) return;
      const n = b.n(st);
      if (n != null && n >= b.goal) { got[b.id] = DJ.today(); fresh.push(b); }
    });
    if (!fresh.length) return fresh;
    save("badges", got);
    // 알림을 띄우지 않고 MY 메뉴에 점만 찍습니다(보고 있는 가격·거리를 가리지 않게). 카드첩·MY 를 열면 점이 사라집니다.
    // 이 점은 '이 화면에서 새로 받은 배지가 있다'는 표시일 뿐 저장하지 않으므로, 기록 형식·키는 그대로입니다.
    try { sessionStorage.setItem("dj-badge-dot", "1"); } catch (e) { DJ.badgeDot = true; }   // 이 탭에서만 기억(기록 저장소와 무관)
    DJ.paintDot();
    document.dispatchEvent(new Event("dj:badges"));
    return fresh;
  };

  // 카드첩 알림은 이만큼 모였을 때만 (단지를 열 때마다 뜨면 번거로워서)
  const ALBUM_MARKS = [1, 10, 30, 50, 100, 200, 300, 500, 1000, 2000];

  // ---------- 페이지 공통 동작 ----------
  document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;
    // 현재 화면이 속한 메뉴 묶음: 찾기(조건·테마·역세권) / 임장(프로젝트·비교) / 나의 집감(관심·카드첩)
    const tabOf = { themes: "finder", stations: "finder", map: "finder", cards: "my" }[page] || page;
    const tabbarOf = { rank: "finder", apt: "finder", preview: "finder", intro: "index" }[page] || tabOf;   // 아래 탭: 지역 첫 화면=홈, 순위·단지 상세·일조=찾기 묶음 (켜진 탭이 늘 하나 있게)
    document.querySelectorAll(".tabbar a").forEach(a => { if (a.dataset.tab === tabbarOf && !a.classList.contains("on")) { a.classList.add("on"); a.setAttribute("aria-current", "page"); } });
    document.querySelectorAll(".top-nav > a[data-nav]").forEach(a => { if (a.dataset.nav === tabOf) { a.classList.add("on"); a.setAttribute("aria-current", "page"); } });
    const grp = { finder: "finder", themes: "finder", stations: "finder", projects: "project", compare: "project", cards: "project" }[page];
    if (grp) document.querySelectorAll('.tn-grp[data-tn="' + grp + '"]').forEach(g => g.classList.add("on"));
    topNav();
    // 하위 화면 머리의 ‹: 같은 사이트에서 왔으면 이전 화면, 아니면 홈으로
    document.querySelectorAll("[data-hd-back]").forEach(b => b.addEventListener("click", () => {
      let same = false; try { same = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch (e) { same = false; }
      if (same && history.length > 1) history.back(); else location.href = (window.DJ_ROOT || "") + "index.html";
    }));
    // 단지 페이지: 최근 본 단지 기록, 관심 단지·공유·비교 버튼
    const apt = document.querySelector("[data-apt]");
    if (apt) {
      const c = { s: apt.dataset.apt, gu: apt.dataset.gu, g: apt.dataset.grade, n: apt.dataset.name, i: apt.dataset.score,
        p: apt.dataset.price, r: apt.dataset.region, u: window.DJ_PATH || location.pathname };
      // 관심 단지 새 소식용 지금 상태 (거래 수·마지막 거래·84㎡ 시세)
      const now = { s: c.s, tc: +apt.dataset.tc || 0, ld: apt.dataset.ld || "", lp: apt.dataset.lp || "", lr: +apt.dataset.lr || 0,
        p: +apt.dataset.p || 0, h: apt.dataset.high === "1" };
      if (DJ.isFav(c.s)) {
        const n = DJ.news(now), box = document.querySelector("[data-watch-news]");
        if (n && box) {
          box.querySelector("[data-watch-text]").textContent = DJ.newsText(n, true).join(" · ") + (n.high ? " · 신고가" : "");
          box.title = `${n.since.replace(/-/g, ".")}에 확인한 뒤 바뀐 것`;
          box.hidden = false;
          save("watchN", Math.max(0, load("watchN", 0) - 1));
        }
        DJ.watchSeen(now);
      }
      // 카드첩에 모으기 (최근 본 목록에 넣기 전에: 처음 쓰는 기기에서 이 단지가 '첫 카드'로 세어지게)
      const got = DJ.collect(c.s);
      DJ.addRecent(c);
      DJ.note(c.s, c.g, c.gu, apt.dataset.dong, apt.dataset.high === "1");
      // 배지 알림이 뜨면 카드 알림은 생략 (두 개가 한꺼번에 뜨지 않게)
      if (!DJ.checkBadges().length && got && ALBUM_MARKS.includes(got))
        DJ.toast(got === 1 ? "카드첩에 첫 단지를 저장했어요" : `카드첩에 ${got}번째 단지를 저장했어요`, "메뉴의 ‘카드첩’(휴대폰은 관심 탭 안)에서 다시 볼 수 있어요");
      // 내가 정한 예산이 있으면 카드 아래에 한 줄: 추정 시세와 예산의 숫자 차이 (예산이 없거나 시세 자료가 없으면 아무것도 보이지 않음)
      const fitLine = document.querySelector("[data-mc-fit]");
      if (fitLine && window.DJFit) DJ.data().then(d => {
        const s = load("survey", {}), full = d.bySlug[c.s], g = DJFit.budgetGap(s, full);
        if (!g) { fitLine.hidden = true; fitLine.classList.remove("hold"); return; }
        fitLine.classList.remove("hold");
        // 시세 / 예산 두 줄로 나눠 보여줌 (한 줄로 길게 늘어지다 '·' 로 줄이 시작하는 것 방지)
        fitLine.replaceChildren(...DJFit.budgetText(g, s.budget).split(" · ").map(t => Object.assign(document.createElement("span"), { textContent: t })));
        fitLine.hidden = false;
      }).catch(() => {});
      // 5개 범주·바로가기로 접힌 구역(#index-calc 등)에 들어오면 펼쳐서 보여 줌
      const openHash = () => { const t = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1))); const d = t && t.querySelector("details[data-acc]"); if (d && !d.open) { d.open = true; t.scrollIntoView(); } };
      openHash(); addEventListener("hashchange", openHash);
      // 내 조건과 견줘 보기: 조건으로 찾기에서 정한 조건이 있을 때만. 맞는 점·벗어난 점·자료 없음을 실제 값과 함께 (fit.js 의 판정을 그대로 씀, 평가·추천 없음)
      const fitSum = document.querySelector("[data-fit-sum]");
      if (fitSum && window.DJFit) DJ.data().then(d => {
        const s = load("survey", {}), full = d.bySlug[c.s];
        if (!full || !DJFit.hasConditions(s)) { fitSum.hidden = true; fitSum.classList.remove("hold"); return; }
        const r = DJFit.evaluate(s, full, new Date().getFullYear());
        if (!r.ok.length && !r.miss.length && !r.unknown.length) { fitSum.hidden = true; fitSum.classList.remove("hold"); return; }
        fitSum.querySelector("[data-fit-n]").textContent = `맞음 ${r.ok.length} · 벗어남 ${r.miss.length}${r.unknown.length ? " · 자료 없음 " + r.unknown.length : ""}`;
        const body = fitSum.querySelector("[data-fit-body]");
        body.replaceChildren();
        [["ok", "맞는 점", "✓"], ["miss", "벗어난 점", "−"], ["unknown", "자료 없음 (맞다고 세지 않아요)", "?"]].forEach(([key, title, mark]) => {
          if (!r[key].length) return;
          body.append(el("p", "pf-h", title));
          const ul = el("ul", "pf-" + key);
          r[key].forEach(x => ul.append(el("li", "", `${mark} ${x.label} · ${x.detail}`)));
          body.append(ul);
        });
        if (r.skipped && r.skipped.length) body.append(el("p", "pf-note", "학원가·학군·병원 조건은 지역 전체 순위가 필요해 여기서는 판정하지 않았어요. 조건으로 찾기 결과에서 확인해 주세요."));
        body.append(el("p", "pf-note", "조건과 단지의 실제 값을 견준 것이고, 어느 집이 낫다는 판단은 아니에요."));
        const a = el("a", "pf-edit", "조건 바꾸기"); a.href = ROOT + "finder.html"; body.append(a);
        fitSum.hidden = false; fitSum.classList.remove("hold");
      }).catch(() => {});
      // 상세 위쪽 '비교': 담아 둔 관심 단지가 있으면 이 단지와 함께 (최대 4곳, 이 지역 것만), 없으면 이 단지 하나로 시작
      const cmpHere = document.querySelector("[data-compare-here]");
      if (cmpHere) DJ.data().then(d => {
        const mine = DJ.favs().filter(s => s !== c.s && d.bySlug[s]).slice(0, 3);
        if (mine.length) cmpHere.href = ROOT + "compare.html?s=" + [c.s, ...mine].map(encodeURIComponent).join(",");
      }).catch(() => {});
      const fav = document.querySelector("[data-fav]");
      if (fav) {
        const label = fav.querySelector("span"); // 아이콘만 있는 버튼이면 글자 대신 aria-label 로 상태를 알립니다
        const paint = on => {
          fav.classList.toggle("on", on);
          fav.setAttribute("aria-pressed", on ? "true" : "false");
          const text = on ? "관심 단지에서 빼기" : "관심 단지 저장";
          fav.setAttribute("aria-label", text); fav.title = text;
          if (label) label.textContent = label.hasAttribute("data-action-label") ? (on ? "저장됨" : "관심") : (on ? "관심 단지에 저장됨" : "관심 단지 저장");
        };
        paint(DJ.isFav(c.s));
        fav.addEventListener("click", () => {
          const was = DJ.isFav(c.s), on = DJ.toggleFav(c.s);
          const added = on && !was;   // 저장이 실패하면 예전 상태 그대로라서 '저장했다'고 알리지 않음
          if (added) DJ.watchSeen(now);   // 지금부터 바뀌는 것을 새 소식으로
          paint(on);
          if (added) DJ.popOnce(fav);
          if (added) {
            DJ.checkBadges();
            // 둘 이상 모이면 바로 비교로 (이 지역에 있는 단지만 셈. 누르기 전에는 이동하지 않음)
            DJ.data().then(d => {
              const mine = DJ.favs().filter(s => d.bySlug[s]);
              const undo = () => { if (DJ.isFav(c.s)) DJ.toggleFav(c.s); paint(DJ.isFav(c.s)); };   // 취소하면 저장한 것만 되돌림
              if (mine.length >= 2) DJ.toast("관심 단지에 저장했습니다", `관심 단지 ${mine.length}곳이에요. 나란히 견줘 볼까요?`, 7000, { label: "관심 단지 비교하기 →", href: ROOT + "compare.html?s=" + mine.slice(0, 4).map(encodeURIComponent).join(","), undo });
              else DJ.toast("관심 단지에 저장했습니다", "한 곳만 더 담으면 바로 비교할 수 있어요", 5000, { label: "취소", onClick: undo });
            }).catch(() => DJ.toast("관심 단지에 저장했습니다", "'관심' 메뉴에서 다시 볼 수 있습니다"));
          }
        });
      }
    }
    // 임장 배지: 실거래 표·가격 그래프를 넘겨 보면 '실거래 확인', 전세 쪽을 열면 '전세가율 체크'
    document.addEventListener("click", e => {
      const t = e.target.closest && e.target.closest("[data-pc-mode], [data-pc-years], [data-trade-kind]");
      if (!t) return;
      DJ.act("trade");
      if (t.dataset.pcMode === "gap" || t.dataset.tradeKind === "j") DJ.act("jeonse");
    });
    document.querySelectorAll("[data-share]").forEach(b => b.addEventListener("click", () =>
      DJ.share(document.title, b.dataset.share || "", b.dataset.url || location.href)));
    // 검색창: 고르면 단지 페이지로 이동
    document.querySelectorAll("[data-search-go]").forEach(inp => DJ.search(inp, c => { location.href = DJ.href(c); }, { grouped: true }));
  });

  // ---------- 모션: 화면에 들어올 때 펼치기, 숫자 올라가기 ----------
  // 모든 효과는 '움직임 줄이기' 설정이면 끄고 결과만 바로 보여줍니다.
  DJ.calm = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  DJ.onView = function (els, fn, opts) {
    const list = Array.from(els);
    if (DJ.calm || !("IntersectionObserver" in window)) { list.forEach(fn); return; }
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); }
    }), Object.assign({ threshold: 0.2 }, opts || {}));
    list.forEach(e => io.observe(e));
  };
  // 스태거드 스크롤: 목록 카드가 0.1초 간격으로 차례로 나타남(처음 한 번만, 보이는 카드 앞쪽 STAGGER_MAX 장까지만).
  // - 글자·링크는 처음부터 문서에 있음. 보이는 방식(opacity·transform)만 바꿈. 움직임 줄이기·IntersectionObserver 없음이면 아무것도 안 함
  // - 이미 화면 안에 있는 카드는 바로 차례로, 화면 아래에 있는 앞쪽 카드는 투명하게 두었다가 화면에 들어올 때 차례로(앞쪽 STAGGER_MAX 장만. 뒤쪽 카드는 그냥 보임). 이미 지나친(화면 위쪽) 카드는 건드리지 않음
  // - 한 번 처리한 카드는 다시 처리하지 않음(WeakSet). 호출하는 쪽이 첫 목록에만 부르고, 정렬·거르기·더 보기로 생긴 카드에는 부르지 않음
  const STAGGER_MAX = 8, STAGGER_STEP = 100, stagDone = new WeakSet();
  DJ.stagger = function (els) {
    if (DJ.calm || !("IntersectionObserver" in window) || !Element.prototype.animate) return;
    const vh = window.innerHeight, shown = [], waiting = [];
    for (const e of Array.from(els)) {
      if (stagDone.has(e) || !e.getClientRects().length) continue;
      const r = e.getBoundingClientRect();
      if (r.bottom <= 0) continue;
      stagDone.add(e); (r.top < vh ? shown : waiting).push(e);
      if (shown.length + waiting.length >= STAGGER_MAX) break;
    }
    const play = (list) => list.forEach((e, k) => { e.classList.remove("stg-wait"); e.animate([{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }], { duration: 300, delay: k * STAGGER_STEP, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards" }); });
    play(shown);
    if (!waiting.length) return;
    waiting.forEach(e => e.classList.add("stg-wait"));
    const io = new IntersectionObserver(es => {
      const now = es.filter(x => x.isIntersecting).map(x => x.target).sort((a, b) => (a.compareDocumentPosition(b) & 4 ? -1 : 1));
      now.forEach(t => io.unobserve(t)); play(now);
    }, { rootMargin: "0px 0px -8% 0px" });
    waiting.forEach(e => io.observe(e));
    setTimeout(() => { waiting.forEach(e => { e.classList.remove("stg-wait"); io.unobserve(e); }); }, 8000);   // 안전장치: 끝내 화면에 안 들어와도(숨겨진 탭 등) 카드가 투명하게 남지 않음
  };
  // "+12.3%", "12.7억", "24건" 처럼 숫자 하나가 든 글자를 0부터 그 값까지 올립니다.
  DJ.countUp = function (node, ms) {
    const text = node.textContent;
    const m = text.match(/-?[0-9][0-9,]*\.?[0-9]*/);
    if (!m || DJ.calm) return;
    const target = parseFloat(m[0].replace(/,/g, ""));
    const dec = (m[0].split(".")[1] || "").length;
    const head = text.slice(0, m.index), tail = text.slice(m.index + m[0].length);
    const dur = ms || 700, t0 = performance.now();
    const fmt = v => v.toLocaleString("ko-KR", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      node.textContent = head + fmt(target * e) + tail;
      if (k < 1) requestAnimationFrame(step); else node.textContent = text;
    };
    requestAnimationFrame(step);
  };
  // 옆으로 넘기는 카드 줄: 화살표로 한 화면씩, 아래 막대는 지금 어디쯤인지
  function rail(wrap) {
    const track = wrap.querySelector(".rail");
    const prev = wrap.querySelector("[data-rail-prev]"), next = wrap.querySelector("[data-rail-next]");
    const bar = wrap.querySelector(".rail-dots i");
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const at = track.scrollLeft;
      prev.disabled = at <= 2;
      next.disabled = at >= max - 2;
      wrap.classList.toggle("at-start", at <= 2);
      wrap.classList.toggle("at-end", at >= max - 2);
      if (bar) {
        bar.style.width = Math.max(8, track.clientWidth / track.scrollWidth * 100) + "%";
        bar.style.transform = "translateX(" + (max ? at / max * (100 / (track.clientWidth / track.scrollWidth) - 100) : 0) + "%)";
      }
    };
    const go = dir => track.scrollBy({ left: dir * track.clientWidth * 0.9, behavior: DJ.calm ? "auto" : "smooth" });
    prev.addEventListener("click", () => go(-1));
    next.addEventListener("click", () => go(1));
    track.addEventListener("scroll", () => requestAnimationFrame(update), { passive: true });
    window.addEventListener("resize", update);
    update();
  }
  // 긴 목록은 앞 몇 줄만 보여주고 '더 보기'로 펼치기
  function clamp(list) {
    const n = +list.dataset.clamp, items = Array.from(list.children);
    const extra = items.slice(n);
    if (!extra.length) return;
    extra.forEach(li => { li.hidden = true; });
    const btn = el("button", "more-btn", extra.length + "곳 더 보기");
    btn.type = "button";
    btn.addEventListener("click", () => {
      const open = btn.getAttribute("aria-expanded") !== "true";
      extra.forEach(li => { li.hidden = !open; });
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      btn.textContent = open ? "접기" : extra.length + "곳 더 보기";
    });
    list.after(btn);
  }
  // 단지 페이지 거래 표: 매매·전세·월세를 고르고 면적으로 거르며, 처음엔 몇 줄만 보여주다 '더 보기'
  function tradeTable(table) {
    const sec = table.closest("section"), page = +table.dataset.page || 15;
    const more = sec.querySelector("[data-trades-more]");
    const chips = Array.from(sec.querySelectorAll(".trade-area .chip"));
    const kinds = Array.from(sec.querySelectorAll("[data-trade-kind]"));
    const head = table.querySelector("[data-price-h]");
    const KIND = { s: [0, "거래가"], j: [1, "보증금"], w: [2, "보증금/월세"] };
    let area = "", limit = page, kind = "s";
    const apply = () => {
      let n = 0;
      Array.from(table.tBodies).forEach(tb => {
        tb.hidden = tb.dataset.k !== kind;
        if (tb.hidden) return;
        Array.from(tb.rows).forEach(r => { const ok = !area || r.dataset.a === area; if (ok) n++; r.hidden = !ok || n > limit; });
      });
      if (more) { more.hidden = n <= limit; more.textContent = Math.min(page * 2, n - limit) + "건 더 보기"; }
    };
    const setKind = k => {
      kind = k; limit = page;
      kinds.forEach(b => { b.classList.toggle("active", b.dataset.tradeKind === k); b.setAttribute("aria-pressed", b.dataset.tradeKind === k ? "true" : "false"); });
      if (head) head.textContent = KIND[k][1];
      const note = sec.querySelector("[data-rent-note]");
      if (note) note.hidden = k === "s";
      // 면적 칩: 고른 종류의 건수로 바꾸고, 그 종류에 없는 면적은 숨김 (고른 면적이 없으면 전체로)
      chips.forEach(b => {
        const cnt = +(b.dataset.n || "").split(",")[KIND[k][0]] || 0;
        b.querySelector(".cnt").textContent = cnt;
        b.hidden = !!b.dataset.area && !cnt;
        if (b.hidden && b.dataset.area === area) area = "";
      });
      chips.forEach(b => b.classList.toggle("active", b.dataset.area === area));
      apply();
    };
    kinds.forEach(b => b.addEventListener("click", () => setKind(b.dataset.tradeKind)));
    chips.forEach(b => b.addEventListener("click", () => {
      area = b.dataset.area; limit = page;
      chips.forEach(x => x.classList.toggle("active", x === b));
      apply();
    }));
    if (more) more.addEventListener("click", () => { limit += page * 2; apply(); });
    // '평형별 시세'의 '전세·월세 계약 보기': 그 탭을 열고 내려감
    document.querySelectorAll("[data-trade-jump]").forEach(a => a.addEventListener("click", () => {
      if (kinds.some(b => b.dataset.tradeKind === a.dataset.tradeJump)) setKind(a.dataset.tradeJump);
    }));
    apply();
  }
  // 테마 모음: 구(동)로 거르고, 테마마다 12곳씩 보여주다 '더 보기'
  function themeLists() {
    const lists = Array.from(document.querySelectorAll("[data-theme-list]"));
    if (!lists.length) return;
    const PAGE = 12;
    let area = "";
    const state = new Map(lists.map(l => [l, PAGE]));
    const render = list => {
      const sec = list.closest("section"), items = Array.from(list.children), limit = state.get(list);
      const ok = items.filter(li => !area || li.dataset.gu === area);
      items.forEach(li => { li.hidden = true; });
      ok.forEach((li, i) => {
        li.hidden = i >= limit;
        li.querySelector(".th-rank").textContent = i + 1;
        if (!li.hidden) li.classList.add("in");  // 거른 뒤 새로 보이는 줄도 바로 보이게
      });
      const more = sec.querySelector("[data-theme-more]");
      more.hidden = ok.length <= limit;
      more.textContent = Math.min(PAGE, ok.length - limit) + "곳 더 보기";
      sec.querySelector(".th-empty").hidden = ok.length > 0;
      const counts = JSON.parse(list.dataset.counts || "{}");
      sec.querySelector("[data-th-count]").textContent =
        area ? `${area} ${counts[area] || 0}곳` : `전체 ${list.dataset.total}곳`;
    };
    lists.forEach(list => {
      list.closest("section").querySelector("[data-theme-more]").addEventListener("click", () => {
        state.set(list, state.get(list) + PAGE); render(list);
      });
      render(list);
    });
    const ctl = document.querySelector("[data-area-filter]");
    const set = v => { area = v || ""; lists.forEach(l => { state.set(l, PAGE); render(l); }); };
    if (ctl && ctl.tagName === "SELECT") ctl.addEventListener("change", () => set(ctl.value));
    else if (ctl) ctl.querySelectorAll(".chip").forEach(b => b.addEventListener("click", () => {
      ctl.querySelectorAll(".chip").forEach(x => x.classList.toggle("active", x === b));
      set(b.dataset.gu);
    }));
  }
  // 역세권: 지수 높은 순 ↔ 역에서 가까운 순
  function stationSort() {
    const btns = Array.from(document.querySelectorAll("[data-st-sort]"));
    btns.forEach(b => b.addEventListener("click", () => {
      const k = b.dataset.stSort;
      btns.forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      document.querySelectorAll(".st-items").forEach(ol => {
        Array.from(ol.children).sort((a, c) => +a.dataset[k] - +c.dataset[k]).forEach(li => ol.appendChild(li));
      });
    }));
  }
  // 역 바로가기 선택 상자: 고른 역을 펼치고 그 자리로 (가로로 밀어 찾는 칩 줄 대신, 휴대폰에서 쓰는 한 상자)
  function stationJump() {
    const sel = document.querySelector("[data-st-jump]");
    if (!sel) return;
    sel.addEventListener("change", () => {
      const box = sel.value && document.getElementById(sel.value);
      if (!box) return;
      box.open = true;
      box.classList.add("hit");
      box.scrollIntoView({ block: "start", behavior: DJ.calm ? "auto" : "smooth" });
      setTimeout(() => box.classList.remove("hit"), 2400);
    });
  }
  // 검색에서 역을 고르고 오면 (stations.html?st=둔산역) 그 역을 펼쳐서 보여줍니다
  function stationFocus() {
    const name = new URLSearchParams(location.search).get("st");
    if (!name) return;
    const box = Array.from(document.querySelectorAll("details.station")).find(x => x.dataset.stName === name);
    if (!box) return;
    box.open = true;
    box.classList.add("hit");
    requestAnimationFrame(() => box.scrollIntoView({ block: "start", behavior: DJ.calm ? "auto" : "smooth" }));
    setTimeout(() => box.classList.remove("hit"), 2400);
  }
  // 위쪽 검색 버튼: 어느 화면에서든 단지·동·역·조건을 찾는 창. '/' 키로도 열립니다.
  // 휴대폰은 위에서 내려오는 창(키보드가 아래를 가려서), 넓은 화면은 가운데 위쪽 창.
  function headerSearch() {
    const pop = document.getElementById("hs-pop"), btn = document.querySelector("[data-hs-open]");
    if (!pop || !btn) return;
    const q = pop.querySelector("input");
    let back = null;
    function open() {
      if (!pop.hidden) return;
      pop.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      back = el("div", "sheet-back hs-back");
      back.addEventListener("click", close);
      document.body.append(back);
      requestAnimationFrame(() => { pop.classList.add("on"); back.classList.add("on"); });
      q.focus({ preventScroll: true });
    }
    function close() {
      if (pop.hidden) return;
      pop.classList.remove("on");
      btn.setAttribute("aria-expanded", "false");
      if (back) { back.remove(); back = null; }
      setTimeout(() => { if (!pop.classList.contains("on")) pop.hidden = true; }, 200);
      btn.focus({ preventScroll: true });
    }
    btn.addEventListener("click", e => { e.stopPropagation(); pop.hidden ? open() : close(); });
    // 지역 첫 화면의 큰 검색 칸(intro.html)도 같은 창을 엽니다 (새 검색 기능 없음)
    document.querySelectorAll("[data-it-search]").forEach(b => b.addEventListener("click", () => btn.click()));
    pop.querySelector("[data-hs-close]").addEventListener("click", close);
    pop.addEventListener("keydown", e => { if (e.key === "Escape") { e.stopPropagation(); close(); } });
    document.addEventListener("keydown", e => {
      const t = e.target;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      e.preventDefault();
      open();
    });
  }
  // 붙어 다니는 바로가기: 지금 보고 있는 칸을 표시하고, 휴대폰에선 그 버튼이 보이게 옆으로 밀어 줌
  function scrollSpy(nav) {
    const links = Array.from(nav.querySelectorAll('a[href^="#"]'));
    const pairs = links.map(a => [a, document.getElementById(a.getAttribute("href").slice(1))]).filter(p => p[1]);
    if (!pairs.length || !("IntersectionObserver" in window)) return;
    const mark = a => {
      links.forEach(x => x.classList.toggle("on", x === a));
      // 맨 앞에 붙어 있는 버튼(현장 모드)이 있으면 그 너비만큼 비켜서 보이게
      const pin = nav.querySelector(".jump-field"), off = pin ? pin.offsetWidth + 24 : 16;
      if (a && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: a.offsetLeft - off, behavior: DJ.calm ? "auto" : "smooth" });
    };
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) mark(pairs.find(p => p[1] === e.target)[0]);
    }), { rootMargin: "-40% 0px -55% 0px" });
    pairs.forEach(p => io.observe(p[1]));
  }
  // 지역 고르기: 위쪽 지역 버튼(또는 첫 화면 제목의 지역 이름)을 누르면 권역별 지역 카드가 열립니다.
  // 휴대폰은 아래에서 올라오는 시트, 넓은 화면은 버튼 아래 작은 창. 지역이 많으면 검색칸으로 거릅니다.
  function regionPicker() {
    const pop = document.getElementById("rg-pop");
    if (!pop) return;
    const openers = document.querySelectorAll("[data-rg-open]");
    const head = document.querySelector(".rg-btn");
    const narrow = matchMedia("(max-width: 719px)");
    let back = null, from = null;
    const open = btn => {
      from = btn;
      pop.hidden = false;
      openers.forEach(b => b.setAttribute("aria-expanded", "true"));
      // 첫 화면 제목에서 열면 넓은 화면에서도 가운데 시트처럼 (위쪽 버튼에 붙이면 멀리 떨어져 보여서)
      pop.classList.toggle("float", btn !== head && !narrow.matches);
      if (narrow.matches || btn !== head) {
        back = el("div", "sheet-back");
        back.addEventListener("click", close);
        document.body.append(back);
      }
      requestAnimationFrame(() => { pop.classList.add("on"); if (back) back.classList.add("on"); });
      (pop.querySelector("[data-rg-q]") || pop.querySelector(".rg-item.on") || pop.querySelector(".rg-item")).focus({ preventScroll: true });
    };
    function close() {
      if (pop.hidden) return;
      pop.classList.remove("on");
      openers.forEach(b => b.setAttribute("aria-expanded", "false"));
      if (back) { back.remove(); back = null; }
      setTimeout(() => { if (!pop.classList.contains("on")) pop.hidden = true; }, 220);
      if (from) from.focus({ preventScroll: true });
    }
    openers.forEach(b => b.addEventListener("click", e => { e.stopPropagation(); pop.hidden || !pop.classList.contains("on") ? open(b) : close(); }));
    document.addEventListener("click", e => { if (!pop.hidden && !pop.contains(e.target)) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    const q = pop.querySelector("[data-rg-q]");
    if (q) q.addEventListener("input", () => {
      const v = q.value.trim();
      pop.querySelectorAll(".rg-item").forEach(a => { a.hidden = !!v && !a.dataset.rgName.includes(v); });
      pop.querySelectorAll("[data-rg-grp]").forEach(g => {
        g.hidden = ![...g.nextElementSibling.children].some(a => !a.hidden);
        g.nextElementSibling.hidden = g.hidden;
      });
    });
  }
  // 최근 본 단지: 오른쪽 아래 작은 버튼 → 누르면 목록(휴대폰은 아래 시트). 다른 지역에서 본 단지도 함께.
  // 내려 읽을 때는 비켜 주고, 올리거나 멈추면 다시 나타납니다. 인트로·지금 보는 단지만 있으면 숨김.
  // 위쪽 펼침 메뉴(찾기·임장): 눌러서 열고, Esc 또는 바깥 누르기로 닫음. 마우스를 올려 여는 방식은 쓰지 않음
  function topNav() {
    const grps = [...document.querySelectorAll(".tn-grp")];
    if (!grps.length) return;
    const set = (g, on) => { g.querySelector(".tn-pop").hidden = !on; g.querySelector(".tn-btn").setAttribute("aria-expanded", on ? "true" : "false"); };
    const closeAll = except => grps.forEach(g => { if (g !== except) set(g, false); });
    grps.forEach(g => {
      const btn = g.querySelector(".tn-btn"), pop = g.querySelector(".tn-pop");
      btn.addEventListener("click", e => { e.stopPropagation(); const on = pop.hidden; closeAll(g); set(g, on); });
      g.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { set(g, false); btn.focus(); } });
      g.addEventListener("focusout", e => { if (!pop.hidden && e.relatedTarget && !g.contains(e.relatedTarget)) set(g, false); });
    });
    document.addEventListener("click", e => { if (!e.target.closest(".tn-grp")) closeAll(null); });
  }

  function recentDock() {
    const dock = document.querySelector("[data-rcd]");
    if (!dock || document.body.dataset.page === "intro") return;
    const pop = document.getElementById("rcd-pop"), btn = dock.querySelector("[data-rcd-open]");
    const base = new URL(ROOT || "./", location.href).pathname;
    const narrow = matchMedia("(max-width: 720px)");
    let back = null;
    const items = () => DJ.recent().filter(r => r.n && r.u && r.u !== (window.DJ_PATH || location.pathname)).slice(0, 8);
    function paint() {
      const list = items();
      dock.hidden = !list.length;
      dock.querySelector("[data-rcd-n]").textContent = list.length;
      btn.setAttribute("aria-label", "최근 본 단지 " + list.length + "곳");
      const box = dock.querySelector("[data-rcd-list]");
      box.replaceChildren(...list.map(r => {
        const a = el("a", "rcd-item"); a.href = r.u;
        a.append(el("span", "grade g-" + (r.g || "-"), r.g || "-"));
        const t = el("span", "rcd-t"); t.append(el("b", "", r.n), el("small", "", [r.r, r.i && r.i !== "-" ? "지수 " + r.i : ""].filter(Boolean).join(" · ")));
        a.append(t, el("span", "rcd-p", r.p || ""));
        const li = el("li"); li.append(a); return li;
      }));
      // 같은 지역 단지가 둘 이상이면 (지금 보는 단지 포함) 바로 비교
      const here = document.querySelector("[data-apt]");
      const same = [...(here ? [here.dataset.apt] : []), ...list.filter(r => r.u === base + "apt/" + r.s + ".html").map(r => r.s)];
      const cmp = dock.querySelector("[data-rcd-cmp]");
      cmp.hidden = same.length < 2;
      cmp.href = ROOT + "compare.html?s=" + same.slice(0, 4).map(encodeURIComponent).join(",");
    }
    const open = () => {
      paint();
      pop.hidden = false;
      dock.classList.add("open");
      btn.setAttribute("aria-expanded", "true");
      if (narrow.matches) { back = el("div", "sheet-back"); back.addEventListener("click", close); document.body.append(back); }
      requestAnimationFrame(() => { pop.classList.add("on"); if (back) back.classList.add("on"); });
      const first = pop.querySelector(".rcd-item"); if (first) first.focus({ preventScroll: true });
    };
    function close() {
      if (pop.hidden) return;
      pop.classList.remove("on");
      btn.setAttribute("aria-expanded", "false");
      if (back) { back.remove(); back = null; }
      setTimeout(() => { if (!pop.classList.contains("on")) { pop.hidden = true; dock.classList.remove("open"); } }, 220);
    }
    btn.addEventListener("click", e => { e.stopPropagation(); pop.classList.contains("on") ? close() : open(); });
    document.addEventListener("click", e => { if (!pop.hidden && !dock.contains(e.target)) close(); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) { close(); btn.focus(); } });
    dock.querySelector("[data-rcd-clear]").addEventListener("click", () => { save("recent", []); close(); paint(); });
    let lastY = scrollY, idleT = 0;
    addEventListener("scroll", () => {
      const y = scrollY;
      if (pop.hidden) dock.classList.toggle("tuck", y > lastY + 4 && y > 240);
      if (Math.abs(y - lastY) > 4) lastY = y;
      dock.classList.remove("idle"); clearTimeout(idleT);   // 가만히 2.5초 있으면 흐려져서 뒤의 글이 비쳐 보임
      idleT = setTimeout(() => { if (pop.hidden) dock.classList.add("idle"); }, 2500);
    }, { passive: true });
    addEventListener("storage", e => { if (e.key === DJ.records.key("recent")) paint(); });
    addEventListener("dj:recent", paint);
    // 메인의 '최근 본 단지' 줄이 화면에 보이는 동안은 같은 내용이니 비켜 둡니다
    const strip = document.getElementById("recent-strip");
    if (strip && "IntersectionObserver" in window)
      new IntersectionObserver(es => es.forEach(e => dock.classList.toggle("shy", e.isIntersecting && !strip.hidden))).observe(strip);
    paint();
  }
  // 인트로 '요즘 뜨거운 동네': 온도 상위 동네를 몇 초마다 넘깁니다. 동 이름은 위로 굴러 바뀌고 숫자는 새 값까지 굴러갑니다.
  // 화면에 보일 때만 넘기고, 마우스·초점이 올라가 있으면 잠깐 멈춤. 순위를 누르거나 '멈춤'을 누르면 자동 넘김을 끕니다.
  // 움직임 줄이기 설정이면 처음부터 자동 넘김 없이 (버튼으로 켤 수 있음).
  function hotRoll(sec) {
    let data;
    try { data = JSON.parse(sec.querySelector("[data-hot-json]").textContent); } catch (e) { return; }
    if (!data || !data.length) return;
    const $ = k => sec.querySelector("[data-hot-" + k + "]");
    const btns = [...sec.querySelectorAll("[data-hot-i]")], auto = $("auto"), roll = $("name").parentElement;
    const DWELL = 4200;
    let i = 0, timer = null, seen = false, hover = false, paused = DJ.calm;
    const pct = v => v == null ? "-" : (v > 0.05 ? "+" : "") + v.toFixed(1) + "%";
    const won = v => Math.round(v).toLocaleString("ko-KR");
    // 숫자 굴리기: 지금 값에서 새 값까지 (도중에 또 바뀌면 새 값으로 이어서)
    function tween(node, to, fmt) {
      const from = node._v == null ? to : node._v;
      node._v = to;
      if (to == null || DJ.calm || from === to) { node.textContent = fmt(to); return; }
      const t0 = performance.now(), dur = 650;
      const step = now => {
        if (node._v !== to) return;
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        node.textContent = fmt(k < 1 ? from + (to - from) * e : to);
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }
    function swapName(t) {
      const put = () => { $("name").textContent = t.d; $("j").textContent = t.j; };
      if (DJ.calm) { put(); return; }
      roll.classList.add("out");
      setTimeout(() => {
        put();
        roll.classList.remove("out"); roll.classList.add("in");
        requestAnimationFrame(() => requestAnimationFrame(() => roll.classList.remove("in")));
      }, 200);
    }
    const running = () => !paused && !hover && seen && data.length > 1;
    function arm() {
      clearTimeout(timer);
      sec.classList.remove("run"); void sec.offsetWidth;   // 진행 막대를 처음부터
      if (running()) { sec.classList.add("run"); timer = setTimeout(() => show((i + 1) % data.length), DWELL); }
    }
    function paintAuto() {
      if (!auto) return;
      auto.textContent = paused ? "▶ 자동으로 넘기기" : "❚❚ 멈춤";
      auto.setAttribute("aria-pressed", paused ? "false" : "true");
    }
    function show(k) {
      i = k;
      const t = data[k];
      btns.forEach((b, n) => b.setAttribute("aria-pressed", n === k ? "true" : "false"));
      swapName(t);
      $("rank").textContent = "온도 " + (k + 1) + "위";
      $("gu").textContent = t.gu || "";
      tween($("t"), t.t, v => Math.round(v));
      $("bar").style.width = t.t + "%";
      const c = $("c");
      tween(c, t.c, pct);
      c.classList.toggle("pos", t.c > 0); c.classList.toggle("neg", t.c < 0);
      tween($("h"), t.h, v => won(v) + "곳");
      tween($("n3"), t.n3, v => won(v) + "건");
      $("v").textContent = t.v ? "평소의 " + t.v : "최근 3개월";
      const best = $("best");
      best.hidden = !t.b;
      if (t.b) {
        best.href = ROOT + "apt/" + t.b.s + ".html";
        const g = $("bg"); g.className = "grade g-" + t.b.g; g.textContent = t.b.g;
        $("bn").textContent = t.b.n;
        tween($("bi"), t.b.i, v => Math.round(v) + "점");
      }
      arm();
    }
    // 처음 값 기억 (첫 동네는 서버에서 그려 둠)
    const t0 = data[0];
    $("t")._v = t0.t; $("c")._v = t0.c; $("h")._v = t0.h; $("n3")._v = t0.n3;
    if (t0.b) $("bi")._v = t0.b.i;
    if ((t0.c || 0) > 0) $("c").classList.add("pos"); else if ((t0.c || 0) < 0) $("c").classList.add("neg");
    btns.forEach((b, n) => b.addEventListener("click", () => { paused = true; paintAuto(); show(n); }));
    if (auto && data.length > 1) {
      auto.hidden = false; paintAuto();
      auto.addEventListener("click", () => { paused = !paused; paintAuto(); if (!paused) show((i + 1) % data.length); else arm(); });
    }
    const grid = sec.querySelector(".it-live-grid");
    const hold = on => { hover = on; sec.classList.toggle("hold", on); if (!on) arm(); else clearTimeout(timer); };
    grid.addEventListener("mouseenter", () => hold(true));
    grid.addEventListener("mouseleave", () => hold(false));
    grid.addEventListener("focusin", () => hold(true));
    grid.addEventListener("focusout", e => { if (!grid.contains(e.relatedTarget)) hold(false); });
    if ("IntersectionObserver" in window)
      new IntersectionObserver(es => es.forEach(e => { seen = e.isIntersecting; arm(); }), { threshold: 0.35 }).observe(sec);
  }
  // 공유받아 들어온 사람에게 (주소에 from=share): 무엇을 받았는지, 이 사이트가 무엇인지 한 줄과 바로 해 볼 일.
  // 처음 온 사람도 '이게 뭐지?' 하지 않고 써 보고 싶게. 한 번 보이면 주소에서 from 을 지워 새로 고쳐도 다시 뜨지 않음
  const FROM = new URLSearchParams(location.search).get("from");
  function welcome() {
    if (FROM !== "share") return;
    const q = new URLSearchParams(location.search);
    q.delete("from");
    history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + location.hash);
    const main = document.querySelector("main"), page = document.body.dataset.page, region = document.body.dataset.region || "";
    if (!main || page === "course" || page === "share") return;   // 받은 코스·함께 보기 화면은 따로
    const KIND = {
      apt: ["공유받은 단지 카드예요", `${region} 아파트의 실거래가와 입지, 가격 흐름을 정리한 S~D 등급 카드예요. 관심 단지에 저장해 두면 임장 코스로 묶어 볼 수 있어요.`],
      compare: ["공유받은 단지 비교예요", "항목별로 상대적으로 유리한 값에 표시돼요. 단지를 바꾸거나 추가해 직접 비교해 보세요."],
    };
    const [title, sub] = KIND[page] || [`집감에 오신 걸 환영해요`, `${region} 아파트의 실거래가와 입지, 가격 흐름을 S~D 등급 카드로 정리했어요.`];
    const box = el("aside", "welcome");
    box.setAttribute("aria-label", "처음 오셨나요");
    const mark = el("span", "welcome-mark", "D");
    mark.setAttribute("aria-hidden", "true");
    const txt = el("div", "welcome-t");
    txt.append(el("b", "", title), el("span", "", sub));
    const acts = el("div", "welcome-acts");
    const fav = page === "apt" && document.querySelector("[data-fav]");
    if (fav && fav.getAttribute("aria-pressed") !== "true") {
      const b = el("button", "btn primary sm", "관심 단지에 담기");
      b.type = "button";
      b.addEventListener("click", () => {
        fav.click();
        if (fav.getAttribute("aria-pressed") !== "true") return;   // 로그인 안내만 열린 경우에는 저장 완료로 표시하지 않음
        b.textContent = "담았어요 ✓"; b.disabled = true;
      });
      acts.append(b);
    }
    const intro = el("a", "btn sm", "집감 살펴보기");
    intro.href = (window.DJ_ROOT || "") + "intro.html";
    acts.append(intro);
    if (acts.children.length < 2) {   // 단추는 둘까지 (담기가 없으면 찾기)
      const find = el("button", "btn ghost sm", "우리 단지 찾기");
      find.type = "button";
      find.addEventListener("click", () => { const h = document.querySelector("[data-hs-open]"); if (h) h.click(); });
      acts.append(find);
    }
    const x = el("button", "welcome-x", "×");
    x.type = "button"; x.setAttribute("aria-label", "닫기");
    x.addEventListener("click", () => box.remove());
    box.append(mark, txt, acts, x);
    main.prepend(box);
  }

  // 단지 화면 아래 고정 버튼(휴대폰): 위쪽 '임장 코스에 넣기'(위치 정보가 없으면 '관심')를 대신 눌러 줌. 상태 글자만 따라 바꾸고 저장은 원래 버튼이 함
  function aptCta() {
    const bar = document.querySelector("[data-apt-cta]");
    if (!bar) return;
    const inline = document.querySelector("[data-apt-cta-inline]");
    const src = document.querySelector("[data-course-add]"), isCourse = !!src, base = src || document.querySelector("[data-fav]");
    if (!base) return;
    const btns = [bar.querySelector("[data-apt-cta-btn]"), inline].filter(Boolean);
    const paint = () => {
      const on = base.getAttribute("aria-pressed") === "true";
      const label = isCourse ? (on ? "임장 코스에 있어요" : "임장 코스에 넣기") : (on ? "관심 단지예요" : "관심 단지에 담기");
      btns.forEach(b => {
        b.querySelector("[data-apt-cta-t]").textContent = label;
        b.classList.toggle("done", on); b.setAttribute("aria-pressed", String(on));
        const mark = b.querySelector(".apt-cta-plus"); if (mark) mark.textContent = on ? "✓" : "＋";   // 담긴 뒤에는 + 대신 ✓
      });
    };
    btns.forEach(b => b.addEventListener("click", () => { const was = base.getAttribute("aria-pressed") === "true"; base.click(); setTimeout(paint, 60); setTimeout(paint, 400); if (!was) setTimeout(() => { if (base.getAttribute("aria-pressed") === "true") btns.forEach(x => DJ.popOnce(x.querySelector(".apt-cta-plus"))); }, 70); }));   // 담기가 실제로 확인된 뒤에만 ✓ 가 톡
    new MutationObserver(paint).observe(base, { attributes: true, attributeFilter: ["aria-pressed", "class"] });
    document.addEventListener("dj:course", paint);
    paint(); bar.hidden = false; if (inline) inline.hidden = false;
    // 카드 아래의 같은 버튼이 하단 메뉴 위에 온전히(95% 이상) 보이는 동안은 아래 고정 버튼이 비켜 줌(둘이 겹쳐 보이지 않게).
    // 지나가면 고정 버튼이 나타나므로 어느 화면 크기에서도 이 행동이 늘 보입니다. 하단 메뉴 높이는 실제로 잼(고정 숫자 아님)
    if (inline && "IntersectionObserver" in window) {
      const tabH = Math.ceil((document.querySelector(".tabbar") || { getBoundingClientRect: () => ({ height: 64 }) }).getBoundingClientRect().height) || 64;
      new IntersectionObserver(es => es.forEach(e => bar.classList.toggle("off", e.intersectionRatio >= 0.95)), { rootMargin: `0px 0px -${tabH}px 0px`, threshold: [0, 0.95, 1] }).observe(inline);
      // 본문 버튼이 하단 메뉴 위에 95%까지 올라오기 전(메뉴 뒤에 걸쳐 고정 버튼과 둘로 보임)에는 본문 쪽만 투명(자리 그대로). 고정 버튼과 같은 기준(rootMargin·threshold)이라 둘이 함께 바뀜
      new IntersectionObserver(es => es.forEach(e => inline.classList.toggle("peek", e.intersectionRatio < 0.95)), { rootMargin: `0px 0px -${tabH}px 0px`, threshold: [0, 0.95, 1] }).observe(inline);
    }
  }

  // 단지 페이지 위쪽 '임장 코스에 넣기' (누르면 넣고, 다시 누르면 빼기). 현장 모드에서 넣거나 빼도 같이 바뀜
  function courseButton() {
    const b = document.querySelector("[data-course-add]");
    if (!b) return;
    const slug = b.dataset.courseAdd;
    const paint = () => DJ.data().then(d => {
      const { stops } = DJ.courseStops(d), on = stops.some(x => x.s === slug);
      b.setAttribute("aria-pressed", String(on));
      b.title = on ? `임장 코스에 있어요 (${stops.length}곳) · 누르면 빼기` : "임장 코스에 넣기";
      b.setAttribute("aria-label", b.title);
      const label = b.querySelector("[data-action-label]");
      if (label) label.textContent = on ? "코스에 있음" : "코스";
    });
    b.addEventListener("click", () => {
      if (DJ.askLogin("임장 코스")) return;
      if (b.getAttribute("aria-pressed") === "true") {
        DJ.removeFromCourse(slug);
        DJ.toast("임장 코스에서 뺐어요", "관심 단지에서는 빠지지 않아요");
      } else if (DJ.addToCourse([slug]) < 0) {
        DJ.toast("임장 코스가 꽉 찼어요", "하루에 둘러보기 알맞은 8곳까지 추가할 수 있어요. 관심 화면의 코스에서 한 곳을 빼 주세요");
        return;
      } else DJ.toast("임장 코스에 넣었어요", "가까운 순서로 정리했어요. 현장 모드에서 다음 단지로 바로 넘어갈 수 있어요", 0, { href: (window.DJ_ROOT || "") + "my.html#course", label: "코스 보기" });
      paint();
      document.dispatchEvent(new CustomEvent("dj:course"));
    });
    document.addEventListener("dj:course", paint);
    paint();
  }

  // 진행 중인 임장 프로젝트: project-store.js 와 같은 검사(버전 1, 올바른 id·이름·지역·후보)를 통과한 것만. 잠긴 기록(계정 전환 중)이면 없음
  DJ.activeProject = function () {
    if (DJ.locked()) return null;
    const region = document.body.dataset.region;
    const ok = p => p && p.version === 1 && /^[a-z0-9-]{1,64}$/.test(p.id) && typeof p.name === "string" && p.name.trim() && p.region === region && Array.isArray(p.slugs);
    return DJ.records.keys().filter(k => k.startsWith("project:")).map(k => load(k, null))
      .filter(p => ok(p) && !p.archived && p.slugs.length)
      .sort((a, b) => (Number(b.updated) || 0) - (Number(a.updated) || 0))[0] || null;
  };
  // 첫 화면 입구 세 개: 찾기 / 비교 / 임장. 기록이 있으면 같은 자리에서 '바로 이어서'로 바뀝니다 (없으면 기본 문구 그대로, 자동 이동 없음)
  function gates() {
    const box = document.querySelector("[data-gates]");
    if (!box) return;
    const pj = DJ.activeProject();   // 진행 중인 임장 프로젝트(이 지역, 보관 안 한 것 중 가장 최근에 손댄 것)
    const v = box.querySelector("[data-gate-visit]");
    if (pj && v) {
      v.querySelector("[data-gv-k]").textContent = "이어하기";
      const h = v.querySelector("[data-gv-h]"); h.replaceChildren("하던 집 찾기,", el("br"), "이어서 볼까요?");
      // 실제 기록으로 확인되는 것만: 후보 수, 이 프로젝트 후보 중 방문 기록이 있는 단지 수. 다음 행동은 그 숫자에서만 정함(비교 여부는 기록이 없어 말하지 않음)
      const n = pj.slugs.length, region = document.body.dataset.region;
      const went = window.DJVisitLog ? new Set(DJVisitLog.list({ region, projectId: pj.id }).map(x => x.slug).filter(x => pj.slugs.includes(x))).size : 0;
      const next = n < 2 ? "다음: 후보 더 담기" : went === 0 ? "다음: 비교하거나 가 볼 순서 정하기" : went < n ? `다음: 안 가 본 후보 ${n - went}곳 둘러보기` : "다음: 기록을 보며 다시 비교";
      v.querySelector("[data-gv-desc]").replaceChildren(el("span", "", `${pj.name} · 후보 ${n}곳${went ? ` · 다녀온 ${went}곳` : ""}`), el("br"), el("span", "gv-next", next));
      v.classList.add("gate-live");   // 휴대폰에서도 어떤 프로젝트인지 보이게
      box.querySelector(".gate-main")?.classList.remove("gate-main"); v.classList.add("gate-main");   // 다시 온 사람의 주 행동은 '이어서 하기'
      v.querySelector("[data-gv-label]").textContent = "이어서 하기";
    }
    // E1 홈 큰 카드: 진행 중인 프로젝트가 있으면 그 이름·후보 수·다녀온 수(실제 기록)로, 없으면 시작 문구 그대로
    const hh = document.querySelector("[data-hm-hero]");
    if (pj && hh) {
      const n = pj.slugs.length, region = document.body.dataset.region;
      const went = window.DJVisitLog ? new Set(DJVisitLog.list({ region, projectId: pj.id }).map(x => x.slug).filter(x => pj.slugs.includes(x))).size : 0;
      hh.querySelector("[data-hm-k]").textContent = "주말 임장 이어하기";
      hh.querySelector("[data-hm-h]").replaceChildren(`이번 주말, 집 ${n}곳을`, el("br"), "직접 살펴보세요.");
      hh.querySelector("[data-hm-small]").textContent = `${pj.name} · 후보 ${n}곳${went ? ` · 다녀온 ${went}곳` : ""}`;
      hh.querySelector("[data-hm-btn-t]").textContent = "임장 준비 이어가기";
    }
    const favs = DJ.favs();
    const c = box.querySelector("[data-gate-compare]");
    if (!c || !favs.length) return;
    DJ.data().then(d => {
      const mine = favs.filter(s => d.bySlug[s]).slice(0, 4);
      if (!mine.length) return;
      if (mine.length >= 2) {
        c.querySelector("[data-gc-btn]").href = ROOT + "compare.html?s=" + mine.map(encodeURIComponent).join(",");
        c.querySelector("[data-gc-label]").textContent = `관심 ${mine.length}곳 비교`;
        c.querySelector("[data-gc-desc]").textContent = "저장해 둔 단지를 같은 기준으로 나란히 봅니다.";
      } else c.querySelector("[data-gc-desc]").textContent = "한 곳만 더 담으면 바로 비교할 수 있어요.";
    }).catch(() => {});
  }

  // 첫 화면 '이어서': 다시 온 사람이 하던 임장 준비(관심 단지·새 소식·코스·마지막에 본 단지)로 바로
  // 줄이 보일지는 저장된 기록만으로 바로 알 수 있으니 단지 자료를 기다리지 않고 먼저 보여 줌(자료가 늦게 도착하며 아래 입구 카드를 밀어내던 흔들림 방지).
  // 단지 이름이 필요한 칩(코스·마지막에 본 단지)만 자료가 오면 뒤에 붙임. 줄 높이는 .resume 의 min-height 가 미리 잡아 둠
  function resume() {
    const box = document.querySelector("[data-resume]");
    if (!box) return;
    const favs = DJ.favs(), rec = DJ.recent(), news = favs.length ? load("watchN", 0) : 0;
    if (!favs.length && !rec.length) return;
    const chip = (href, icon, text, cls) => {
      const a = el("a", "resume-chip" + (cls ? " " + cls : ""));
      a.href = ROOT + href;
      a.innerHTML = `<svg class="ic" aria-hidden="true"><use href="#${icon}"/></svg>`;
      a.append(el("span", "", text));
      box.append(a);
    };
    box.append(el("span", "resume-k", "이어서"));
    if (news) chip("my.html#news", "i-bell", `새 소식 ${news}곳`, "hot");
    if (favs.length) chip("my.html#my-favs", "i-star", `관심 단지 ${favs.length}곳`);
    box.hidden = false;
    DJ.data().then(d => {
      const n = DJ.courseStops(d).stops.length;
      if (n >= 2) chip("my.html#course", "i-route", `임장 코스 ${n}곳`);
      const last = rec.map(r => d.bySlug[r.s]).find(Boolean);
      if (last) chip("apt/" + last.s + ".html", "i-clock", last.n);
    });
  }

  // ---------- 앱처럼 쓰기 (서비스 워커, 홈 화면에 추가) ----------
  // 현장에서 데이터가 약해도 관심 단지·임장 코스 단지 화면과 현장 모드가 열리도록, 그 화면들을 미리 저장해 둡니다.
  function pwa() {
    // 맨 앞 지역 고르기 화면(jipgam.kr)이 '지난번에 본 지역'을 먼저 보여 주도록 지금 지역과 첫 화면 주소를 기억
    try {
      const rg = document.body.dataset.region;
      if (rg && !window.DJ_LANDING) localStorage.setItem("dj-last-region", JSON.stringify({ name: rg, url: new URL(ROOT || "./", location.href).pathname }));
    } catch (e) {}
    if (!("serviceWorker" in navigator) || !(location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) return;
    navigator.serviceWorker.register(ROOT + "sw.js").then(() => navigator.serviceWorker.ready).then(reg => {
      if (DJ.locked()) return;
      const slugs = new Set(DJ.favs());
      DJ.records.keys().filter(k => k.startsWith("visit:")).forEach(k => slugs.add(k.slice(6)));
      const course = load("course", {});
      (Array.isArray(course.list) ? course.list : []).forEach(s => slugs.add(s));
      const urls = [...slugs].map(s => new URL(ROOT + "apt/" + s + ".html", location.href).href);
      if (urls.length && reg.active) reg.active.postMessage({ type: "precache", urls });
    }).catch(() => {});
    // 홈 화면에 추가: 안드로이드·PC 크롬은 버튼으로 바로, 아이폰 사파리는 공유 → '홈 화면에 추가' 안내
    const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
    if (standalone) return;
    let ask = null;
    addEventListener("beforeinstallprompt", e => {
      e.preventDefault(); ask = e;
      document.querySelectorAll("[data-install]").forEach(box => { box.hidden = false; box.querySelector("[data-install-ios]").hidden = true; });
    });
    if (/iphone|ipad|ipod/i.test(navigator.userAgent) && /safari/i.test(navigator.userAgent) && !/crios|fxios|kakaotalk|naver|instagram/i.test(navigator.userAgent))
      document.querySelectorAll("[data-install]").forEach(box => { box.hidden = false; box.querySelector("[data-install-btn]").hidden = true; });
    document.querySelectorAll("[data-install-btn]").forEach(b => b.addEventListener("click", () => {
      if (!ask) return;
      ask.prompt();
      ask.userChoice.finally(() => { ask = null; document.querySelectorAll("[data-install]").forEach(box => { box.hidden = true; }); });
    }));
  }

  // 입구 카드와 '이어서' 줄은 저장된 기록만 있으면 정해지므로, 그 자리가 이미 화면 문서에 있으면 로딩이 다 끝나길 기다리지 않고 바로 맞춤
  // (문서 로딩이 끝난 뒤에 바꾸면 첫 화면이 그려진 다음 카드가 커졌다 줄며 아래가 밀림). 한 번만 실행
  let entriesDone = false;
  const entries = () => { if (entriesDone) return; entriesDone = true; gates(); resume(); };
  if (document.querySelector("[data-gates]") && document.querySelector("[data-resume]")) entries();
  document.addEventListener("DOMContentLoaded", () => {
    pwa();
    welcome();
    courseButton();
    aptCta();
    entries();
    regionPicker();
    recentDock();
    document.querySelectorAll("[data-hot]").forEach(hotRoll);
    DJ.paintFavCount();
    document.querySelectorAll("nav[data-spy]").forEach(scrollSpy);
    themeLists();
    stationSort();
    stationJump();
    stationFocus();
    headerSearch();
    document.querySelectorAll("table[data-trades]").forEach(tradeTable);
    DJ.onView(document.querySelectorAll("[data-reveal]"), e => e.classList.add("in"));
    DJ.onView(document.querySelectorAll("[data-count]"), e => DJ.countUp(e, e.closest(".stat-strip") ? 400 : undefined));   // 홈 통계 줄은 400ms(움직임 상한). 다른 곳의 숫자 올라가기는 기존 속도 그대로
    document.querySelectorAll("[data-rail]").forEach(rail);
    document.querySelectorAll("[data-clamp]").forEach(clamp);
  });

  // 한 번에 하나만 고르는 칩·세그먼트 버튼은 '고른 상태'를 화면 읽기 도구(aria-pressed)에도 알립니다.
  // 화면마다 클릭 처리는 'active' 클래스만 바꾸므로, 클래스가 바뀔 때 한 곳에서 맞춥니다(처리 코드를 일일이 고치지 않음).
  // 같은 묶음 안에 'active' 가 하나라도 있는 묶음만 대상입니다: '+ 단지 추가'처럼 누르면 행동하는 칩은 건드리지 않고, role=tab 은 aria-selected 를 이미 씁니다.
  document.addEventListener("DOMContentLoaded", () => {
    const BTN = "button.chip, button.seg-btn";
    const sync = group => {
      const btns = [...group.children].filter(b => b.matches && b.matches(BTN) && b.getAttribute("role") !== "tab");
      if (!btns.some(b => b.classList.contains("active"))) return;
      btns.forEach(b => b.setAttribute("aria-pressed", b.classList.contains("active") ? "true" : "false"));
    };
    document.querySelectorAll(BTN).forEach(b => b.parentElement && sync(b.parentElement));
    new MutationObserver(list => {
      const seen = new Set();
      list.forEach(m => { const t = m.target; if (t.nodeType === 1 && t.matches(BTN) && t.parentElement && !seen.has(t.parentElement)) { seen.add(t.parentElement); sync(t.parentElement); } });
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["class"] });
  });
})();
