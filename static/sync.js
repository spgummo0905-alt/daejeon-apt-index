// 카카오 로그인과 기록 이어 보기 (설정했을 때만 실리는 파일).
// 현장에서 휴대폰으로 적은 호가·메모·체크를 집에서 PC로 이어 정리할 수 있게, 이 기기의 기록(djdex:…)을
// 카카오 계정에 저장하고 다른 기기의 새 기록을 받아 옵니다.
// - 저장소는 Supabase: 로그인 확인과 user_kv 표 (scripts/supabase_setup.sql). 사이트에는 공개용 키만 들어가고,
//   표는 '본인 줄만 읽기' 규칙과 sync_put 함수로만 씁니다.
// - 기록마다 고친 시각(djdex-t, app.js 가 적음)을 견줘 더 새 것을 남깁니다. 이 기기를 처음 이을 때만
//   관심 단지·최근 본 단지처럼 목록인 기록은 두 쪽을 합칩니다.
// - 로그인하지 않으면 지금처럼 이 기기에만 남고, 사이트는 그대로 동작합니다.
(function () {
  const C = window.DJ_SB;
  if (!C || !C.url || !C.key || !window.fetch || !window.crypto || !crypto.subtle) return;
  const { el } = DJ;
  const API = C.url.replace(/\/+$/, "");
  const R = DJ.records, AUTH = "djdex-auth", PKCE = "djdex-pkce";
  const ls = {
    get(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 저장 불가 */ } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* 저장 불가 */ } },
  };
  const ss = {
    get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) { /* 저장 불가 */ } },
    del(k) { try { sessionStorage.removeItem(k); } catch (e) { /* 저장 불가 */ } },
  };
  const a0 = ls.get(AUTH, null);
  const S = DJ.sync = { user: a0 && a0.user, state: a0 ? "saved" : "", at: 0 };

  // ---------- Supabase 부르기 ----------
  async function call(path, opt, token) {
    const o = opt || {}, h = { apikey: C.key };
    if (o.body !== undefined) h["Content-Type"] = "application/json";
    if (token) h.Authorization = "Bearer " + token;
    const r = await fetch(API + path, { method: o.method || "GET", headers: h, keepalive: !!o.keepalive,
      body: o.body !== undefined ? JSON.stringify(o.body) : undefined });
    const txt = await r.text();
    let d = null;
    try { d = txt ? JSON.parse(txt) : null; } catch (e) { /* 본문 없음 */ }
    if (!r.ok) {
      const err = new Error((d && (d.error_description || d.msg || d.message || d.error)) || "HTTP " + r.status);
      err.status = r.status;
      throw err;
    }
    return d;
  }
  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const https = u => String(u || "").replace(/^http:\/\//, "https://");

  // 로그인 응답을 이 기기에 둡니다 (토큰과 보여 줄 이름·사진만)
  function keep(s) {
    const prev = ls.get(AUTH, null), u = s.user, md = (u && u.user_metadata) || {};
    const a = {
      at: s.access_token, rt: s.refresh_token,
      exp: s.expires_at || Math.floor(Date.now() / 1000) + (s.expires_in || 3600),
      user: u ? { id: u.id, name: md.name || md.full_name || md.nickname || md.preferred_username || md.user_name || "카카오 회원",
        img: https(md.avatar_url || md.picture) } : prev && prev.user,
    };
    ls.set(AUTH, a);
    R.activate(a.user && a.user.id);
    S.user = a.user;
    return a;
  }
  let refreshing = null;
  async function token() {
    const a = ls.get(AUTH, null);
    if (!a) return null;
    if (!R.current() || !S.user || a.user.id !== S.user.id || R.user !== S.user.id) throw new Error("계정이 변경됐어요. 화면을 다시 열어 주세요.");
    if (a.exp * 1000 - Date.now() > 60000) return a.at;
    if (!refreshing) {
      refreshing = call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: a.rt } })
        .then(s => { if (ls.get(AUTH, null)?.rt !== a.rt) throw new Error("계정이 변경됐어요"); return keep(s).at; })
        .catch(e => { if ((e.status === 400 || e.status === 401) && ls.get(AUTH, null)?.rt === a.rt) forget(); throw e; })
        .finally(() => { refreshing = null; });
    }
    return refreshing;
  }
  // 공유 링크·현장 사진에서 같이 씀 (prefs.js, field.js, share.js)
  DJ.sb = { call, token };
  DJ.photoUrl = path => API + "/storage/v1/object/public/photos/" + String(path).split("/").map(encodeURIComponent).join("/");
  // 현장 사진 올리기·지우기 (본인 폴더 <id>/<단지>/ 에만, Storage 규칙이 막음)
  DJ.photoPut = async function (slug, blob) {
    const at = await token();
    if (!at || !S.user) throw new Error("로그인이 필요해요");
    const rnd = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, "0")).join("");   // 96비트: 주소를 추측할 수 없게
    const path = `${S.user.id}/${slug}/${rnd}.jpg`;
    const r = await fetch(API + "/storage/v1/object/photos/" + path, { method: "POST", body: blob,
      headers: { apikey: C.key, Authorization: "Bearer " + at, "Content-Type": "image/jpeg", "x-upsert": "false" } });
    if (!r.ok) { const e = new Error((await r.text()).slice(0, 120) || "HTTP " + r.status); e.status = r.status; throw e; }
    return path;
  };
  DJ.photoDel = async function (paths) {
    const at = await token();
    if (!at || !paths.length) return;
    const r = await fetch(API + "/storage/v1/object/photos", { method: "DELETE", body: JSON.stringify({ prefixes: paths }),
      headers: { apikey: C.key, Authorization: "Bearer " + at, "Content-Type": "application/json" } });
    if (!r.ok) { const e = new Error("사진을 지우지 못했어요 (HTTP " + r.status + ")"); e.status = r.status; throw e; }
  };
  // 사진 보여 주기 (field.js, my.js, prefs.js): 지금은 공개 주소 그대로. 저장소를 비공개로 옮긴 뒤에는(docs/사진-저장소-감사.md)
  // 공개 주소가 안 열리므로, 본인 폴더 사진에 한해 로그인 토큰으로 받은 임시 주소(1시간)로 한 번만 다시 시도합니다.
  // 다른 사람이 공유한 사진(share.js)은 임시 주소를 만들 수 없어 이 경로를 쓰지 않습니다.
  DJ.photoSigned = async function (path) {
    const at = await token();
    if (!at || !S.user || !String(path).startsWith(S.user.id + "/")) return null;
    const r = await fetch(API + "/storage/v1/object/sign/photos/" + String(path).split("/").map(encodeURIComponent).join("/"),
      { method: "POST", body: JSON.stringify({ expiresIn: 3600 }), headers: { apikey: C.key, Authorization: "Bearer " + at, "Content-Type": "application/json" } });
    if (!r.ok) return null;
    const d = await r.json().catch(() => null);
    const u = d && (d.signedURL || d.signedUrl);
    return u ? API + "/storage/v1" + (u.startsWith("/storage/v1") ? u.slice(11) : u) : null;
  };
  DJ.photoSet = function (img, path) {
    img.src = DJ.photoUrl(path);
    img.addEventListener("error", async () => {
      if (img.dataset.signed) return;
      img.dataset.signed = "1";
      try {
        const u = await DJ.photoSigned(path);
        if (!u) return;
        img.src = u;
        const a = img.parentElement;
        if (a && a.tagName === "A") a.href = u;
      } catch (e) { /* 연결이 없으면 그대로 */ }
    }, { once: true });
  };
  // 이 계정의 모든 현장 사진 경로 (임장 노트 기록에서)
  const allPhotos = () => localKeys().filter(k => k.startsWith("visit:")).flatMap(k => ((getLocal(k) || {}).p || []).map(x => x[0]));

  function forget() {
    ls.del(AUTH); ss.del(MEM);
    R.activate(null);
    S.user = null; S.state = "";
    paint();
    location.reload();
  }

  // ---------- 회원 등급과 사이트 설정 (관리자 화면에서 정함, scripts/supabase_setup.sql) ----------
  // 아직 데이터베이스에 표·함수가 없으면 조용히 넘어가고 사이트는 지금처럼 동작합니다.
  const SET = "djdex-settings", MEM = "djdex-member", NOTE_X = "djdex-notice-x";
  const fresh = (k, ms) => { try { const c = JSON.parse(ss.get(k) || "null"); return c && Date.now() - c.t < ms ? c.v : null; } catch (e) { return null; } };
  // 내 역할·등급 (이 탭에 10분 기억). 운영자·관리자·스태프에게만 계정 창에 '관리자' 바로가기
  async function loadMember() {
    if (!S.user) { DJ.member = null; paintMember(); return; }
    let v = fresh(MEM, 600000);
    if (!v || v.id !== S.user.id) {
      try { v = await call("/rest/v1/rpc/my_member", { method: "POST", body: {} }, await token()); } catch (e) { return; }
      ss.set(MEM, JSON.stringify({ t: Date.now(), v }));
    }
    if (!S.user || v.id !== S.user.id) return;
    DJ.member = v;
    paintMember();
    document.dispatchEvent(new CustomEvent("dj:member", { detail: v }));
  }
  function paintMember() {
    const m = DJ.member, staff = !!m && ["owner", "admin", "staff"].includes(m.role);
    document.querySelectorAll("[data-admin-link]").forEach(a => { a.hidden = !staff; });
    document.querySelectorAll("[data-member-plan]").forEach(x => {
      x.textContent = m ? `${m.plan_name || "기본"} 등급` + (m.until ? ` · ${new Date(m.until).toLocaleDateString("ko-KR")}까지` : "") : "";
    });
    document.querySelectorAll("[data-member-limit]").forEach(x => {
      const n = m && m.features && +m.features.photos;
      x.textContent = n ? `현장 사진 ${n.toLocaleString()}장까지 올릴 수 있어요` : "";
    });
  }
  // 공개 설정: 공지 띠와 기능 켜고 끄기 (이 탭에 5분 기억, 관리자가 저장하면 바로 새로)
  DJ.settings = fresh(SET, 86400000) || {};
  DJ.applySettings = async function (reload) {
    let v = reload ? null : fresh(SET, 300000);
    if (!v) {
      try { v = {}; (await call("/rest/v1/app_settings?select=key,value") || []).forEach(r => { v[r.key] = r.value; }); }
      catch (e) { return; }
      ss.set(SET, JSON.stringify({ t: Date.now(), v }));
    }
    DJ.settings = v;
    flags(v);
    notice(v.notice);
  };
  // 꺼 둔 기능은 data-feature 칸을 감춤 (style.css). 멤버십 안내는 켰을 때만 보임
  function flags(v) {
    const f = (v && v.features) || {}, h = document.documentElement.classList;
    h.toggle("off-photos", f.photos === false);
    h.toggle("off-share", f.share === false);
    h.toggle("on-membership", f.membership === true);
  }
  flags(DJ.settings);   // 기억해 둔 설정으로 먼저 (화면이 깜박이지 않게)
  function notice(n) {
    const old = document.querySelector(".notice-bar");
    if (old) old.remove();
    const main = document.querySelector("main");
    if (!n || !n.on || !n.text || !main) return;
    if (ls.get(NOTE_X, "") === n.text) return;   // 닫은 공지 (문구가 바뀌면 다시 보임)
    const bar = el("div", "notice-bar"), t = el(n.link ? "a" : "span", "notice-text", n.text);
    bar.setAttribute("role", "status");
    if (n.link && /^https:\/\//.test(n.link)) { t.href = n.link; t.rel = "noopener"; t.target = "_blank"; }
    const x = el("button", "notice-x", "×");
    x.type = "button"; x.setAttribute("aria-label", "공지 닫기");
    x.addEventListener("click", () => { ls.set(NOTE_X, n.text); bar.remove(); });
    bar.append(el("span", "notice-dot"), t, x);
    // 첫 소개 화면은 위쪽 그림이 머리글 밑까지 올라가 있어, 그림 안 첫 줄 위에
    const eb = document.querySelector(".it-hero .it-eyebrow");
    if (eb) eb.before(bar); else main.prepend(bar);
  }

  // ---------- 기록 고르기 ----------
  function localKeys() {
    return R.keys().filter(k => !DJ.LOCAL_ONLY.includes(k) && k !== "oid");
  }
  function getLocal(k) {
    return R.get(k, undefined);
  }
  function putLocal(k, v) {
    return R.put(k, v);
  }

  // 처음 이을 때 두 쪽을 합치는 기록 (나머지는 더 새 쪽)
  const uniq = (arr, by) => { const seen = new Set(); return arr.filter(x => { const k = by ? by(x) : x; if (k == null || seen.has(k)) return false; seen.add(k); return true; }); };
  const isObj = v => v && typeof v === "object" && !Array.isArray(v);
  // 방문 메모(visit:)와 내 표시(pick:)는 두 기기가 따로 고쳐도 한쪽이 사라지지 않게 합치는 규칙이 있음
  const joiner = k => JOIN[k] || (k.startsWith("visit:") ? [isObj, R.mergeVisit] : k.startsWith("pick:") ? [isObj, R.mergePicks] : null);
  const JOIN = {
    favs: [Array.isArray, (a, b) => uniq([...a, ...b])],
    recent: [Array.isArray, (a, b) => uniq([...a, ...b], x => x && x.s).slice(0, 30)],
    searches: [Array.isArray, (a, b) => uniq([...a, ...b], x => x && x.u).slice(0, 12)],
    days: [Array.isArray, (a, b) => uniq([...a, ...b]).sort().slice(-60)],
    acts: [isObj, (a, b) => { const o = Object.assign({}, b); Object.keys(a).forEach(k => { o[k] = Math.max(+a[k] || 0, +b[k] || 0); }); return o; }],
    album: [isObj, (a, b) => Object.assign({}, b, a)],
    badges: [isObj, (a, b) => Object.assign({}, b, a)],
    seen: [isObj, (a, b) => Object.assign({}, b, a)],
    watch: [isObj, (a, b) => Object.assign({}, b, a)],
  };

  // ---------- 보내기·받기 ----------
  // META = {uid: 이은 계정, since: 마지막으로 받은 서버 시각, sent: {기록: 보낸 고친 시각}}
  const meta = () => R.meta();
  const owns = () => S.user && R.current() && R.user === S.user.id;
  async function fetchAll(since, at) {
    const rows = [];
    for (let i = 0; i < 20; i++) {
      let q = "/rest/v1/user_kv?select=k,v,t,updated_at&order=updated_at.asc&limit=1000";
      if (since) q += "&updated_at=gt." + encodeURIComponent(since);
      const page = await call(q, null, at);
      rows.push(...page);
      if (page.length < 1000) break;
      since = page[page.length - 1].updated_at;
    }
    return rows;
  }
  let pushing = null;
  async function push(keepalive) {
    if (pushing) return pushing.then(() => push(keepalive));
    pushing = (async () => {
      const m = meta(), at = owns() && m && m.uid === S.user.id && await token();
      if (!at) return;
      const t = R.times(), items = [];
      localKeys().forEach(k => {
        const tk = t[k] || 1;
        if (m.sent[k] === tk) return;
        const v = getLocal(k);
        if (v !== undefined) items.push({ k, v, t: tk });
      });
      for (let i = 0; i < items.length; i += 100) {
        if (!owns()) throw new Error("계정이 변경됐어요");
        const part = items.slice(i, i + 100);
        await call("/rest/v1/rpc/sync_put", { method: "POST", body: { items: part }, keepalive }, at);
        const m2 = meta() || m;
        part.forEach(x => { m2.sent[x.k] = x.t; });
        if (owns() && !R.setMeta(m2)) throw new Error("기기 저장 공간이 부족해요");
      }
      S.at = Date.now();
    })().finally(() => { pushing = null; });
    return pushing;
  }
  // 같은 단지 메모를 두 기기가 따로 고친 경우: 더 새 쪽으로 덮어쓰면 다른 쪽이 사라지므로, 이 기기에 아직 못 보낸 수정이 있고
  // 서버의 것이 이 기기가 마지막으로 본 것과 다를 때만 두 쪽을 합쳐(R.mergeVisit, 처음 이을 때와 같은 규칙) 다시 보냅니다.
  // 그 밖의 기록은 건드리지 않고(받아오기도 하지 않음), 지운 체크·메모·사진이 되살아나지 않게 더 새 쪽을 그대로 받습니다.
  async function mergeConflicts() {
    const m = meta(), at = owns() && m && m.uid === S.user.id && await token();
    if (!at) return [];
    const t = R.times(), dirty = localKeys().filter(k => (k.startsWith("visit:") || k.startsWith("pick:")) && m.sent[k] !== (t[k] || 1) && isObj(getLocal(k)));
    if (!dirty.length) return [];
    const merged = [];
    for (let i = 0; i < dirty.length; i += 40) {
      const part = dirty.slice(i, i + 40);
      const rows = await call("/rest/v1/user_kv?select=k,v,t&k=in.(" + part.map(k => encodeURIComponent('"' + k + '"')).join(",") + ")", null, at);
      if (!owns()) throw new Error("계정이 변경됐어요");
      (rows || []).forEach(r => {
        if (!part.includes(r.k) || !isObj(r.v) || m.sent[r.k] === r.t) return;   // 서버 것이 이 기기가 마지막으로 본 것이면 충돌이 아님
        const mine = getLocal(r.k);
        if (JSON.stringify(mine) === JSON.stringify(r.v)) { t[r.k] = r.t; m.sent[r.k] = r.t; return; }
        const v = joiner(r.k)[1](mine, r.v);
        if (JSON.stringify(v) !== JSON.stringify(mine) && !putLocal(r.k, v)) throw new Error("기기 저장 공간이 부족해요");
        t[r.k] = Math.max(Date.now(), r.t + 1, (t[r.k] || 0) + 1); delete m.sent[r.k];   // 합친 것을 새 수정으로 보냄
        merged.push(r.k);
      });
    }
    R.setTimes(t); if (!R.setMeta(m)) throw new Error("기기 저장 공간이 부족해요");
    if (merged.length) {
      document.dispatchEvent(new CustomEvent("dj:merged", { detail: merged }));
      DJ.toast("다른 기기에서 고친 메모와 합쳤어요", "두 내용이 모두 남아 있어요. 필요 없는 줄은 지워도 돼요.", 8000);
    }
    return merged;
  }
  // 다른 기기에서 바뀐 기록을 받아 이 기기보다 새 것만 반영. 바뀐 기록 이름을 돌려줌
  async function pull() {
    const m = meta(), at = owns() && m && m.uid === S.user.id && await token();
    if (!at) return [];
    const rows = await fetchAll(m.since, at), t = R.times(), changed = [];
    if (!owns()) throw new Error("계정이 변경됐어요");
    rows.forEach(r => {
      if (r.updated_at > (m.since || "")) m.since = r.updated_at;
      if (r.k.startsWith("_") || DJ.LOCAL_ONLY.includes(r.k) || !((t[r.k] || 0) < r.t || getLocal(r.k) === undefined)) return;
      if (!putLocal(r.k, r.v)) throw new Error("기기 저장 공간이 부족해요");
      t[r.k] = r.t; m.sent[r.k] = r.t; changed.push(r.k);
    });
    R.setTimes(t); if (!R.setMeta(m)) throw new Error("기기 저장 공간이 부족해요");
    S.at = Date.now();
    return changed;
  }
  // 이 기기를 이 계정에 처음 이을 때: 계정의 기록을 모두 받아 이 기기 기록과 합친 뒤 보냅니다. 이 기기가 바뀌었으면 true
  async function link(user, bringGuest) {
    if (bringGuest && !R.put("_importGuest", true)) throw new Error("기기 저장 공간이 부족해요");
    const at = await token();
    const rows = await fetchAll("", at), t = R.times(), m = { uid: user.id, since: "", sent: {} };
    if (!owns() || S.user.id !== user.id) throw new Error("계정이 변경됐어요");
    const now = Date.now(), cloud = {};
    let changed = false;
    rows.forEach(r => { cloud[r.k] = r; if (r.updated_at > m.since) m.since = r.updated_at; });
    const keys = uniq([...localKeys(), ...Object.keys(cloud)]).filter(k => !k.startsWith("_") && k !== "oid" && !DJ.LOCAL_ONLY.includes(k));
    keys.forEach(k => {
      const r = cloud[k], mine = getLocal(k), tk = t[k] || 1;
      if (!r) { t[k] = tk; return; }                          // 이 기기에만 있음: 보냄
      const j = joiner(k);
      if (mine !== undefined && j && j[0](mine) && j[0](r.v)) {
        const v = j[1](mine, r.v);
        if (JSON.stringify(v) === JSON.stringify(r.v)) { t[k] = r.t; m.sent[k] = r.t; }
        else { t[k] = Math.max(now, r.t + 1); }               // 합친 것을 보냄
        if (JSON.stringify(v) !== JSON.stringify(mine)) { if (!putLocal(k, v)) throw new Error("기기 저장 공간이 부족해요"); changed = true; }
      } else if (mine === undefined || r.t >= tk) {
        if (JSON.stringify(mine) !== JSON.stringify(r.v)) { if (!putLocal(k, r.v)) throw new Error("기기 저장 공간이 부족해요"); changed = true; }
        t[k] = r.t; m.sent[k] = r.t;
      } else {
        t[k] = tk;                                            // 이 기기 것이 더 새것: 보냄
      }
    });
    const guest = bringGuest ? R.guest() : {};
    const projectCopies = new Map();
    Object.keys(guest).filter(k => !DJ.LOCAL_ONLY.includes(k) && k !== "oid")
      .sort((a, b) => Number(b.startsWith("project:")) - Number(a.startsWith("project:"))).forEach(k => {
      let v = guest[k], target = k;
      if (k.startsWith("visitlog:") && isObj(v) && projectCopies.has(v.projectId)) v = { ...v, projectId: projectCopies.get(v.projectId) };
      if (k.startsWith("pick:") && projectCopies.has(k.slice(5))) { const nid = projectCopies.get(k.slice(5)); target = "pick:" + nid; if (isObj(v)) v = { ...v, id: nid }; }   // 프로젝트가 사본으로 갈렸으면 내 표시도 새 번호를 따라감
      const mine = getLocal(target), j = joiner(target);
      if (mine !== undefined && j && j[0](mine) && j[0](v)) v = j[1](v, mine);
      else if (k === "course" && mine && v) v = Object.assign({}, mine, v, { list: uniq([...(v.list || []), ...(mine.list || [])]).slice(0, 8), auto: false });
      else if ((k.startsWith("project:") || k.startsWith("visitlog:")) && isObj(mine) && isObj(v)) {
        // 계정 백업을 비회원 상태로 수정한 뒤 로그인하면 같은 ID가 겹칠 수 있습니다.
        // 다른 내용은 별도 사본으로 보관합니다. 목적·후보를 합쳐 버리거나 한쪽을 지우지 않습니다.
        const stable = x => JSON.stringify(x, (_, value) => value && typeof value === "object" && !Array.isArray(value)
          ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);
        if (stable(mine) === stable(v)) return;
        const source = stable(v);
        const prefix = k.startsWith("project:") ? "project:" : "visitlog:", imported = v;
        let hash = 2166136261, hash2 = 5381;
        for (const ch of source) { hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619); hash2 = Math.imul(hash2, 33) ^ ch.charCodeAt(0); }
        const suffix = (hash >>> 0).toString(16) + (hash2 >>> 0).toString(16);
        let found = false;
        for (let i = 0; i < 100; i++) {
          const id = k.slice(prefix.length, prefix.length + 30) + "-copy-" + suffix + "-" + i;
          target = prefix + id; v = Object.assign({}, imported, { id });
          const existing = getLocal(target);
          if (existing === undefined || (isObj(existing) && stable(existing) === stable(v))) { found = true; break; }
        }
        if (!found) throw new Error("프로젝트 사본을 보관하지 못했어요");
      }
      else if (mine !== undefined) return; // 설정 등은 기존 계정 값을 유지
      if (k.startsWith("project:") && target !== k) projectCopies.set(k.slice(8), target.slice(8));
      if (!putLocal(target, v)) throw new Error("기기 저장 공간이 부족해요");
      t[target] = Math.max(now, t[target] + 1 || now); delete m.sent[target]; changed = true;
    });
    // 코스가 8곳을 넘으면 나머지 후보도 관심 단지에 남겨 다시 고를 수 있게 합니다.
    if (guest.course && Array.isArray(guest.course.list)) {
      const favs = uniq([...(getLocal("favs") || []), ...guest.course.list]);
      if (!putLocal("favs", favs)) throw new Error("기기 저장 공간이 부족해요");
      t.favs = Math.max(now, (t.favs || 0) + 1); delete m.sent.favs;
    }
    R.setTimes(t); if (!R.setMeta(m)) throw new Error("기기 저장 공간이 부족해요");
    await push();
    if (bringGuest && owns()) { R.clearGuest(guest); R.remove("_importGuest"); } // 전송 성공 전에는 원본 보존
    return changed;
  }

  // 받아 온 기록이 화면에 바로 보이게: 기록을 모아 보여 주는 화면은 한 번 새로 엽니다
  function applied(changed, hello) {
    if (hello) ss.set("djdex-hello", hello);
    if (DJ.applyPrefs && (changed.includes("prefs") || changed.includes("*"))) DJ.applyPrefs();   // 다른 기기의 면적 단위 등
    const page = document.body.dataset.page;
    const last = +ss.get("djdex-reload") || 0;
    if (DJ.hasVisitLogDraft?.()) return; // 현장에서 작성 중인 방문 기록을 새로고침으로 잃지 않게
    if (page === "projects") {
      window.dispatchEvent(new CustomEvent("dj:projects-updated")); return; // 검색 조건·선택·패널을 새로고침으로 잃지 않게
    }
    if ((hello || ["my", "cards", "me"].includes(page) || page === "projects") && Date.now() - last > 4000) {   // 연달아 새로 열지는 않게
      ss.set("djdex-reload", String(Date.now()));
      location.reload();
      return;
    }
    if (hello) { ss.del("djdex-hello"); welcome(hello); }
    if (changed.length) DJ.paintFavCount();
  }
  function welcome(name) {
    DJ.toast(`${name}님, 반가워요`, "이제 관심 단지와 임장 기록이 카카오 계정에 저장돼요.");
  }

  // ---------- 로그인·로그아웃·탈퇴 ----------
  DJ.login = async function () {
    const v = b64url(crypto.getRandomValues(new Uint8Array(32)));
    const ch = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
    const back = location.origin + (window.DJ_PATH || location.pathname) + location.search;
    ls.set(PKCE, { v, hash: location.hash || (document.body.dataset.page === "my" ? "#account" : "") });
    location.assign(`${API}/auth/v1/authorize?provider=${encodeURIComponent(C.provider || "kakao")}&redirect_to=${encodeURIComponent(back)}` +
      `&code_challenge=${ch}&code_challenge_method=s256`);
  };
  DJ.logout = async function (wipe) {
    if (S.linking) { DJ.toast("기록을 연결하고 있어요", "연결이 끝난 뒤 로그아웃해 주세요."); return; }
    S.linking = true;
    try { await push(); } catch (e) {
      if (wipe) {
        S.linking = false; setState("error");
        DJ.toast("아직 계정에 보내지 못한 기록이 있어요", "기기 기록은 지우지 않았어요. 연결 상태를 확인한 뒤 다시 시도해 주세요.");
        return;
      }
    }
    if (!owns()) { location.reload(); return; }
    const a = ls.get(AUTH, null);
    if (a) call("/auth/v1/logout?scope=local", { method: "POST", body: {} }, a.at).catch(() => {});
    if (wipe) {
      R.keys().forEach(k => R.remove(k)); R.remove("_times"); R.remove("_sync");
    }
    forget();
  };
  DJ.deleteAccount = async function () {
    if (S.linking) { DJ.toast("기록을 연결하고 있어요", "연결이 끝난 뒤 다시 시도해 주세요."); return; }
    if (!confirm("계정과 현장 사진, 공유 링크, 이 기기의 해당 계정 기록을 모두 지울까요?\n비회원 기록과 다른 계정의 기록은 유지됩니다.")) return;
    try {
      try { await pull(); } catch (e) { /* 받지 못해도 이 기기 기록으로 */ }
      const ph = allPhotos();
      for (let i = 0; i < ph.length; i += 100) await DJ.photoDel(ph.slice(i, i + 100));   // 사진부터 지움
      await call("/rest/v1/rpc/delete_me", { method: "POST", body: {} }, await token());
      if (!owns()) { location.reload(); return; }
      R.keys().forEach(k => R.remove(k)); R.remove("_times"); R.remove("_sync");
      forget();
    } catch (e) {
      DJ.toast("지우지 못했어요", "잠시 뒤 다시 해 주세요.");
    }
  };

  // ---------- 화면: 위쪽 계정 버튼, 관심 화면 계정 칸, 현장 모드 안내 ----------
  function face(box, u, big) {
    box.replaceChildren();
    if (u && u.img) {
      const img = el("img");
      img.src = u.img; img.alt = ""; img.referrerPolicy = "no-referrer";
      img.width = img.height = big ? 44 : 28;
      img.addEventListener("error", () => { img.replaceWith(el("span", "acct-ini", (u.name || "?").slice(0, 1))); });
      box.append(img);
    } else if (u) box.append(el("span", "acct-ini", (u.name || "?").slice(0, 1)));
  }
  const when = ts => { const d = new Date(ts); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
  function stateText() {
    if (S.state === "busy") return "저장하는 중…";
    if (S.state === "error") return "지금은 저장하지 못했어요. 이 기기에는 남아 있고, 연결되면 다시 저장해요.";
    return S.at ? `카카오 계정에 저장돼요 · 마지막 저장 ${when(S.at)}` : "카카오 계정에 저장돼요";
  }
  function setState(s) { S.state = s; paint(); document.dispatchEvent(new CustomEvent("dj:sync-state", { detail: s })); }   // 현장 모드 등이 저장 상태를 실제 결과로 보여 주도록
  let lastUid;
  function paint() {
    const u = S.user;
    document.querySelectorAll("[data-acct]").forEach(b => {
      b.classList.toggle("on", !!u);
      b.setAttribute("aria-label", u ? `${u.name}님 · 기록이 카카오 계정에 저장돼요` : "카카오 로그인 · 기록 이어 보기");
      b.title = u ? `${u.name}님` : "카카오 로그인";
      const ico = b.querySelector(".ic"), fc = b.querySelector("[data-acct-face]");
      if (ico) ico.toggleAttribute("hidden", !!u);
      if (fc) { fc.hidden = !u; face(fc, u, false); }
      b.classList.toggle("err", !!u && S.state === "error");
    });
    const box = document.querySelector("[data-account]");
    if (box) {
      box.querySelector("[data-acct-out]").hidden = !!u;
      box.querySelector("[data-acct-in]").hidden = !u;
      if (u) {
        face(box.querySelector("[data-acct-av]"), u, true);
        box.querySelector("[data-acct-name]").textContent = `${u.name}님의 기록`;
        const st = box.querySelector("[data-acct-state]");
        st.textContent = stateText();
        st.classList.toggle("bad", S.state === "error");
      }
    }
    // 위쪽 계정 창·인트로처럼 로그인 전후로 다른 걸 보여 주는 곳
    document.querySelectorAll("[data-when-out]").forEach(x => { x.hidden = !!u; });
    document.querySelectorAll("[data-when-in]").forEach(x => { x.hidden = !u; });
    if (u) {
      document.querySelectorAll("[data-user-name]").forEach(x => { x.textContent = `${u.name}님`; });
      document.querySelectorAll("[data-user-av]").forEach(x => face(x, u, true));
      document.querySelectorAll("[data-user-state]").forEach(x => { x.textContent = stateText(); x.classList.toggle("bad", S.state === "error"); });
    }
    const uid = u ? u.id : null;
    // 내 정보 '회원 번호' (문의하거나 권한을 받을 때)
    document.querySelectorAll("[data-member-id]").forEach(x => { x.textContent = u ? u.id : ""; });
    if (uid !== lastUid) {   // 로그인·로그아웃 때 한 번
      lastUid = uid;
      if (!u) DJ.member = null;
      paintMember();
      loadMember();
      document.dispatchEvent(new CustomEvent("dj:auth", { detail: u }));
    }
    document.querySelectorAll("[data-sync-note]").forEach(p => {
      p.textContent = u ? "기록은 내 계정에 연결됩니다. 저장 상태는 위쪽 계정 메뉴에서 확인하고, 관심 화면에서 코스와 임장 노트를 다시 볼 수 있어요."
        : "기록은 이 기기의 브라우저에 저장됩니다. 사이트 데이터를 지우면 사라질 수 있어요. 로그인해 계정에 보관하거나 내 설정에서 파일로 백업해 주세요.";
    });
    document.querySelectorAll("[data-storage-summary]").forEach(p => {
      p.textContent = u ? "내 계정에 연결됨 · 저장 상태는 위쪽 계정 메뉴에서 확인하세요." : "이 브라우저에 저장 중 · 중요한 기록은 내 설정에서 파일로 백업하세요.";
    });
  }
  DJ.paintSync = paint;
  // 지금 이 기기에 있는 기록 (계정 창에 '관심 단지 3곳 · 임장 노트 2곳 · 사진 5장')
  function counts() {
    const favs = getLocal("favs") || [];
    let notes = 0, photos = 0;
    localKeys().filter(k => k.startsWith("visit:")).forEach(k => {
      const v = getLocal(k);
      if (!v) return;
      const p = (v.p || []).length;
      if (v.d || v.m || p || (v.q || []).length || (v.c || []).some(Boolean) || Object.values(v.x || {}).some(Boolean)) notes++;
      photos += p;
    });
    return [[favs.length, "관심 단지", "곳"], [notes, "임장 노트", "곳"], [photos, "사진", "장"]].filter(([n]) => n);
  }
  // 위쪽 계정 버튼: 누르면 작은 창. 로그인 전엔 왜 로그인하는지와 카카오 버튼(지금 화면으로 돌아옴),
  // 로그인 뒤엔 저장 상태·기록 수·내 기록 바로가기·로그아웃
  function menu() {
    const btn = document.querySelector("[data-acct]"), pop = document.getElementById("acct-pop");
    if (!btn || !pop) return;
    const cnt = pop.querySelector("[data-pop-count]");
    function open() {
      paint();
      if (cnt) {
        cnt.replaceChildren();
        counts().forEach(([n, label, unit], i) => {
          if (i) cnt.append(" · ");
          cnt.append(label + " ", el("b", "", n.toLocaleString() + unit));
        });
      }
      pop.style.setProperty("--ap-top", Math.round(btn.getBoundingClientRect().bottom + 8) + "px");
      pop.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      requestAnimationFrame(() => pop.classList.add("on"));
      const first = pop.querySelector(S.user ? ".ap-me" : "[data-login]");
      if (first) first.focus({ preventScroll: true });
    }
    function close(back) {
      if (pop.hidden) return;
      pop.classList.remove("on");
      pop.hidden = true;
      btn.setAttribute("aria-expanded", "false");
      if (back) btn.focus({ preventScroll: true });
    }
    // 관심 단지 ☆·코스에 넣기·현장 모드를 로그인 전에 눌렀을 때: 같은 창을 화면 아래쪽에 띄우고 무엇이 로그인 뒤에 열리는지 한 줄 더해서
    // (화면을 내려 본 곳에서도 위로 올라가지 않게. 누른 그 클릭이 바깥 클릭으로 창을 닫지 않게 다음 차례에 엽니다)
    const why = pop.querySelector("[data-pop-why]");
    btn.addEventListener("click", e => {
      e.preventDefault(); e.stopPropagation();
      if (pop.hidden) { ask(false); open(); } else close(true);
    });
    function ask(what) {
      pop.classList.toggle("ask", !!what);
      const benefits = { "관심 단지": "관심 단지를 계정에 보관해요", "임장 코스": "임장 코스를 기기마다 이어 봐요", "현장 모드": "현장 체크와 메모를 저장해요", "현장 사진": "사진을 계정에 보관해요" };
      if (why) { why.hidden = !what; why.textContent = what ? (benefits[what] || `${what} · 로그인하면 이어 쓸 수 있어요`) : ""; }
    }
    DJ.loginPrompt = what => setTimeout(() => { close(false); ask(what); open(); }, 0);
    document.addEventListener("click", e => { if (!pop.hidden && !pop.contains(e.target)) close(false); });
    document.addEventListener("keydown", e => { if (e.key === "Escape" && !pop.hidden) close(true); });
    pop.querySelectorAll(".ap-me, .ap-links a").forEach(a => a.addEventListener("click", e => {
      close(false);
      // 같은 화면 칸으로 갈 땐 직접 (주소가 같으면 브라우저가 움직이지 않음). 접힌 칸은 펼침
      const u = new URL(a.href), t = u.pathname === (window.DJ_PATH || location.pathname) && document.getElementById(u.hash.slice(1));
      if (!t) return;
      e.preventDefault();
      history.replaceState(null, "", u.hash);
      if (t.tagName === "DETAILS") t.open = true;
      t.scrollIntoView({ block: "start", behavior: DJ.calm ? "auto" : "smooth" });
    }));
    pop.querySelectorAll("[data-logout]").forEach(b => b.addEventListener("click", () => close(true)));
  }
  function wire() {
    document.querySelectorAll("[data-login]").forEach(b => b.addEventListener("click", () => {
      b.disabled = true;
      DJ.login().catch(() => { b.disabled = false; DJ.toast("로그인 창을 열지 못했어요", "잠시 뒤 다시 해 주세요."); });
    }));
    document.querySelectorAll("[data-logout]").forEach(b => b.addEventListener("click", () => DJ.logout(false)));
    document.querySelectorAll("[data-logout-wipe]").forEach(b => b.addEventListener("click", () => {
      if (confirm("로그아웃하고 이 기기에 남은 관심 단지·임장 기록을 지울까요?\n계정에 저장된 기록은 그대로예요.")) DJ.logout(true);
    }));
    document.querySelectorAll("[data-delete]").forEach(b => b.addEventListener("click", () => DJ.deleteAccount()));
    document.querySelectorAll("[data-member-copy]").forEach(b => b.addEventListener("click", () => {
      if (S.user) DJ.copy(S.user.id).then(ok => DJ.toast(ok ? "회원 번호를 복사했어요" : "길게 눌러 복사해 주세요", ok ? "문의하거나 권한을 받을 때 알려 주세요." : ""));
    }));
    // 내 정보 '지금 맞추기': 현장에서 휴대폰으로 적고 와서 PC에서 바로 받아 보게
    document.querySelectorAll("[data-sync-now]").forEach(b => b.addEventListener("click", () => {
      if (!S.user) return;
      b.disabled = true;
      sync(true).then(ch => {
        b.disabled = false;
        if (S.state === "error") DJ.toast("지금은 맞추지 못했어요", "이 기기 기록은 그대로예요. 잠시 뒤 다시 해 주세요.");
        else if (ch && ch.length) { DJ.toast("다른 기기의 기록을 받았어요", "화면을 새로 열어요."); applied(ch); }
        else DJ.toast("모두 최신이에요", "이 기기와 카카오 계정의 기록이 같아요.");
      });
    }));
  }

  // ---------- 자동 저장 ----------
  let timer = null;
  DJ.syncRetry = () => sync(false);   // 계정에 못 보낸 기록을 다시 보냄(받아오기는 하지 않음)
  DJ.onSave = function () {
    if (!S.user) return;
    clearTimeout(timer);
    timer = setTimeout(() => { timer = null; sync(false); }, 1200);
  };
  async function sync(withPull) {
    if (!S.user || S.linking) return [];
    S.state = "busy"; document.dispatchEvent(new CustomEvent("dj:sync-state", { detail: "busy" }));
    try {
      if (R.get("_importGuest", false) && !S.linking) {
        S.linking = true;
        await link(S.user, true);
        setState("saved");
        return ["*"];
      }
      // 서버에 다른 기기의 같은 메모가 있으면 덮어쓰기 전에 합침. 이 확인이 요청 형식 문제(400·404·406 등)로 거절돼도 저장이 막히지 않게 건너뜀
      // (연결 문제·로그인 만료·계정 변경은 그대로 오류로 두어 기록을 지키고 "다시 시도"가 뜸)
      let mg = [];
      try { mg = await mergeConflicts(); } catch (e) { if (!(e && [400, 404, 406, 422].includes(e.status))) throw e; }
      await push();
      const ch = withPull ? await pull() : [];
      setState("saved");
      return mg.length ? Array.from(new Set([...ch, ...mg])) : ch;
    } catch (e) {
      setState(S.user ? "error" : "");
      return [];
    } finally { S.linking = false; }
  }
  // 인터넷이 끊겨 보내지 못했다가 연결이 돌아오면 한 번 자동으로 다시 보냄 (이미 있는 '다시 보내기'를 그대로 부름. 받아오기는 하지 않음)
  addEventListener("online", () => { if (S.user && S.state === "error") sync(false); });
  // 화면을 떠날 때 남은 저장을 마저 보냄
  addEventListener("pagehide", () => {
    if (timer) { clearTimeout(timer); timer = null; push(true).catch(() => {}); }
  });
  // 다른 기기에서 바꿨을 수 있으니, 오래 있다 돌아오면 다시 받아 옴
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && S.user && Date.now() - S.at > 60000)
      sync(true).then(ch => { if (ch && ch.length) applied(ch); });
  });

  // ---------- 시작 ----------
  async function start() {
    wire();
    menu();
    paint();
    DJ.applySettings();
    const hello = ss.get("djdex-hello");
    if (hello) { ss.del("djdex-hello"); welcome(hello); }
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const err = [q.get("error"), h.get("error"), q.get("error_description"), h.get("error_description")].filter(Boolean).join(" ");
    const code = q.get("code"), pk = ls.get(PKCE, null);
    // 실패하면 카카오·Supabase 가 알려 준 이유를 함께 보여 줌 (원인을 캡처해 알려 줄 수 있게)
    const why = msg => `잠시 뒤 다시 해 주세요. (이유: ${String(msg || "알 수 없음").slice(0, 140)})`;
    if (err || (pk && code)) {
      ls.del(PKCE);
      ["code", "error", "error_code", "error_description", "state"].forEach(k => q.delete(k));
      history.replaceState(null, "", location.pathname + (q.toString() ? "?" + q : "") + (err || !pk ? "" : pk.hash || location.hash));
      if (err) {
        const no = /access_denied|denied|cancel/i.test(err);   // 카카오 동의 화면에서 취소
        if (no) DJ.toast("로그인을 취소했어요", "언제든 다시 로그인할 수 있어요.");
        else DJ.toast("로그인하지 못했어요", why(err), 12000);
        return;
      }
      try {
        const a = keep(await call("/auth/v1/token?grant_type=pkce", { method: "POST", body: { auth_code: code, code_verifier: pk.v } }));
        setState("busy");
        S.linking = true;
        await link(a.user, true);
        S.linking = false;
        setState("saved");
        ss.set("djdex-hello", a.user.name);
        location.reload(); // 계정 전환 전 만들어진 체크·메모·코스 객체도 새로 읽음
      } catch (e) {
        S.linking = false;
        if (!S.user) DJ.toast("로그인하지 못했어요", why(e.message), 12000);
        else { setState("error"); location.reload(); }
      }
      return;
    }
    if (!S.user) return;
    try {
      const m = meta();
      if (!m || m.uid !== S.user.id || R.get("_importGuest", false)) {
        S.linking = true;
        setState("busy");
        const changed = await link(S.user, R.get("_importGuest", false));
        S.linking = false;
        setState("saved");
        if (changed) applied(["*"]);
        return;
      }
    } catch (e) { S.linking = false; setState("error"); return; }
    const ch = await sync(true);
    if (ch && ch.length) applied(ch);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
