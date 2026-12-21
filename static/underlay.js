// 언더레이: 비교 결과·찾기 결과·현장 기록 저장처럼 사용자가 '여기까지 하고 닫을' 자리에서, 팝업 없이 본문 아래에 깔아 둔 '다음 제안' 카드를 스크롤로 살짝 드러냄.
// - 카드는 문서 흐름 안(본문 맨 끝)에 있고 실제 링크(a)라서 키보드·검색 로봇이 읽음. 안 눌러도, 스크롤을 계속해도 아무 일 없음
// - 닫거나(괜찮아요) 링크를 한 번 누르면 이 기기에서는 같은 제안을 다시 안 보임(닫기를 눌러야만 사라지는 구조는 아님)
// - 이 기기에만 저장(dj-underlay): 계정 동기화 대상이 아니라 로그인과 상관없음
// - 움직임은 투명도·위치만, 300ms, 사이트 공통 곡선. 움직임 줄이기 설정이면 바로 보임
(function () {
  const KEY = "dj-underlay";
  const mem = {};   // 저장소를 못 쓰는 브라우저(사생활 보호 모드)에서도 이 화면에서는 다시 안 뜸
  const read = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (e) { return {}; } };
  const closed = id => !!(mem[id] || read()[id]);
  const mark = (id, how) => { mem[id] = how; try { const o = read(); o[id] = how; localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { /* 이번 화면에서만 기억 */ } };
  const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function hide(host) { if (host) host.hidden = true; }

  // 스크롤로 카드가 반쯤 보일 때 한 번만 드러냄(이미 드러났으면 다시 안 함)
  function arm(host) {
    if (host.classList.contains("in") || host._ulIo) return;
    if (calm() || typeof IntersectionObserver !== "function") { host.classList.add("in"); return; }
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { host.classList.add("in"); io.disconnect(); host._ulIo = null; }
    }, { threshold: 0.35 });
    host._ulIo = io; io.observe(host);
  }

  // o: { id, title, sub?, links: [{ href, label }] }
  function show(host, o) {
    if (!host || !o || !o.id || !o.links || !o.links.length) { hide(host); return false; }
    if (document.documentElement.classList.contains("pj-embed") || closed(o.id)) { hide(host); return false; }   // 프로젝트 작업창 안에서는 따로 제안하지 않음
    const row = mk("div", "ul-row");
    o.links.forEach(l => { const a = mk("a", "btn ul-a", l.label); a.href = l.href; a.addEventListener("click", () => mark(o.id, "go")); row.append(a); });
    const x = mk("button", "btn ghost ul-x", "괜찮아요"); x.type = "button";
    x.addEventListener("click", () => { mark(o.id, "x"); host.hidden = true; });
    row.append(x);
    host.replaceChildren(...[mk("h3", "ul-t", o.title), o.sub ? mk("p", "ul-s", o.sub) : null, row].filter(Boolean));
    host.setAttribute("aria-label", "다음 제안");
    host.hidden = false;
    arm(host);
    return true;
  }

  window.DJUnderlay = { KEY, show, hide, closed, mark };
})();
