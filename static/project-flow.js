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
  window.DJProjectFlow = { search, selection, url, kinds, visited, saved, nextUnvisited };
})();
