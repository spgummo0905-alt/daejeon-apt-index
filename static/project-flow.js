// 프로젝트 작업 화면의 검색·선택·패널 주소 규칙. UI와 분리해 검증합니다.
(function () {
  const kinds = ["detail", "field", "compare", "course", "finder", "history"];
  function search(complexes, { query = "", district = "", maxPrice = "" } = {}) {
    const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    const budget = maxPrice === "" ? null : Number(maxPrice);
    if (budget !== null && (!Number.isFinite(budget) || budget <= 0)) return [];
    return complexes.filter(c => (!district || c.gu === district)
      && (budget === null || c.p != null && c.p <= budget * 10000)
      && words.every(w => [c.n, c.gu, c.d, c.stn || ""].join(" ").toLocaleLowerCase().includes(w)));
  }
  function selection(slugs, bySlug) {
    const list = [...new Set(slugs)].filter(s => typeof s === "string" && Object.hasOwn(bySlug, s));
    return { list, compare: list.length >= 2 && list.length <= 4,
      course: list.length >= 2 && list.length <= 8 && list.every(s => Number.isFinite(bySlug[s].la) && Number.isFinite(bySlug[s].ln)) };
  }
  function url(kind, { slug, slugs = [], projectId = "" } = {}) {
    if (!kinds.includes(kind) || kind === "history") return null;
    const q = new URLSearchParams({ workspace: "1", project: projectId });
    let path = kind + ".html", hash = "";
    if (kind === "detail" || kind === "field") {
      if (typeof slug !== "string" || !/^[\w.-]{1,80}$/.test(slug)) return null;
      path = "apt/" + encodeURIComponent(slug) + ".html";
      if (kind === "field") { q.set("view", "field"); hash = "#field"; }
    }
    if (kind === "compare") q.set("s", slugs.join(","));
    if (kind === "course") { q.set("c", slugs.join(",")); q.set("m", "walk"); q.set("from", "project"); }
    return path + "?" + q + hash;
  }
  // V6-1 말 맞추기(저장 형식 불변): 화면마다 달랐던 '다녀옴' 세는 기준을 하나로. 날짜별 방문 기록(logs)이 있거나 현장 모드 도장(stamped)이 있으면 다녀온 것.
  function visited(slugs, logs, stamped) {
    const went = new Set((logs || []).map(v => v && v.slug).filter(Boolean));
    return new Set((slugs || []).filter(s => went.has(s) || (typeof stamped === "function" ? !!stamped(s) : false)));
  }
  // 담아 둔 곳 가져오기 후보: 관심 단지 + 임장 코스에 넣은 곳 중 이 프로젝트에 아직 없고 자료에 있는 것만(관심 순서 먼저, 그다음 코스 순서, 중복 없음). 새 값은 만들지 않음
  function saved(favs, course, current, bySlug) {
    const have = new Set(current || []), out = [];
    for (const s of [...(favs || []), ...(course || [])]) {
      if (typeof s === "string" && !have.has(s) && Object.hasOwn(bySlug || {}, s) && !out.includes(s)) out.push(s);
    }
    return out;
  }
  // 다녀온 뒤 다음으로 갈 곳: 이 단지 뒤의 안 간 곳 → 없으면 처음부터 안 간 곳. 없으면 null
  function nextUnvisited(order, slug, done) {
    const list = (order || []).filter(s => typeof s === "string"), k = list.indexOf(slug), isDone = s => s === slug || (done && done.has ? done.has(s) : false);
    return list.slice(k + 1).find(s => !isDone(s)) || list.find(s => !isDone(s)) || null;
  }
  // V6-2 임장 화면의 큰 버튼 하나: 지금 상태(후보 수·다녀온 곳·담아 둔 곳·예정일)만으로 글자와 할 일을 정함. 판단·추천 없이 사실에서만.
  // s = { n: 후보 수, went: 다녀온 곳 수, saved: 가져올 수 있는 담아 둔 곳 수, order: [쓸 수 있는 후보 slug], done: Set(다녀온 slug), names: {slug: 이름}, planned: 'YYYY-MM-DD'|'', today: 'YYYY-MM-DD' }
  function nextStep(s) {
    const n = s.n | 0, went = s.went | 0, saved = s.saved | 0, order = s.order || [], done = s.done || new Set(), names = s.names || {};
    if (n === 0) return saved > 0
      ? { id: "import", label: `담아 둔 ${saved}곳 가져오기`, msg: `관심 단지·임장 코스에 담아 둔 ${saved}곳이 있어요.` }
      : { id: "find", label: "아파트 찾으러 가기", msg: "먼저 눈여겨본 아파트를 담아 보세요." };
    if (n === 1) return { id: "find", label: "한 곳 더 담기", msg: "한 곳만 더 담으면 비교할 수 있어요." };
    const left = order.filter(x => !done.has(x)), nx = left[0];
    const field = x => ({ id: "field", slug: x, label: `${order.indexOf(x) + 1}번 ${names[x] || x} 현장 체크 시작` });
    if (!went) return nx && s.planned && s.planned === s.today
      ? { ...field(nx), msg: "오늘이 방문 예정일이에요." }
      : { id: "order", label: "가 볼 순서 정하기", msg: "후보가 모였어요. 비교하고 가 볼 순서를 정해 보세요." };
    if (nx) return { ...field(nx), msg: `${went}곳 다녀왔어요. 이어서 볼 단지가 있어요.` };
    // V7-6 꼬리 규칙: 전부 다녀왔고 내 표시가 있을 때만 큰 버튼이 바뀜(표시가 없으면 아래 '정리하기' 그대로). 앱이 고르지 않고 사용자가 표시한 것만 이어 줌
    const pk = s.picks || {}, like = pk.like | 0, more = pk.more | 0, fold = pk.fold | 0;
    if (like >= 2) return { id: "cmpLike", label: `마음에 든 ${like}곳 나란히 보기`, msg: "후보를 모두 다녀왔어요. 마음에 든 곳끼리 견줘 볼 수 있어요." };
    if (like === 1) return { id: "report", label: "한 장으로 정리하기", msg: "후보를 모두 다녀왔어요. 기록을 한 장으로 모아 볼 수 있어요." };
    if (more >= 2) return { id: "cmpMore", label: `더 볼 ${more}곳 나란히 보기`, msg: "후보를 모두 다녀왔어요. 더 보려던 곳끼리 견줘 볼 수 있어요." };
    if (order.length && fold === order.length) return { id: "findMore", label: "후보 더 찾기", msg: "담아 둔 후보를 모두 접어 두었어요. 새로 찾아 볼 수 있어요." };
    return { id: "organize", label: `다녀온 ${went}곳 정리하기`, msg: "후보를 모두 다녀왔어요. 기록을 모아 볼 수 있어요." };
  }
  // 맨 위 한 줄 현황: 있는 값만 이어 붙임(예정일이 없으면 그 칸은 없음)
  function statusLine(n, went, planned, niceDate) {
    return [`후보 ${n | 0}곳`, `다녀온 ${went | 0}곳`, planned ? `${niceDate(planned)} 예정` : ""].filter(Boolean).join(" · ");
  }
  window.DJProjectFlow = { search, selection, url, kinds, visited, saved, nextUnvisited, nextStep, statusLine };
})();
