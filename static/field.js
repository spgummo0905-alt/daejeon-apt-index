// 현장 모드: 임장 와서 휴대폰으로 이 단지에서 확인할 것을 한 화면에 (단지 페이지 바로가기 줄의 '현장 모드').
// - 내 위치에서 단지까지 거리와 걸어서 걸리는 시간, 카카오맵 길찾기
// - 이 단지 자료로 짚은 체크리스트(언덕·주차·관리비 …)와 기본 항목
// - 부동산에서 들은 호가를 그 평형 시세와 바로 견주기
// - 메모, '다녀왔어요' (관심 화면의 임장 코스·임장 노트와 같은 기록, 이 기기에만)
(function () {
  const sheet = document.getElementById("field-sheet");
  const opens = document.querySelectorAll("[data-field]");
  if (!sheet || !opens.length) return;
  const { el } = DJ;
  const slug = sheet.dataset.slug, name = sheet.dataset.name, la = +sheet.dataset.la, ln = +sheet.dataset.ln;
  const region = document.body.dataset.region || "";
  const body = sheet.querySelector("[data-fm-body]");
  let v = DJ.visit(slug), built = false, back = null;

  const eok = m => (m >= 10000 ? (+(m / 10000).toFixed(2)) + "억" : Math.round(m).toLocaleString() + "만");   // 내가 들은 호가: 입력한 값 그대로 2자리
  const eokRef = m => (m >= 10000 ? (+(m / 10000).toFixed(1)) + "억" : Math.round(m).toLocaleString() + "만");   // 추정 시세: 다른 화면과 같은 1자리
  const dist = m => (m < 1000 ? Math.round(m) + "m" : (m / 1000).toFixed(1) + "km");
  const walk = m => DJ.walkMin(m);   // 직선거리 → 걸어서 몇 분 (app.js 공통 계산)
  const meters = (a1, o1, a2, o2) => {
    const r = x => x * Math.PI / 180, h = Math.sin(r(a2 - a1) / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(r(o2 - o1) / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  };
  const keep = () => { const ok = DJ.saveVisit(slug, v); if (ok) saveMark(); return ok; };
  // 저장이 실제로 됐을 때만 true. 실패하면 부르는 쪽이 화면과 기록을 원래대로 돌립니다 (실패 알림은 DJ.save 가 띄움).
  // 계정을 연결하는 중에는 DJ.save 가 조용히 false 만 주므로 그때만 여기서 알려요.
  function persist() {
    const ok = keep();
    if (!ok && DJ.sync && DJ.sync.linking) DJ.toast("잠시 뒤 다시 해 주세요", "계정을 연결하는 중이라 지금은 저장할 수 없어요.", 5000);
    return ok;
  }
  // 사진 올리기·지우기가 실패한 이유를 알아듣기 쉽게 (다시 하면 되는지, 로그인이 필요한지)
  const photoWhy = e => e && e.status === 413 ? "사진이 너무 커요. 더 작은 사진으로 해 주세요."
    : e && (e.status === 401 || e.status === 403) ? "로그인이 풀렸을 수 있어요. 다시 로그인해 주세요."
    : (e instanceof TypeError || navigator.onLine === false) ? "인터넷 연결을 확인하고 다시 해 주세요."
    : "잠시 뒤 다시 해 주세요.";

  // 저장 상태 한 줄: 이 기기에 저장 / 계정에 보내는 중 / 계정에도 저장 / 계정 저장 실패(기기에는 있음)를 실제 결과로만 구분 (저장 확인 전에는 '저장'이라고 쓰지 않음)
  let pending = false, saveEl = null, retryBtn = null;
  let beenBtn = null, fmProg = [0, 0], bar = null, pcard = null;   // 고정 줄이 비춰 보는 값(진행·'다녀왔어요' 단추)
  function saveMark() { pending = !!(DJ.sync && DJ.sync.user); paintSave(); }
  function paintSave() {
    if (!saveEl) return;
    const u = DJ.sync && DJ.sync.user, s = u && DJ.sync.state;
    let t, bad = false, ok = false;
    if (!u) t = "이 기기에 저장돼요 · 로그인하면 계정에도 보관할 수 있어요.";
    else if (s === "error") { t = "계정에는 보내지 못했어요. 이 기기에는 저장돼 있어요."; bad = true; }
    else if (pending || s === "busy") t = "이 기기에 저장됨 · 계정에 보내는 중…";
    else { t = "이 기기와 내 계정에 저장됐어요."; ok = true; }   // 체크 표시는 이 문장(실제로 저장이 끝난 경우)일 때만
    saveEl.firstChild.textContent = t; saveEl.classList.toggle("bad", bad); saveEl.classList.toggle("ok", ok); saveEl.classList.toggle("busy", !!u && !bad && !ok);   // 계정에 보내는 동안만 돌아가는 표시(끝 표시는 기존 '저장됐어요' 문장 그대로)
    retryBtn.hidden = !bad;
    paintBar();
  }
  // 아래 고정 줄: 진행 n/N · 저장 상태 문구 · '오늘 다녀왔어요'. 값은 기존 칸(체크 수·저장 문구·다녀왔어요 단추)을 그대로 읽어 비추고, 단추는 기존 단추를 눌러 줄 뿐이라 저장 확인 뒤에만 켜지는 규칙이 같다
  function buildBar() {
    if (bar) { paintBar(); return; }
    bar = el("div", "fm-bar"); bar.dataset.fmBar = "";
    const st = el("div", "fm-bar-st"), prog = el("b", "", ""), save = el("span", "", "");
    prog.dataset.fbProg = ""; save.dataset.fbSave = ""; save.setAttribute("aria-hidden", "true");   // 같은 문구는 위 칸의 role=status 가 이미 읽어 줌
    st.append(prog, save);
    const retry = el("button", "btn sm fm-bar-retry", "다시 보내기"); retry.type = "button"; retry.hidden = true; retry.dataset.fbRetry = "";
    retry.addEventListener("click", () => retryBtn && retryBtn.click());
    const go = el("button", "btn primary fm-bar-go", "오늘 다녀왔어요"); go.type = "button"; go.dataset.fbGo = "";
    go.addEventListener("click", () => beenBtn && beenBtn.click());
    bar.append(st, retry, go);
    body.after(bar);
    // 시안(D2): 위쪽 진행 카드 — 제목 · n/N · 막대. 값은 아래 체크리스트가 세는 fmProg 를 그대로 비춤(새 계산·저장 없음, 저장 성공 표시와 무관)
    pcard = el("div", "fm-pcard"); pcard.dataset.fmPcard = ""; pcard.hidden = true;
    const ph = el("div", "fm-pcard-h"), pt = el("b", "", "오늘의 현장 체크"), pn = el("span", "", "");
    pn.dataset.fpN = ""; ph.append(pt, pn);
    const rail = el("span", "fm-rail"), fill = el("i", ""); fill.dataset.fpFill = ""; rail.append(fill); rail.setAttribute("aria-hidden", "true");
    pcard.append(ph, rail, el("small", "", "확인한 항목 수예요. 저장 상태는 아래 줄에 따로 표시해요."));
    body.before(pcard);
    paintBar();
  }
  function paintBar() {
    if (!bar) return;
    if (pcard) {
      const [n, all] = fmProg; pcard.hidden = !all;
      if (all) { pcard.querySelector("[data-fp-n]").textContent = `${n}/${all}`; pcard.querySelector("[data-fp-fill]").style.width = Math.round(n / all * 100) + "%"; pcard.classList.toggle("done", n === all); }
    }
    bar.querySelector("[data-fb-prog]").textContent = fmProg[1] ? `체크 ${fmProg[0]}/${fmProg[1]}` : "현장 기록";
    const sv = saveEl && saveEl.firstChild ? saveEl.firstChild.textContent : "";
    bar.querySelector("[data-fb-save]").textContent = sv;
    const bad = !!(saveEl && saveEl.classList.contains("bad"));
    bar.classList.toggle("bad", bad);
    bar.querySelector("[data-fb-retry]").hidden = !bad;
    const go = bar.querySelector("[data-fb-go]");
    if (beenBtn) { go.textContent = beenBtn.textContent; go.classList.toggle("on", beenBtn.classList.contains("on")); go.setAttribute("aria-pressed", beenBtn.getAttribute("aria-pressed") || "false"); }
  }
  document.addEventListener("dj:sync-state", e => { if (e.detail === "saved") pending = false; paintSave(); });
  function open() {
    if (!built) { built = true; DJ.data().then(d => build(d.bySlug[slug], d)).catch(() => build(null)); }
    if (!back) {
      back = el("div", "sheet-back");
      back.hidden = true;
      back.addEventListener("click", close);
      document.body.append(back);
    }
    back.hidden = false; sheet.hidden = false;
    requestAnimationFrame(() => { back.classList.add("on"); sheet.classList.add("on"); });
    document.addEventListener("keydown", esc);
    setTimeout(() => sheet.querySelector("h3").focus(), 60);
  }
  function close() {
    if (window.DJWorkspaceEmbed) { DJWorkspaceEmbed.send("close"); return; }
    if (DJ.hasVisitLogDraft?.() && !confirm("아직 저장하지 않은 방문 기록이 있어요. 현장 체크를 닫을까요?")) return;
    back.classList.remove("on"); sheet.classList.remove("on");
    setTimeout(() => { back.hidden = true; sheet.hidden = true; }, DJ.calm ? 0 : 220);
    document.removeEventListener("keydown", esc);
    if (location.hash === "#field") history.replaceState(null, "", location.pathname + location.search);
  }
  function esc(e) { if (e.key === "Escape") close(); }
  // 기본 기록은 비회원도 기기에 저장. 계정 전환 중인 경우에만 입력을 기다립니다.
  opens.forEach(b => b.addEventListener("click", () => { if (!DJ.askLogin("현장 모드")) open(); }));
  sheet.querySelectorAll("[data-fm-close]").forEach(b => b.addEventListener("click", close));

  function section(title, sub) {
    const s = el("section", "fm-sec");
    const h = el("h4", "", title);
    s.append(h);
    if (sub) s.append(el("p", "fm-sub", sub));
    return s;
  }

  let last = null, journal = null;
  function build(c, d) {
    last = [c, d];
    journal = DJVisitLogUI({ region, slug, names: { [slug]: name }, data: d, defaultProjectId: window.DJWorkspaceEmbed?.projectId });
    DJ.hasVisitLogDraft = journal.dirty;
    body.replaceChildren(...[checks(c), quotes(c), course(c, d), where(c), photos(), memo(), journal.element].filter(Boolean));
    buildBar();   // 아래 고정 줄(진행·저장 상태·다녀왔어요): 기존 칸의 상태를 비춰 보일 뿐, 저장 코드는 그대로
    if (DJ.paintSync) DJ.paintSync();
  }

  // 0. 임장 코스: 이 단지가 내 코스의 몇 번째인지, 다음 단지까지 거리·길찾기, 이전·다음 단지 현장 모드로 바로
  //    (하루에 여러 단지를 돌 때 관심 화면으로 돌아가지 않고 현장에서 이어 가게). 코스에 없으면 넣기
  function course(c, d) {
    if (!c || !d || c.la == null) return null;
    const { mode, stops } = DJ.courseStops(d), sp = DJ.SPEED[mode];
    const k = stops.findIndex(x => x.s === slug);
    const hm = m => m < 60 ? `${m}분` : `${Math.floor(m / 60)}시간${m % 60 ? " " + (m % 60) + "분" : ""}`;
    const redraw = () => document.dispatchEvent(new CustomEvent("dj:course"));   // 아래 dj:course 에서 다시 그림
    let s;
    if (k < 0 || stops.length < 2) {
      s = section("임장 코스", "여러 단지를 둘러본다면 코스에 넣어 가까운 순서대로 다니세요. 다음 단지까지 거리와 길찾기가 여기에 나와요.");
      s.dataset.course = "";
      const add = el("button", "btn", "이 단지를 임장 코스에 넣기");
      add.type = "button";
      add.addEventListener("click", () => {
        if (DJ.addToCourse([slug]) < 0) { DJ.toast("임장 코스가 꽉 찼어요", "관심 화면의 임장 코스에서 한 곳을 빼고 다시 넣어 주세요"); return; }
        DJ.toast("임장 코스에 넣었어요", "코스의 다른 단지와 가까운 순서로 묶었어요");
        redraw();
      });
      s.append(add);
      return s;
    }
    s = section(`임장 코스 ${k + 1}/${stops.length}`, null);
    s.classList.add("fm-course");
    s.dataset.course = "";
    const nx = stops[k + 1], pv = stops[k - 1];
    if (nx) {
      const km = DJ.km(c, nx), m = km < 1 ? Math.round(km * 1000 / 10) * 10 + "m" : km.toFixed(1) + "km";
      const leg = el("p", "fm-leg", `다음 ${nx.n}까지 ${m} · ${sp.label} 약 ${hm(DJ.moveMin(km, mode))}`);
      const go = el("a", "fm-leg-go", "길찾기 ›");
      go.href = `https://map.kakao.com/link/from/${encodeURIComponent(c.n)},${c.la},${c.ln}/to/${encodeURIComponent(nx.n)},${nx.la},${nx.ln}`;
      go.target = "_blank"; go.rel = "noopener";
      leg.append(" ", go);
      s.append(leg);
    } else {
      s.append(el("p", "fm-leg", "코스의 마지막 단지예요. 오늘 둘러본 기록은 관심 화면의 임장 노트에서 다시 볼 수 있어요."));
    }
    const nav = el("div", "fm-cnav");
    const to = (x, label, cls) => {
      const a = el("a", "fm-cgo " + cls);
      a.href = DJ.href(x) + "#field";
      a.append(el("small", "", label), el("b", "", x.n));
      return a;
    };
    if (pv) nav.append(to(pv, "← 이전 단지", "prev"));
    if (nx) nav.append(to(nx, "다음 단지 →", "next"));
    else {
      const a = el("a", "fm-cgo next");
      a.href = (window.DJ_ROOT || "") + "my.html#notes";
      a.append(el("small", "", "다 둘러봤다면"), el("b", "", "임장 노트 보기"));
      nav.append(a);
    }
    s.append(nav);
    return s;
  }

  // 1. 어디쯤: 역에서 단지까지(자료), 내 위치에서 단지까지(누르면), 길찾기
  function where(c) {
    const s = section("지금 어디쯤", null);
    const box = el("div", "fm-loc");
    if (c && c.f && c.f.subway != null && c.stn)
      box.append(el("p", "", `${c.stn}에서 단지까지 직선 ${dist(c.f.subway)} · 걸어서 약 ${walk(c.f.subway)}분`));
    const me = el("p", "fm-me", "");
    me.hidden = true;
    const row = el("div", "fm-row");
    const b = el("button", "btn", "내 위치에서 거리 보기");
    b.type = "button";
    b.addEventListener("click", () => {
      if (!navigator.geolocation) { me.hidden = false; me.textContent = "이 브라우저는 위치를 알려 주지 않아요."; return; }
      b.disabled = true; b.textContent = "위치 찾는 중…";
      navigator.geolocation.getCurrentPosition(p => {
        const m = meters(p.coords.latitude, p.coords.longitude, la, ln);
        me.hidden = false;
        me.textContent = m < 60 ? "지금 단지 바로 앞이에요." :
          m <= 3000 ? `여기서 단지까지 직선 ${dist(m)} · 걸어서 약 ${walk(m)}분` : `여기서 단지까지 직선 ${dist(m)}`;
        b.disabled = false; b.textContent = "다시 재기";
      }, () => {
        me.hidden = false; me.textContent = "위치를 가져오지 못했어요. 휴대폰 설정에서 위치 권한을 확인해 주세요.";
        b.disabled = false; b.textContent = "내 위치에서 거리 보기";
      }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
    });
    const go = el("a", "btn", "카카오맵 길찾기 ›");
    go.href = `https://map.kakao.com/link/to/${encodeURIComponent(name)},${la},${ln}`;
    go.target = "_blank"; go.rel = "noopener";
    row.append(b, go);
    box.append(me, row);
    s.append(box);
    if (!(la && ln)) s.hidden = true;
    return s;
  }

  // 2. 체크리스트: 이 단지 자료로 짚은 항목을 먼저, 기본 항목은 접어서
  function checks(c) {
    const items = c ? DJ.visitItems(c, region) : [];
    const s = section("현장 체크리스트", items.length ? "숫자로 본 이 단지의 약점부터 직접 확인해 보세요." : null);
    const cnt = el("span", "fm-cnt");
    s.querySelector("h4").append(cnt);
    const paint = () => { const [n, all] = DJ.visitDone(v, items); cnt.textContent = `${n}/${all}`; cnt.classList.toggle("done", n === all); fmProg = [n, all]; paintBar(); };
    const row = (txt, why, on, set) => {
      const lab = el("label", "fm-chk" + (why ? " mine" : ""));
      const cb = el("input"); cb.type = "checkbox"; cb.checked = on;
      cb.addEventListener("change", () => {
        const was = !cb.checked;
        set(cb.checked);
        if (!persist()) { set(was); cb.checked = was; }   // 저장하지 못하면 체크도 되돌려 화면과 기록이 같게
        paint();
      });
      const t = el("span", "", txt);
      if (why) t.append(el("small", "", why));
      lab.append(cb, t);
      return lab;
    };
    if (items.length) {
      const mine = el("div", "fm-list");
      items.forEach(([id, txt, why]) => mine.append(row(txt, why, !!v.x[id], on => { v.x[id] = on; })));
      s.append(mine);
    }
    const det = el("details", "fm-basic");
    if (!items.length) det.open = true;
    det.append(el("summary", "", `기본 체크 ${DJ.CHECK.length}가지`));
    const list = el("div", "fm-list");
    DJ.CHECK.forEach((txt, i) => list.append(row(txt, "", !!v.c[i], on => { v.c[i] = on; })));
    det.append(list);
    s.append(det);
    paint();
    return s;
  }

  // 3. 들은 호가 적기: 평형 시세와 견줘 비싼지·싼지 바로
  function quotes(c) {
    const tp = (c && c.tp || []).slice().sort((a, b) => a[0] - b[0]);
    const s = section("들은 호가 적기", tp.length ? "부동산에서 들은 호가를 적으면 그 평형의 추정 시세와 비교합니다." : "부동산에서 들은 호가를 적어 두세요.");
    const form = el("form", "fm-qform");
    const py = el("select");
    py.setAttribute("aria-label", "평형");
    if (tp.length) tp.forEach(([p, price]) => { const o = el("option", "", `${p}평 · 시세 ${eokRef(price)}`); o.value = p; py.append(o); });
    else { const o = el("option", "", "평형"); o.value = ""; py.append(o); py.hidden = true; }
    const fl = el("input"); fl.type = "number"; fl.inputMode = "numeric"; fl.min = "1"; fl.max = "99"; fl.placeholder = "층"; fl.setAttribute("aria-label", "층");
    const q = el("input"); q.type = "text"; q.inputMode = "decimal"; q.placeholder = "호가 (억, 예: 7.9)"; q.setAttribute("aria-label", "호가 (억 원)");
    const add = el("button", "btn primary", "적기"); add.type = "submit";
    form.append(py, fl, q, add);
    const ul = el("ul", "fm-qlist");
    const price = p => (tp.find(t => String(t[0]) === String(p)) || [])[1];
    const draw = () => {
      ul.replaceChildren();
      v.q.forEach((e, i) => {
        const [p, f, won, day] = e, ref = price(p);
        const li = el("li", "");
        li.append(el("b", "", eok(won)), el("span", "", [p ? p + "평" : "", f ? f + "층" : "", day ? day.slice(5).replace("-", ".") : ""].filter(Boolean).join(" · ")));
        if (ref) {
          const d = won / ref - 1, pct = Math.round(d * 100);
          li.append(el("span", "fm-vs " + (pct > 2 ? "up" : pct < -2 ? "down" : ""), pct === 0 ? "시세와 같아요" : `시세보다 ${pct > 0 ? "+" : "−"}${Math.abs(pct)}%`));
        }
        const del = el("button", "fm-del", "×"); del.type = "button"; del.setAttribute("aria-label", "이 호가 지우기");
        del.addEventListener("click", () => {
          const [gone] = v.q.splice(i, 1);
          if (!persist()) v.q.splice(i, 0, gone);
          draw();
        });
        li.append(del);
        ul.append(li);
      });
      ul.hidden = !v.q.length;
    };
    form.addEventListener("submit", e => {
      e.preventDefault();
      const won = Math.round(parseFloat(String(q.value).replace(",", ".")) * 10000);
      if (!(won > 0)) { q.focus(); return; }
      const prevQ = v.q;
      v.q = [[py.value || "", parseInt(fl.value, 10) || "", won, DJ.today()], ...v.q].slice(0, 20);
      if (!persist()) { v.q = prevQ; q.focus(); return; }   // 저장하지 못하면 적은 값을 그대로 남겨 다시 누를 수 있게
      draw();
      q.value = ""; fl.value = "";
    });
    s.append(form, ul);
    draw();
    return s;
  }

  // 4. 현장 사진: 주차장·동 간격·언덕처럼 말로 남기기 어려운 것을 사진으로 (로그인하면 계정에, 1280px 로 줄이고 위치 정보 없이)
  // v.p = [[경로, 찍은 날]] (12장까지). 저장소가 없는 사이트면 칸을 만들지 않음
  const MAXP = 12;
  async function shrink(file) {
    const src = await createImageBitmap(file).catch(() => null) || await new Promise((ok, no) => {
      const img = new Image(); img.onload = () => ok(img); img.onerror = no; img.src = URL.createObjectURL(file);
    });
    const k = Math.min(1, 1280 / Math.max(src.width, src.height));
    const cv = el("canvas"); cv.width = Math.round(src.width * k); cv.height = Math.round(src.height * k);
    cv.getContext("2d").drawImage(src, 0, 0, cv.width, cv.height);
    return new Promise(ok => cv.toBlob(ok, "image/jpeg", 0.8));
  }
  function photos() {
    if (!DJ.sb) return null;
    const s = section("현장 사진", null);
    s.dataset.feature = "photos";   // 관리자 화면에서 끄면 감춤
    if (!(DJ.sync && DJ.sync.user)) {
      s.append(el("p", "fm-sub", "카카오로 로그인하면 주차장·동 간격·언덕 같은 현장 사진을 이 단지 노트에 남길 수 있어요."));
      const go = el("button", "btn", "로그인하고 사진 남기기"); go.type = "button";
      go.addEventListener("click", () => { close(); DJ.loginPrompt("현장 사진"); });
      s.append(go);
      return s;
    }
    s.append(el("p", "fm-sub", "말로 남기기 어려운 걸 찍어 두세요. 위치 정보 없이 줄여서 계정에 저장하고, 로그인한 나만 볼 수 있어요. 공유 링크로는 보이지 않아요."));
    const grid = el("div", "fm-photos");
    const pick = el("label", "fm-ph-add");
    const inp = el("input"); inp.type = "file"; inp.accept = "image/*"; inp.multiple = true; inp.hidden = true;
    pick.append(el("span", "", "＋"), el("small", "", "사진"), inp);
    const draw = () => {
      grid.replaceChildren();
      (v.p || []).forEach(([path], i) => {
        const fig = el("figure", "fm-ph");
        const a = el("a"); a.href = DJ.photoUrl(path); a.target = "_blank"; a.rel = "noopener";
        const img = el("img"); DJ.photoSet(img, path); img.alt = `${name} 현장 사진 ${i + 1}`; img.loading = "lazy";
        a.append(img);
        const del = el("button", "fm-ph-del", "×"); del.type = "button"; del.setAttribute("aria-label", "이 사진 지우기");
        del.addEventListener("click", async () => {
          if (del.disabled || !confirm("이 사진을 지울까요?")) return;
          del.disabled = true;
          const at = (v.p || []).findIndex(x => x[0] === path);
          if (at < 0) { draw(); return; }
          const [gone] = v.p.splice(at, 1);
          if (!persist()) { v.p.splice(at, 0, gone); del.disabled = false; return; }   // 기록을 못 바꾸면 파일도 지우지 않음
          draw();
          try { await DJ.photoDel([path]); }
          catch (e) {   // 서버에서 못 지웠으면 사진을 다시 돌려놓고, 왜 안 됐는지와 다시 하는 법을 알림
            v = DJ.visit(slug);
            v.p = v.p || [];
            if (!v.p.some(x => x[0] === path)) { v.p.splice(Math.min(at, v.p.length), 0, gone); persist(); }
            draw();
            DJ.toast("사진을 지우지 못했어요", photoWhy(e), 6000);
          }
        });
        fig.append(a, del);
        grid.append(fig);
      });
      if ((v.p || []).length < MAXP) grid.append(pick);
    };
    inp.addEventListener("change", async () => {
      const files = Array.from(inp.files || []).slice(0, MAXP - (v.p || []).length);
      inp.value = "";
      for (const f of files) {
        const wait = el("figure", "fm-ph wait", "올리는 중…");
        grid.insertBefore(wait, pick);
        try {
          const path = await DJ.photoPut(slug, await shrink(f));
          v = DJ.visit(slug);   // 그사이 바뀐 기록 위에
          const prevP = v.p || [];
          v.p = prevP.concat([[path, DJ.today()]]).slice(0, MAXP);
          if (!persist()) { v.p = prevP; DJ.photoDel([path]).catch(() => {}); }   // 기록에 못 남긴 파일이 서버에 혼자 남지 않게
        } catch (e) {
          DJ.toast("사진을 올리지 못했어요", photoWhy(e), 6000);
        }
        wait.remove();
        draw();
      }
    });
    draw();
    s.append(grid);
    return s;
  }

  // 방문을 마쳤다고 표시한 직후: 다음 단지(코스에 있으면)와 다녀온 뒤 정리로 가는 길을 알림에 붙입니다. 자동으로 이동하지 않아요.
  function nextAfterVisit() {
    if (document.querySelector(".fm-done:not([hidden])")) return;   // V6-5 완료 카드가 이미 다음 할 일을 말하므로 같은 안내를 알림으로 또 띄우지 않음(서로 다른 단지를 가리킬 수도 있었음)
    const root = window.DJ_ROOT || "";
    DJ.data().then(d => {
      const { stops } = DJ.courseStops(d), k = stops.findIndex(x => x.s === slug), nx = k >= 0 ? stops[k + 1] : null;
      if (nx) DJ.toast("다녀온 것으로 기록했어요", `다음 단지는 ${nx.n}이에요.`, 8000, { label: `${nx.n} 현장 모드 →`, href: DJ.href(nx) + "#field" });
      else DJ.toast("다녀온 것으로 기록했어요", "다녀온 곳을 모아 확인한 것과 못 확인한 것을 볼 수 있어요.", 8000, { label: "다녀온 뒤 정리 보기 →", href: root + "projects.html" });
    }).catch(() => DJ.toast("다녀온 것으로 기록했어요", "관심 화면의 임장 노트에서 다시 볼 수 있어요."));
  }

  // 코스 완주 색종이: 코스(2곳 이상)의 모든 단지에 '다녀온 날'이 저장된 바로 그 순간, 완료 카드 위에서 작게 한 번.
  // - 방금 저장이 확인된 '다녀왔어요'일 때만 부름(저장 실패·되돌림에서는 아님). 같은 코스는 이 탭에서 한 번만(sessionStorage), 움직임 줄이기면 없음
  // - 조각 12개, 가는 직사각형, 브랜드 색 네 가지. transform·opacity 만, 600ms(퍼지는 데 400ms + 사라지는 데 200ms), 사이트 공통 곡선. 누를 수 없고 화면 읽기 도구에는 숨김
  function courseConfetti() {
    if (DJ.calm || !Element.prototype.animate) return;
    DJ.data().then(d => {
      const stops = DJ.courseStops(d).stops;
      if (stops.length < 2 || !stops.every(c => (DJ.visit(c.s) || {}).d)) return;
      const key = "djdex:confetti:" + stops.map(c => c.s).sort().join(",");
      try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1"); } catch (e) { return; }
      const card = document.querySelector(".fm-done:not([hidden])"); if (!card) return;
      const box = el("span", "cf-box"); box.setAttribute("aria-hidden", "true");
      const pieces = [];
      for (let i = 0; i < 12; i++) {
        const a = (-90 + (i - 5.5) * 14) * Math.PI / 180, r = 70 + (i % 4) * 22;   // 위쪽으로 부채꼴로 퍼짐
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        const c = el("i", "cf-p cf-" + (i % 4)); box.append(c);
        pieces.push(c.animate([{ transform: "translate(0, 0) rotate(0deg)", opacity: 1 }, { transform: `translate(${x}px, ${y + 46}px) rotate(${(i % 2 ? 1 : -1) * (120 + i * 17)}deg)`, opacity: 1, offset: 0.67 }, { transform: `translate(${x * 1.08}px, ${y + 70}px) rotate(${(i % 2 ? 1 : -1) * (160 + i * 17)}deg)`, opacity: 0 }], { duration: 600, delay: i * 12, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" }));
      }
      card.append(box);
      Promise.all(pieces.map(a => a.finished.catch(() => {}))).then(() => box.remove());
      setTimeout(() => box.remove(), 2500);   // 안전장치
    }).catch(() => {});
  }

  // 5. 메모와 '다녀왔어요'
  function memo() {
    const s = section("단지 공통 메모", "여러 번 방문해도 계속 참고할 내용을 적어 두세요. 이번 방문만의 느낌은 아래 날짜별 기록에 따로 남길 수 있어요.");
    const t = el("textarea", "fm-memo");
    t.rows = 3; t.placeholder = "동·층·향, 단지 분위기, 부동산에서 들은 이야기";
    t.setAttribute("aria-label", name + " 메모");
    t.value = v.m || "";
    // 다른 기기의 메모와 합쳐졌으면 열려 있는 칸도 합쳐진 글로 (옛 글로 다시 덮어쓰지 않게)
    document.addEventListener("dj:merged", e => { if ((e.detail || []).includes("visit:" + slug)) { v = DJ.visit(slug); t.value = v.m || ""; } });
    t.addEventListener("input", () => { v.m = t.value; keep(); });   // 못 남기면 DJ.save 가 알려요. 입력한 글은 칸에 그대로 남아 있어요
    const been = el("button", "btn fm-been", "");
    been.type = "button";
    const stamp = el("span", "fm-stamp"), again = el("a", "btn ghost fm-again", "다녀온 기록으로 다시 비교하기 ›");
    // 완료 카드: '오늘 다녀왔어요'가 실제로 저장된 직후에만 보임(저장 실패·끄기에는 안 보임). 새 값·계산 없음
    const done = el("div", "fm-done"); done.hidden = true; done.setAttribute("role", "status");
    const doneIc = el("span", "fm-done-ic"); doneIc.setAttribute("aria-hidden", "true");
    doneIc.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 12.5l4 4 8-9"/></svg>';
    const doneT = el("b", "fm-done-t", ""), doneS = el("span", "fm-done-s", "이 기기에 저장됐어요."), doneL = el("span", "fm-done-l", "");
    const doneGo = el("a", "btn primary fm-done-go", "내 카드첩에서 보기"); doneGo.href = (window.DJ_ROOT || "") + "cards.html";
    const doneCards = el("a", "btn ghost fm-done-cards", "내 카드첩에서 보기"); doneCards.href = doneGo.href; doneCards.hidden = true;
    // V6-1 큰 버튼은 다음 할 일로: 프로젝트 안에서 열었으면 그 후보 순서, 아니면 내 임장 코스 순서에서 아직 안 간 다음 단지 → 없으면 '다녀온 것 정리하기'. 카드첩은 작은 버튼으로 남김
    const nextStep = () => DJ.data().then(d => {
      const pid = window.DJWorkspaceEmbed?.projectId, proj = pid && window.DJProjects ? DJProjects.read(pid) : null;
      const order = proj ? proj.slugs.filter(s => d.bySlug[s]) : DJ.courseStops(d).stops.map(c => c.s);
      const nx = DJProjectFlow.nextUnvisited(order, slug, new Set(order.filter(s => (DJ.visit(s) || {}).d)));
      const root = window.DJ_ROOT || "";
      if (nx && d.bySlug[nx]) { doneGo.textContent = `다음: ${order.indexOf(nx) + 1}번 ${d.bySlug[nx].n} 현장 체크`; doneGo.href = DJ.href(d.bySlug[nx]) + "#field"; }
      else { doneGo.textContent = "다녀온 것 정리하기"; doneGo.href = root + "projects.html"; }
      doneCards.hidden = false;
    }).catch(() => {});
    // V6-5 내 표시 세 버튼: 프로젝트 안에서 열었고 이 단지가 그 후보일 때만(어느 프로젝트의 표시인지 알 수 있을 때). 안 눌러도 아무 일 없음. 같은 기록(pick:<프로젝트>)에 저장
    const picks = (() => {
      const pid = window.DJWorkspaceEmbed?.projectId, P = window.DJProjectPicks;
      if (!pid || !P) return null;
      const row = el("div", "fm-pick"), lab = el("span", "fm-pick-t", "내 표시"), btns = el("div", "fm-pick-b"), msg = el("p", "fm-pick-n"); msg.setAttribute("role", "status");
      const inProject = () => { const pr = window.DJProjects ? DJProjects.read(pid) : null; return !!pr && pr.slugs.includes(slug); };
      const paint = (saved) => {
        const cur = P.get(pid, slug), at = P.when(pid, slug);
        btns.querySelectorAll("button").forEach(b => { const on = b.dataset.state === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
        msg.textContent = cur && saved ? `저장됨 · ${new Date(at).getMonth() + 1}.${new Date(at).getDate()}` : "";
      };
      P.STATES.forEach(st => {
        const b = el("button", "fm-pick-btn", P.LABEL[st]); b.type = "button"; b.dataset.state = st; b.setAttribute("aria-label", `${name} ${P.LABEL[st]}`);
        b.addEventListener("click", () => {
          const next = P.get(pid, slug) === st ? "" : st;
          if (!P.set(pid, slug, next)) { paint(false); msg.textContent = "저장하지 못했어요. 다시 눌러 주세요."; return; }   // 저장 확인 전에는 채우지 않음
          paint(true);
        });
        btns.append(b);
      });
      row.append(lab, btns, msg);
      return { row, show() { row.hidden = !inProject(); paint(false); } };
    })();
    // 언더레이(저장 뒤): 완료 카드의 큰 버튼이 '다음 단지'를 이미 말하면 같은 제안을 또 하지 않음. 코스·프로젝트에 이어 갈 곳이 없을 때만, 관심 단지 중 아직 안 가 본 곳을 사실대로 이어 줌(앱이 고르지 않음)
    const under = el("aside", "underlay"); under.hidden = true;
    const underNext = () => {
      const U = window.DJUnderlay;
      if (!U) return;
      DJ.data().then(d => {
        const pid = window.DJWorkspaceEmbed?.projectId, proj = pid && window.DJProjects ? DJProjects.read(pid) : null;
        const order = proj ? proj.slugs.filter(s => d.bySlug[s]) : DJ.courseStops(d).stops.map(c => c.s);
        const went = new Set(d.complexes.filter(c => (DJ.visit(c.s) || {}).d).map(c => c.s));
        if (DJProjectFlow.nextUnvisited(order, slug, went)) { U.hide(under); return; }
        const left = DJ.favs().filter(s => s !== slug && d.bySlug[s] && !went.has(s));
        if (!left.length) { U.hide(under); return; }
        U.show(under, { id: "fm", title: `아직 안 가 본 관심 단지가 ${left.length}곳 있어요`, sub: "다음에 둘러볼 곳을 이어서 볼 수 있어요. 이 기록은 이미 저장됐어요.",
          links: left.slice(0, 3).map(s => ({ href: DJ.href(d.bySlug[s]) + "#field", label: d.bySlug[s].n + " 현장 체크" })) });
      }).catch(() => U.hide(under));
    };
    done.append(doneIc, doneT, doneS, doneL, doneGo);
    if (picks) done.append(picks.row);
    done.append(doneCards);
    const showDone = () => {   // 다녀온 단지가 이 하나뿐이면 '첫 임장'. 같은 기기의 저장된 기록만 셈
      DJ.data().then(d => {
        const n = d.complexes.filter(c => (DJ.visit(c.s) || {}).d).length;
        doneT.textContent = n <= 1 ? "첫 임장 기록이 남았어요!" : "임장 기록이 남았어요";
      }).catch(() => { doneT.textContent = "임장 기록이 남았어요"; });
      doneT.textContent = "임장 기록이 남았어요";
      doneL.textContent = name + " · " + v.d.slice(5).replace("-", ".") + " 방문 도장";
      done.hidden = false; nextStep(); underNext(); if (picks) picks.show();
      if (!DJ.calm) { done.classList.remove("in"); void done.offsetWidth; done.classList.add("in"); }
      done.scrollIntoView({ block: "nearest", behavior: DJ.calm ? "auto" : "smooth" });
    };
    stamp.hidden = again.hidden = true;
    again.href = (window.DJ_ROOT || "") + "compare.html?a=" + encodeURIComponent(slug);
    const paint = (fresh) => {
      stamp.hidden = again.hidden = !v.d;   // 저장이 확인된 '다녀옴'일 때만 도장·다시 비교를 보임
      if (v.d) { stamp.textContent = "다녀옴 " + v.d.slice(5).replace("-", "."); stamp.classList.remove("pop"); if (fresh) { void stamp.offsetWidth; stamp.classList.add("pop"); } }
      been.textContent = v.d ? `${v.d.slice(5).replace("-", ".")} 다녀왔어요 ✓` : "오늘 다녀왔어요";
      been.classList.toggle("on", !!v.d);
      been.setAttribute("aria-pressed", v.d ? "true" : "false");
      beenBtn = been; paintBar();
    };
    been.addEventListener("click", () => {
      const was = !!v.d, prev = v.d;
      if (v.d) delete v.d; else v.d = DJ.today();
      if (!persist()) { if (prev) v.d = prev; else delete v.d; paint(); return; }   // 저장하지 못했으면 '다녀왔어요'도 켜지 않고 안내도 하지 않음
      paint(!was);
      done.hidden = true;
      if (!was) showDone();   // 완료 카드: 저장이 확인된 뒤 켠 순간에만
      if (!was) courseConfetti();   // 코스의 마지막 단지까지 다녀온 순간에만(아래 조건 참고)
      if (!was) nextAfterVisit();   // '다녀왔어요'를 켠 순간에만. 끌 때는 아무 안내도 하지 않음
    });
    paint();
    const note = el("p", "fm-note", "기록은 이 기기의 브라우저에만 남아요. 관심 화면의 '임장 노트'와 '임장 코스'에서 다시 볼 수 있어요.");
    note.dataset.syncNote = "";   // 카카오로 로그인했으면 sync.js 가 '계정에 저장돼요'로 바꿈
    const dated = el("button", "btn ghost", "이번 방문 따로 남기기"); dated.type = "button";
    dated.addEventListener("click", () => journal?.element.querySelector("textarea")?.focus());
    saveEl = el("p", "fm-save"); saveEl.setAttribute("role", "status");
    saveEl.append(document.createTextNode(""));
    retryBtn = el("button", "btn sm fm-retry", "다시 보내기"); retryBtn.type = "button"; retryBtn.hidden = true;
    retryBtn.addEventListener("click", () => { retryBtn.disabled = true; pending = true; paintSave(); Promise.resolve(DJ.syncRetry && DJ.syncRetry()).finally(() => { retryBtn.disabled = false; paintSave(); }); });
    saveEl.append(retryBtn); paintSave();
    s.append(t, saveEl, been, done, under, stamp, again, dated, note);
    return s;
  }

  // 단지 페이지 위쪽 '코스에 넣기'나 여기서 넣고 빼면 코스 칸을 다시 그림
  document.addEventListener("dj:course", () => {
    const old = body.querySelector("[data-course]");
    if (!last || !old) return;
    const n = course(last[0], last[1]);
    if (n) old.replaceWith(n);
  });
  addEventListener("storage", e => {
    if (!e.key?.startsWith(DJ.records.key("visitlog:")) || !journal || journal.dirty()) return;
    journal.refresh();
  });
  addEventListener("dj:workspace-context", e => journal?.connectProject(e.detail));

  if (location.hash === "#field" && !DJ.locked()) open();
})();
