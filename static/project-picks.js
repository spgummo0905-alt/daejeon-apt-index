// 내 표시(마음에 들어요 · 더 볼래요 · 접어 둘게요): 프로젝트마다 기록 하나(pick:<프로젝트 번호>)에 단지별로 남깁니다.
// 관심 단지·프로젝트 후보·방문 기록은 건드리지 않고, 앱은 판단하지 않습니다(사용자가 누른 것만 기록).
// 표시를 푼 것도 푼 시각과 함께 남겨(s: "") 다른 기기의 옛 표시가 되살아나지 않게 합니다. 아무것도 안 누른 단지는 기록이 없고, 기록이 없으면 '표시 없음'입니다.
(function () {
  const PREFIX = "pick:", STATES = ["like", "more", "fold"], MAX = 200;
  const LABEL = { like: "마음에 들어요", more: "더 볼래요", fold: "접어 둘게요" };
  const idOK = id => typeof id === "string" && /^[a-z0-9-]{1,64}$/.test(id);
  const slugOK = s => typeof s === "string" && /^[\w.-]{1,80}$/.test(s);
  const markOK = m => m && typeof m === "object" && (m.s === "" || STATES.includes(m.s)) && Number.isFinite(m.t) && m.t > 0;
  const decOK = d => d === undefined || (d && typeof d === "object" && (d.s === "" || slugOK(d.s)) && Number.isFinite(d.t) && d.t > 0);   // V7-6 정한 집(없어도 됨)
  const valid = v => v && typeof v === "object" && !Array.isArray(v) && v.version === 1 && idOK(v.id) && v.marks && typeof v.marks === "object" && !Array.isArray(v.marks)
    && Object.keys(v.marks).length <= MAX && Object.entries(v.marks).every(([k, m]) => slugOK(k) && markOK(m)) && decOK(v.decided);
  function read(pid) { if (!idOK(pid)) return null; const v = DJ.load(PREFIX + pid, null); return valid(v) ? v : null; }
  function marks(pid) { const v = read(pid); return v ? v.marks : {}; }
  const get = (pid, slug) => { const m = marks(pid)[slug]; return m && STATES.includes(m.s) ? m.s : ""; };
  const when = (pid, slug) => { const m = marks(pid)[slug]; return m && STATES.includes(m.s) ? m.t : 0; };
  // 저장이 확인되면 true. 같은 상태를 다시 누르는 것(풀기)은 호출하는 쪽이 state=""로 보냄
  function set(pid, slug, state) {
    if (!idOK(pid) || !slugOK(slug) || !(state === "" || STATES.includes(state))) return false;
    const cur = read(pid) || { version: 1, id: pid, marks: {} };
    if (!cur.marks[slug] && state === "") return true;              // 한 번도 안 누른 단지를 '풀기'해도 기록을 만들지 않음
    if (!cur.marks[slug] && Object.keys(cur.marks).length >= MAX) return false;
    const t = Math.max(Date.now(), ((cur.marks[slug] || {}).t || 0) + 1);
    const next = { version: 1, id: pid, marks: { ...cur.marks, [slug]: { s: state, t } } };
    if (cur.decided) next.decided = (cur.decided.s === slug && state !== "like") ? { s: "", t } : cur.decided;   // 정한 집의 표시를 '마음에 들어요'에서 바꾸면 정한 것도 함께 풀림(시각 남김). 다른 집 표시를 바꿔도 정한 집은 그대로
    return !!DJ.save(PREFIX + pid, next);
  }
  // V7-6 정한 집: 프로젝트마다 한 곳. 마음에 든 곳(like)으로 표시된 단지만 정할 수 있고, 풀기("")도 시각과 함께 남김. 앱은 대신 정하지 않음.
  const decided = pid => { const v = read(pid); return v && v.decided && v.decided.s ? v.decided.s : ""; };
  const decidedAt = pid => { const v = read(pid); return v && v.decided && v.decided.s ? v.decided.t : 0; };
  function decide(pid, slug) {
    if (!idOK(pid) || !(slug === "" || slugOK(slug))) return false;
    const cur = read(pid) || { version: 1, id: pid, marks: {} };
    if (slug && (cur.marks[slug] || {}).s !== "like") return false;     // 마음에 든 곳만
    if (!slug && !cur.decided) return true;                            // 정한 적 없는데 풀기: 기록을 만들지 않음
    const t = Math.max(Date.now(), ((cur.decided || {}).t || 0) + 1);
    return !!DJ.save(PREFIX + pid, { ...cur, version: 1, id: pid, decided: { s: slug, t } });
  }
  // 후보 목록(slugs)에 있는 것만 상태별로 모음
  function grouped(pid, slugs) {
    const m = marks(pid), out = { like: [], more: [], fold: [] };
    (slugs || []).forEach(s => { const x = m[s]; if (x && STATES.includes(x.s)) out[x.s].push(s); });
    return out;
  }
  function summary(g) {
    return [g.like.length ? `마음에 든 곳 ${g.like.length}` : "", g.more.length ? `더 볼 곳 ${g.more.length}` : "", g.fold.length ? `접어 둔 곳 ${g.fold.length}` : ""].filter(Boolean).join(" · ");
  }
  // 이 기기에 표시를 한 번이라도 남긴 적이 있는지(첫 안내를 한 번만 보이게)
  const any = () => DJ.records.keys().some(k => k.startsWith(PREFIX));
  window.DJProjectPicks = { read, marks, get, when, set, grouped, summary, any, valid, decided, decidedAt, decide, STATES, LABEL };
})();
