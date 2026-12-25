// 메인: 찜한 단지 줄, 지역 카드를 누르면 목록을 그 구로 거르기, 구별 비교 탭
(function () {
  const { el } = DJ;
  // 긴 분석 구역(동네 온도·입주 물량·구별 비교·입지 대비 가격)은 휴대폰에서 제목만 먼저 보이게 접어 둔다. 내용·자료는 그대로이고 주소(#heat 등)로 오면 펼쳐진다.
  (function foldLong() {
    if (!matchMedia("(max-width: 719px)").matches) return;
    const secs = ["heat", "movein", "world", "value"].map(id => document.getElementById(id)).filter(Boolean);
    const setOpen = (sec, open) => {
      sec.classList.toggle("hm-closed", !open);
      const b = sec.querySelector(".hm-toggle"); if (b) { b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "접기" : "펼쳐 보기"; }
    };
    secs.forEach(sec => {
      const head = sec.querySelector(".panel-head"); if (!head) return;
      sec.classList.add("hm-fold");
      const b = el("button", "btn hm-toggle", "펼쳐 보기");
      b.type = "button"; b.setAttribute("aria-expanded", "false");
      const body = sec.id;
      b.addEventListener("click", () => setOpen(sec, sec.classList.contains("hm-closed")));
      head.append(b);
      setOpen(sec, false);
    });
    const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); const sec = secs.find(x => x.id === id); if (sec) { setOpen(sec, true); sec.scrollIntoView({ block: "start" }); } };
    fromHash(); addEventListener("hashchange", fromHash);

    // 더 둘러보기 카드(폰): 닫힌 구역은 숨기고, 카드의 줄을 누르면 그 구역이 열림. 닫으면 카드로 돌아와 그 줄에 포커스
    const hub = document.querySelector("[data-hm-more]");
    if (hub) {
      document.documentElement.classList.add("hm-hub");
      const ids = [...hub.querySelectorAll("a[href^='#']")].map(a => a.getAttribute("href").slice(1));
      const secOf = id => document.getElementById(id);
      const isOpen = sec => sec.id === "list" ? sec.classList.contains("hm-open") : !sec.classList.contains("hm-closed");
      hub.addEventListener("click", e => {
        const a = e.target.closest && e.target.closest("a[href^='#']"); if (!a) return;
        const sec = secs.find(x => x.id === a.getAttribute("href").slice(1));
        if (sec) setOpen(sec, true);   // '전체 단지'는 home-fold.js 가 같은 클릭을 받아 펼침. 이동은 주소 이동이 맡음
      });
      const was = {}; ids.forEach(id => { const s = secOf(id); if (s) was[id] = isOpen(s); });
      const obs = new MutationObserver(() => {
        ids.forEach(id => {
          const s = secOf(id); if (!s) return;
          const now = isOpen(s);
          if (was[id] && !now) {   // 열려 있던 구역을 접으면 구역이 사라지므로 카드로 돌아옴
            hub.scrollIntoView({ block: "start", behavior: DJ.calm ? "auto" : "smooth" });
            const a = hub.querySelector("a[href='#" + id + "']"); if (a) { const d = a.closest("details"); if (d) d.open = true; a.focus({ preventScroll: true }); }
          }
          was[id] = now;
        });
      });
      ids.forEach(id => { const s = secOf(id); if (s) obs.observe(s, { attributes: true, attributeFilter: ["class"] }); });
    }
  })();
  // 관심 단지·최근 본 단지 줄 (이 브라우저에만 남는 목록)
  const strip = (slugs, sec, box) => {
    if (!slugs.length || !document.getElementById(sec)) return;
    DJ.data().then(d => {
      const list = slugs.map(s => d.bySlug[s]).filter(Boolean).slice(0, 8);
      if (!list.length) return;
      const b = document.getElementById(box);
      b.textContent = "";
      // 관심 단지 줄: 지난번 확인한 뒤 새 거래·시세 변화가 있는 단지는 빨간 점, 제목 옆에 '새 소식 N곳'
      const news = sec === "my-strip" ? new Set(DJ.watchSync(d.bySlug).map(x => x.c.s)) : new Set();
      list.forEach(c => {
        const a = el("a", "strip-item" + (news.has(c.s) ? " has-news" : ""));
        a.href = DJ.href(c) + (news.has(c.s) ? "#trades" : "");
        a.append(el("span", "grade g-" + c.g, c.g), el("strong", "", c.n), el("span", "muted", (c.i ?? "-") + "점"));
        if (news.has(c.s)) a.setAttribute("aria-label", c.n + ", 새 소식 있음");
        b.append(a);
      });
      const tag = document.querySelector("[data-strip-news]");
      if (tag && news.size) { tag.textContent = `새 소식 ${news.size}곳`; tag.hidden = false; }
      document.getElementById(sec).hidden = false;
    });
  };
  strip(DJ.favs(), "my-strip", "my-strip-list");
  strip(DJ.recent().map(r => r.s), "recent-strip", "recent-strip-list");
  const clr = document.getElementById("recent-clear");
  if (clr) clr.addEventListener("click", () => { DJ.save("recent", []); document.getElementById("recent-strip").hidden = true; dispatchEvent(new Event("dj:recent")); });
  // 지도 대체 그림: 카카오맵이 몇 초 안에 뜨지 않으면 그때 받아서 넣음 (평소엔 받지 않아 첫 화면이 가벼움)
  const fb = document.querySelector(".map-fallback[data-src]");
  if (fb) {
    const wrap = document.getElementById("kmap-wrap");
    const load = () => {
      if (fb.dataset.done || (wrap && wrap.classList.contains("kmap-on"))) return;
      fb.dataset.done = "1";
      fetch(fb.dataset.src).then(r => r.ok ? r.text() : "").then(h => { if (h && !(wrap && wrap.classList.contains("kmap-on"))) fb.innerHTML = h; }).catch(() => {});
    };
    if (document.readyState === "complete") setTimeout(load, 4000);
    else addEventListener("load", () => setTimeout(load, 4000));
  }
  // 첫 화면 카드 덱: 휴대폰에선 세 장 모두 넘겨 보고 누를 수 있게, 넓은 화면에선 뒤 카드는 장식
  const mq = matchMedia("(max-width: 900px)");
  const deck = () => document.querySelectorAll("[data-deck-back]").forEach(a => {
    if (mq.matches) { a.removeAttribute("aria-hidden"); a.removeAttribute("tabindex"); }
    else { a.setAttribute("aria-hidden", "true"); a.setAttribute("tabindex", "-1"); }
  });
  deck();
  if (mq.addEventListener) mq.addEventListener("change", deck);
  document.querySelectorAll("[data-gu-jump]").forEach(a => a.addEventListener("click", e => {
    if (!DJ.showArea) return;
    e.preventDefault();
    DJ.showArea(a.dataset.guJump);
  }));
  // 구별 비교: 요약 · 항목별 순위 · 84㎡ 최고가 단지 (숨겨 둔 옆 넘김 줄은 보일 때 크기를 다시 잼)
  const views = document.querySelectorAll("[data-gu-view]");
  views.forEach(btn => btn.addEventListener("click", () => {
    views.forEach(b => { const on = b === btn; b.classList.toggle("active", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    document.querySelectorAll("[data-gu-panel]").forEach(p => { p.hidden = p.dataset.guPanel !== btn.dataset.guView; });
    window.dispatchEvent(new Event("resize"));
  }));
  document.querySelectorAll(".gu-tabs .chip").forEach(btn => btn.addEventListener("click", () => {
    document.querySelectorAll(".gu-tabs .chip").forEach(b => {
      b.classList.toggle("active", b === btn);
      b.setAttribute("aria-selected", b === btn ? "true" : "false");
    });
    document.querySelectorAll(".gu-board").forEach(bd => { bd.hidden = bd.dataset.board !== btn.dataset.board; });
  }));
  // 입지 대비 가격이 좋은 단지: 전체/아파트/빌라 필터, 10개씩 더 보기
  const vlist = document.getElementById("value-list");
  if (vlist) {
    const items = Array.from(vlist.children);
    const more = document.getElementById("value-more");
    let vtype = "apt", vlimit = 10;
    const draw = () => {
      let n = 0;
      items.forEach(li => {
        const ok = !vtype || li.dataset.type === vtype;
        if (ok) n++;
        li.hidden = !ok || n > vlimit;
        const rank = li.querySelector(".vl-rank");
        if (ok) { rank.textContent = n; rank.classList.toggle("top", n <= 3); }
      });
      more.hidden = n <= vlimit;
      document.getElementById("value-empty").hidden = n > 0;
      more.textContent = `${Math.min(10, n - vlimit)}곳 더 보기`;
    };
    document.querySelectorAll("#value-type .chip").forEach(btn => btn.addEventListener("click", () => {
      document.querySelectorAll("#value-type .chip").forEach(b => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", b === btn ? "true" : "false"); });
      vtype = btn.dataset.type; vlimit = 10; draw();
    }));
    more.addEventListener("click", () => { vlimit += 10; draw(); });
    draw();
    // 폰에서는 이 구역이 접혀 있어서(display:none) 목록이 처음 화면에 보이는 순간에 한 번만 부름. 거르기·더 보기로 바뀐 목록에는 부르지 않음
    const vl = document.getElementById("value-list");
    if (vl && "IntersectionObserver" in window) { const vio = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { vio.disconnect(); DJ.stagger(vl.querySelectorAll("li")); } }); vio.observe(vl); }
  }
  // 입주 예정 물량: '다가오는 입주' 더 보기 (모바일에서만 4개 뒤를 접어 둠)
  document.querySelectorAll("[data-mv-toggle]").forEach(btn => {
    const list = btn.previousElementSibling;
    btn.addEventListener("click", () => {
      const open = list.classList.toggle("open");
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "접기" : btn.dataset.more;
    });
    btn.dataset.more = btn.textContent;
  });
})();
