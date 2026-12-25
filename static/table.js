// 단지 목록 표: 구(동) 거르기, 검색, 열 정렬, 30개씩 더 보기
(function () {
  const table = document.getElementById("complex-table");
  if (!table) return;
  const tbody = table.tBodies[0];
  let rows = Array.from(tbody.rows);
  // 전체 단지 줄: HTML엔 상위 30곳만 있고 나머지는 단지 자료로 그림 (서울처럼 단지가 많아도 첫 화면이 가볍게)
  const years = (table.dataset.years || "").split(",").filter(Boolean);
  const pct = v => v == null ? "-" : (v > 0 ? "+" : "") + v.toFixed(1) + "%";
  const sc = v => v == null ? "-" : String(Math.round(v));
  function row(c) {
    const tr = document.createElement("tr");
    tr.dataset.gu = c.gu; tr.dataset.q = c.n + " " + c.d;
    if (c.sm) tr.dataset.small = "1";
    const td = (v, cls, html) => { const x = document.createElement("td"); if (v !== undefined) x.dataset.v = v == null ? "" : v; if (cls) x.className = cls; x.innerHTML = html; tr.appendChild(x); return x; };
    const esc = t => String(t).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    const place = esc(DJ.place(c));
    td(c.rk, "", c.rk || "-");
    td(undefined, "col-name", `<a href="${DJ.href(c)}">${esc(c.n)}</a>${c.h ? '<span class="badge-high">신고가</span>' : ""}${c.sm ? `<span class="badge-small">${esc(c.sr || "소규모")}</span>` : ""}<span class="t-place">${place}</span>`);
    td(c.i, "idx-cell", `<span class="idx-bar"><span style="width: ${c.i == null ? 0 : c.i}%"></span></span><span class="grade g-${esc(c.g)}">${esc(c.g)}</span> ${sc(c.i)}`);
    td(undefined, "col-place", place);
    td(c.y, "col-year", c.y || "-");
    td(c.p, "", c.pt || "-");
    years.forEach(n => { const v = c["c" + n]; td(v, v == null ? "" : v > 0 ? "pos" : v < 0 ? "neg" : "", pct(v)); });
    td(c.st[0], "", sc(c.st[0]));
    return tr;
  }

  function start() {
    const PAGE = 30;
    const pager = document.getElementById("table-pager");
    const count = document.getElementById("table-count");
    const more = document.getElementById("table-more");
    let gu = "", q = "", type = "apt", limit = PAGE;

    function apply() {
      let n = 0;
      rows.forEach(r => {
        const ok = (!gu || r.dataset.gu === gu) && (!q || r.dataset.q.toLowerCase().includes(q))
          && (!type || (type === "villa") === !!r.dataset.small);
        if (ok) n++;
        r.hidden = !ok || n > limit;
      });
      const shown = Math.min(n, limit);
      if (pager) {
        pager.hidden = n === 0;
        count.textContent = `${n.toLocaleString()}개 중 ${shown.toLocaleString()}개`;
        more.hidden = shown >= n;
        more.textContent = `${Math.min(PAGE, n - shown)}개 더 보기`;
      }
    }
    // 뒤로 가기로 돌아왔을 때 고른 구·검색어·종류를 되살립니다 (상세를 보고 오면 선택이 풀려 있던 문제).
    // 탭 안에서만 기억하고(sessionStorage), 뒤로·앞으로 이동일 때만 쓰므로 새로 들어온 사람에게는 영향이 없습니다.
    const KEEP = "djdex:list:" + location.pathname;
    const save = () => { try { sessionStorage.setItem(KEEP, JSON.stringify({ gu, q, type })); } catch (e) {} };
    function reset() { limit = PAGE; apply(); save(); }
    if (more) more.addEventListener("click", () => { limit += PAGE; apply(); });

    // 구(또는 동) 거르기: 구가 몇 개뿐이면 칩, 동이 많은 지역(세종)은 묶음 고르기 상자
    const chips = Array.from(document.querySelectorAll("#gu-filter .chip"));
    const select = document.getElementById("gu-select");
    function setArea(v) {
      gu = v || "";
      chips.forEach(b => b.classList.toggle("active", b.dataset.gu === gu));
      if (select) select.value = gu;
      reset();
    }
    chips.forEach(btn => btn.addEventListener("click", () => setArea(btn.dataset.gu)));
    if (select) select.addEventListener("change", () => setArea(select.value));
    const search = document.getElementById("search");
    // 다른 곳(지역 카드, 동네 온도 지도)에서 '이 지역 단지 보기'를 누르면 목록을 그 지역으로 거르고 내려갑니다.
    const openList = () => { const l = document.getElementById("list"); if (l) { l.classList.add("hm-open"); const b = l.querySelector("[data-hm-list]"); if (b) { b.setAttribute("aria-expanded", "true"); b.querySelector("[data-hm-list-t]").textContent = "접기"; } } };
    DJ.openList = openList;
    DJ.showArea = function (area, dong) {
      openList();
      setArea(area);
      if (search) { search.value = dong && dong !== area ? dong : ""; search.dispatchEvent(new Event("input")); }
      document.getElementById("list").scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth" });
    };
    // 검색에서 동·구를 고르고 오면 (index.html?area=서구&dong=둔산동#list) 그 동네로 걸러서 보여줍니다
    const qs = new URLSearchParams(location.search);
    if (qs.get("area") || qs.get("dong")) {
      openList();
      const v = qs.get("dong") || "";
      setArea(qs.get("area") || "");
      if (search && v) { search.value = v; q = v.toLowerCase(); reset(); }
      requestAnimationFrame(() => document.getElementById("list").scrollIntoView());
    }
    document.querySelectorAll("#table-type .chip").forEach(btn => btn.addEventListener("click", () => {
      document.querySelectorAll("#table-type .chip").forEach(b => b.classList.toggle("active", b === btn));
      type = btn.dataset.type;
      reset();
    }));
    search.addEventListener("input", e => {
      q = e.target.value.trim().toLowerCase();
      reset();
    });

    // 정렬하면 행이 새 자리로 미끄러지듯 이동(FLIP): 정렬 전 위치를 재 두고, 정렬 뒤 새 위치와의 차이만큼 되돌려 놓았다가 제자리로 보냄.
    // - 화면(위아래 25% 여유 포함)에 걸친 행만 움직이고 최대 MOVE_MAX 줄. 나머지는 즉시 배치. 수백 줄에 애니메이션을 걸면 버벅이기 때문
    // - 정렬 전엔 화면 근처가 아니었는데 새로 화면에 들어온 행은 옆에서 오는 대신 투명→불투명으로 나타남
    // - transform·opacity 만, 300ms/220ms, 사이트 공통 곡선. 움직임 줄이기면 아무것도 안 함(바로 배치). 정렬 결과·읽는 순서는 그대로
    const MOVE_MAX = 24, MOVE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
    let moving = [];
    const near = (top, bottom) => { const vh = window.innerHeight; return bottom > -vh * 0.25 && top < vh * 1.25; };
    function snapshotRows() {
      moving.forEach(a => a.cancel()); moving = [];
      if (DJ.calm || !Element.prototype.animate) return null;
      const m = new Map();
      rows.forEach(r => { if (r.hidden) return; const b = r.getBoundingClientRect(); if (near(b.top, b.bottom)) m.set(r, b.top); });
      return m;
    }
    function playRows(first) {
      if (!first) return;
      let n = 0;
      for (const r of rows) {
        if (r.hidden) continue;
        const b = r.getBoundingClientRect();
        if (!near(b.top, b.bottom)) continue;
        const was = first.get(r);
        if (was !== undefined) {
          const dy = was - b.top;
          if (Math.abs(dy) < 1) continue;
          moving.push(r.animate([{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], { duration: 300, easing: MOVE_EASE }));
        } else moving.push(r.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: MOVE_EASE }));
        if (++n >= MOVE_MAX) break;
      }
    }
    table.querySelectorAll("th[data-sort]").forEach((th, col) => {
      th.addEventListener("click", () => {
        const first = snapshotRows();
        const numeric = th.dataset.sort === "num";
        // 숫자는 큰 값부터, 글자(단지·위치)는 가나다순부터. 한 번 더 누르면 반대로
        const desc = numeric ? !th.classList.contains("sorted-desc") : th.classList.contains("sorted-asc");
        table.querySelectorAll("th").forEach(h => h.classList.remove("sorted-asc", "sorted-desc"));
        th.classList.add(desc ? "sorted-desc" : "sorted-asc");
        const key = r => {
          const cell = r.cells[col];
          if (!numeric) return cell.textContent.trim();
          const v = cell.dataset.v;
          return v === undefined || v === "" ? null : parseFloat(v);
        };
        rows.sort((a, b) => {
          const ka = key(a), kb = key(b);
          if (ka === null) return 1;   // 값 없는 단지는 항상 아래로
          if (kb === null) return -1;
          const c = numeric ? ka - kb : ka.localeCompare(kb, "ko");
          return desc ? -c : c;
        });
        rows.forEach(r => tbody.appendChild(r));
        reset();
        playRows(first);
      });
    });
    try {
      const nav = performance.getEntriesByType("navigation")[0];
      const back = nav && nav.type === "back_forward" && !(qs.get("area") || qs.get("dong")) && location.hash !== "#list";
      const old = back ? JSON.parse(sessionStorage.getItem(KEEP) || "null") : null;
      if (old) {
        if (old.type) { type = old.type; document.querySelectorAll("#table-type .chip").forEach(b => b.classList.toggle("active", b.dataset.type === type)); }
        if (old.q && search) { search.value = old.q; q = old.q; }
        if (old.gu) { gu = old.gu; chips.forEach(b => b.classList.toggle("active", b.dataset.gu === gu)); if (select) select.value = gu; }
      }
    } catch (e) {}
    apply();
  }
  // 스티키 헤더: 표를 내려도 열 이름 행이 화면 위에 붙어 있음.
  // 표를 감싼 상자(.table-wrap)는 가로로 밀어 보려고 overflow-x:auto 라서 세로로도 스크롤 상자가 되어, 기존 thead sticky 는 페이지 스크롤에서 붙지 않았음.
  // 그래서 표 위에 '높이 0' 붙는 막대를 두고 열 이름 복제본을 비춤(보조 도구에는 숨김·누르면 원본 열 이름을 누름 → 정렬·표시는 원본이 그대로 담당).
  // 표 영역을 벗어나면 자동으로 사라지고, 데스크톱의 위쪽 바로가기 줄(.jump)이 붙어 있으면 그 아래에 붙음. 가로로 밀면 같이 밀리고 '단지' 열은 왼쪽에 고정(폰)
  (function stickyHead() {
    const wrap = table.closest(".table-wrap"), thead = table.tHead;
    if (!wrap || !thead || !thead.rows[0]) return;
    const ths = Array.from(thead.rows[0].cells);
    const host = document.createElement("div"); host.className = "thc-host"; host.setAttribute("aria-hidden", "true");
    const bar = document.createElement("div"); bar.className = "thc-bar"; bar.hidden = true;
    const inner = document.createElement("table"); inner.className = "thc-table";
    const head = thead.cloneNode(true); inner.append(head); bar.append(inner); host.append(bar);
    wrap.before(host);
    const cs = Array.from(head.rows[0].cells);
    cs.forEach((c, i) => c.addEventListener("click", () => ths[i].click()));
    const mirror = () => cs.forEach((c, i) => { c.className = ths[i].className; });
    new MutationObserver(mirror).observe(thead, { subtree: true, attributes: true, attributeFilter: ["class"] });
    mirror();
    let on = false, ticking = false;
    const offset = () => { const j = document.querySelector(".jump"); return j && j.offsetHeight && getComputedStyle(j).position === "sticky" ? j.offsetHeight : 0; };
    const slide = () => {
      const sl = wrap.scrollLeft;
      inner.style.transform = "translateX(" + (-sl) + "px)";
      cs.forEach(c => { if (c.dataset.frz) c.style.transform = "translateX(" + sl + "px)"; });
    };
    const sync = () => {
      bar.style.width = wrap.offsetWidth + "px"; inner.style.width = table.offsetWidth + "px";
      ths.forEach((t, i) => {
        const st = getComputedStyle(t), c = cs[i];
        c.style.display = st.display; c.style.width = t.getBoundingClientRect().width + "px";
        c.style.padding = st.padding; c.style.textAlign = st.textAlign; c.style.fontSize = st.fontSize;
        if (st.position === "sticky" && st.left !== "auto") { c.dataset.frz = "1"; c.style.left = st.left; } else { delete c.dataset.frz; c.style.transform = ""; }
      });
      slide();
    };
    const place = () => {
      ticking = false;
      const off = offset(), hr = thead.getBoundingClientRect(), tr = table.getBoundingClientRect();
      const show = table.offsetParent !== null && hr.height > 0 && hr.top < off && tr.bottom > off;
      host.style.top = off + "px";
      if (show !== on) { on = show; bar.hidden = !show; if (show) sync(); }
      if (show) bar.style.transform = "translateY(" + Math.min(0, Math.round(tr.bottom - off - bar.offsetHeight)) + "px)";   // 표 끝에서는 표와 함께 밀려 올라가며 사라짐
    };
    const soon = () => { if (!ticking) { ticking = true; requestAnimationFrame(place); } };
    addEventListener("scroll", soon, { passive: true }); addEventListener("resize", () => { soon(); if (on) sync(); });
    wrap.addEventListener("scroll", () => { if (on) slide(); }, { passive: true });
    if (window.ResizeObserver) new ResizeObserver(() => { if (on) sync(); }).observe(table);   // 1천 줄이 들어와 열 너비가 바뀔 때
    place();
  })();
  if (table.hasAttribute("data-lazy")) {
    // 전체 단지 줄(1천 줄 넘게)은 첫 화면에 필요 없어서, 화면이 한가할 때 만듭니다 (휴대폰 첫 화면이 빨라짐).
    // 지역으로 들어오거나 표 근처로 내려오면 바로 만듭니다.
    let built = false;
    const build = () => {
      if (built) return; built = true;
      const small = fetch((window.DJ_ROOT || "") + "small.json").then(r => r.ok ? r.json() : { complexes: [] }).catch(() => ({ complexes: [] }));
      Promise.all([DJ.data(), small]).then(([d, s]) => {
        // 순위 순 (지수 없는 단지는 맨 아래), 소규모·원룸형은 그 뒤 (지수 높은 순)
        const all = d.complexes.slice().sort((a, b) => (a.rk || 1e9) - (b.rk || 1e9));
        const sm = s.complexes.slice().sort((a, b) => (b.i ?? -1) - (a.i ?? -1));
        tbody.replaceChildren(...all.map(row), ...sm.map(row));
        rows = Array.from(tbody.rows);
        start();
      }).catch(start);
    };
    const urgent = /[?&](area|dong)=/.test(location.search) || location.hash === "#list";
    if (urgent) build();
    else {
      const idle = window.requestIdleCallback ? cb => requestIdleCallback(cb, { timeout: 4000 }) : cb => setTimeout(cb, 2500);
      // 사용자가 표 쪽으로 오면 기다리지 않고 바로
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); build(); } }, { rootMargin: "600px 0px" });
        io.observe(table);
      }
      // (예전에는 로드 뒤 한가할 때 미리 만들었지만, 1천 줄을 끼우는 데 0.9초 가까이 화면이 멈춰 첫 화면 성능을 깎았음. 표 근처로 내려오거나 구·검색으로 부를 때만 만듦)
      // 다른 곳(지역 카드, 지도)이 '이 지역 단지 보기'를 부르면 그때 만들고 이어서 실행
      DJ.showArea = function (area, dong) { build(); const t = setInterval(() => { if (DJ.showArea !== stub) { clearInterval(t); DJ.showArea(area, dong); } }, 50); };
      var stub = DJ.showArea;
    }
  } else start();
})();
