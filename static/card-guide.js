// 카드 읽는 법 형광펜 안내: 소개 화면 '카드 읽는 법' 구역의 카드 한 장 위에서 등급 → 종합 지수 → 항목별 막대 → 순위·가격 → 전체 순으로 짚음.
// - 화면 이동·팝업 없음. 사용자가 '카드 읽는 법 보기'를 눌러야 시작(자동 재생 없음). 어느 단계에서든 건너뛰기·Esc 로 바로 닫힘
// - 설명 글은 아래 1~4번 목록(li)의 글을 그대로 읽어 옴: 글자는 안내와 상관없이 처음부터 문서에 있음. 새 문구는 마지막 한 줄(data-cg-end)뿐
// - 자리는 처음부터 잡혀 있어(안내 칸 두 상태가 같은 칸에 겹쳐 있음) 눌러도 화면이 밀리지 않음
// - 이 기기에 '이미 안내함'만 기억(dj-cardguide). 처음에만 버튼이 눈에 띄고, 그 뒤에도 같은 자리에서 언제든 다시 볼 수 있음
(function () {
  const root = document.querySelector("[data-cg]");
  if (!root) return;
  const KEY = "dj-cardguide";
  const mem = { v: null };
  const read = () => { if (mem.v) return mem.v; try { return localStorage.getItem(KEY) || ""; } catch (e) { return ""; } };
  const write = v => { mem.v = v; try { localStorage.setItem(KEY, v); } catch (e) { /* 이번 화면에서만 기억 */ } };
  const calm = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);

  const wrap = root.closest(".it-ana-left") || root.parentElement;
  const card = wrap.querySelector(".it-ana-card");
  const list = document.querySelectorAll(".it-ana-list li");
  const q = s => root.querySelector(s);
  const startBtn = q("[data-cg-start]"), skipBtn = q("[data-cg-skip]"), nextBtn = q("[data-cg-next]");
  const nameEl = q("[data-cg-name]"), nEl = q("[data-cg-n]"), textEl = q("[data-cg-text]"), dots = [...root.querySelectorAll(".cg-dots i")];
  if (!card || list.length < 4 || !startBtn) return;

  // 단계: 카드 안 구역 표시(data-ga) + 아래 목록 글. 마지막은 카드 전체
  const targets = ["grade", "score", "stats", "foot"].map(k => card.querySelector('[data-ga="' + k + '"]'));
  if (targets.some(t => !t)) return;
  const labelOf = li => { const b = li.querySelector("b"); const t = [...b.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join("").trim(); return t; };
  const steps = [...list].slice(0, 4).map((li, i) => ({ name: labelOf(li), text: li.querySelector("span").textContent.trim(), el: targets[i] }));
  steps.push({ name: "마무리", text: root.dataset.cgEnd || "이렇게 읽으면 돼요.", el: null });

  // 글 칸 높이: 다섯 문장 중 가장 긴 것이 이 화면 폭에서 차지하는 높이로 맞춤 → 단계가 바뀌어도 밀리지 않으면서 빈 칸은 최소.
  // 화면에 안 보이는 복사본으로 재므로 진행 중인 안내 글(aria-live)은 건드리지 않음
  function fit() {
    const w = textEl.getBoundingClientRect().width;
    if (!w) return;
    const m = textEl.cloneNode(false);
    m.removeAttribute("data-cg-text"); m.removeAttribute("aria-live"); m.setAttribute("aria-hidden", "true");
    m.style.cssText = "position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;min-height:0;width:" + w + "px";
    textEl.parentNode.append(m);
    let h = 0;
    steps.forEach(s => { m.textContent = s.text; h = Math.max(h, m.scrollHeight); });
    m.remove();
    if (h) root.style.setProperty("--cg-th", h + "px");
  }
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  let fitRaf = 0;
  addEventListener("resize", () => { cancelAnimationFrame(fitRaf); fitRaf = requestAnimationFrame(fit); });

  const hl = document.createElement("i"); hl.className = "cg-hl"; hl.setAttribute("aria-hidden", "true"); card.append(hl);
  let at = -1, running = false;

  const place = (el, first) => {
    const c = card.getBoundingClientRect();
    const r = (el || card.querySelector(".gcard")).getBoundingClientRect();
    const pad = el ? 6 : 0;
    const x = r.left - c.left - pad, y = r.top - c.top - pad, w = r.width + pad * 2, h = r.height + pad * 2;
    if (first) hl.style.transition = "none";
    hl.style.transform = "translate(" + x + "px," + y + "px) scale(" + (w / 100) + "," + (h / 100) + ")";
    if (first) { void hl.offsetWidth; hl.style.transition = ""; }
  };

  function paint(first) {
    const s = steps[at];
    card.classList.add("cg-on");
    targets.forEach(t => t.classList.toggle("ga-cur", t === s.el));
    card.classList.toggle("cg-all", !s.el);
    place(s.el, first);
    nameEl.textContent = s.name; nEl.textContent = (at + 1) + " / " + steps.length;
    textEl.textContent = s.text;   // 스크린리더: aria-live 영역의 글이 바뀌며 읽힘
    dots.forEach((d, i) => d.classList.toggle("on", i <= at));
    nextBtn.textContent = at === steps.length - 1 ? "다 봤어요" : "다음";
  }

  function open() {
    if (running) return;
    running = true; at = 0;
    root.dataset.state = "run";
    startBtn.setAttribute("aria-expanded", "true");
    if (read() !== "done") write("seen");
    paint(true);
    card.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });
    nextBtn.focus({ preventScroll: true });
    document.addEventListener("keydown", onKey, true);
    card.addEventListener("click", onCard, true);
    addEventListener("resize", onResize);
  }
  function close(finished) {
    if (!running) return;
    running = false; at = -1;
    root.dataset.state = "idle";
    card.classList.remove("cg-on", "cg-all");
    targets.forEach(t => t.classList.remove("ga-cur"));
    document.removeEventListener("keydown", onKey, true);
    card.removeEventListener("click", onCard, true);
    removeEventListener("resize", onResize);
    if (finished) write("done");
    paintIdle();
    startBtn.setAttribute("aria-expanded", "false");
    startBtn.focus({ preventScroll: true });   // 포커스가 안내 흐름을 따라 시작 버튼으로 돌아옴
  }
  const next = () => { if (at >= steps.length - 1) close(true); else { at++; paint(false); } };
  const onKey = e => { if (e.key === "Escape") { e.preventDefault(); close(false); } };
  const onCard = e => { e.preventDefault(); e.stopPropagation(); next(); };   // 안내 중 카드를 누르면 단지 화면으로 가지 않고 다음 단계
  const onResize = () => { if (running) place(steps[at].el, true); };

  function paintIdle() {
    const s = read();
    root.classList.toggle("cg-first", !s);                       // 처음에만 버튼이 눈에 띄는 제안
    startBtn.classList.toggle("primary", !s);
    startBtn.classList.toggle("ghost", !!s);
    startBtn.textContent = s ? "카드 읽는 법 다시 보기" : "카드 읽는 법 보기";
  }

  root.dataset.state = "idle";
  paintIdle();
  startBtn.addEventListener("click", open);
  skipBtn.addEventListener("click", () => close(false));
  nextBtn.addEventListener("click", next);

  // 처음 구역이 화면에 들어오면 '제안했음'만 기록(안내는 시작하지 않음). 다음 방문부터는 눈에 띄는 모양을 쓰지 않음
  if (!read() && typeof IntersectionObserver === "function") {
    const io = new IntersectionObserver(es => {
      if (es.some(e => e.isIntersecting)) { io.disconnect(); setTimeout(() => { if (!read()) write("offered"); }, 4000); }
    }, { threshold: 0.5 });
    io.observe(root);
  }
})();
