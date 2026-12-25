// 설문으로 찾기: 상황 → 지역 → 직장 → 예산 → 평형 → 연식 → 역·학교 → 필수 조건.
// 고를 때마다 남는 단지 수와 늘고 준 수를 보여주고, 왼쪽 그림도 고른 조건대로 바뀝니다.
// 가격은 평형별 추정 시세(complexes.json 의 tp), 거리는 직선거리입니다. 문구는 textContent 로만 넣습니다.
(function () {
  const { el } = DJ;
  const box = document.getElementById("survey");
  if (!box) return;
  const cfg = (() => { try { return JSON.parse(document.getElementById("finder-cfg").textContent); } catch (e) { return {}; } })();
  const STOP = box.dataset.stop || "지하철역", REGION = box.dataset.region || "", UNIT = box.dataset.unit || "구";
  const DSR = cfg.dsr || 0.4;
  const LTV = Object.assign({ first: 0.8, none: cfg.ltv || 0.7, switch: cfg.ltv || 0.7, multi: 0.6 }, cfg.ltv_by || {});
  const NOW = new Date().getFullYear();
  const NS = "http://www.w3.org/2000/svg";

  const STATUS = [
    { id: "first", label: "생애최초", sub: "세대원 모두 집을 가져 본 적 없음" },
    { id: "none", label: "무주택", sub: "집을 가졌던 적은 있는 무주택" },
    { id: "switch", label: "1주택 갈아타기", sub: "지금 집을 팔고 이사" },
    { id: "multi", label: "2주택 이상", sub: "지금 집도 계속 보유" },
  ];
  const PY = [
    { id: "u20", label: "20평 미만", sub: "전용 약 46㎡ 미만", test: p => p < 20 },
    { id: "20", label: "20평대", sub: "전용 59㎡ 안팎", test: p => p >= 20 && p < 30 },
    { id: "30", label: "30평대", sub: "전용 84㎡ 안팎", test: p => p >= 30 && p < 40 },
    { id: "40", label: "40평대", sub: "전용 약 100~127㎡", test: p => p >= 40 && p < 50 },
    { id: "50", label: "50평 이상", sub: "전용 약 127㎡ 이상", test: p => p >= 50 },
  ];
  const AGE = [
    { id: "new", label: "신축", sub: `${NOW - 5}년 이후 준공`, years: 5 },
    { id: "semi", label: "준신축까지", sub: `${NOW - 15}년 이후 준공`, years: 15 },
    { id: "", label: "상관없어요" },
  ];
  const BUDGETS = [2, 3, 4, 5, 7, 10, 15, 20];
  const LIMITS = [3, 5, 8, 12];
  let ctx = {};   // 분위 기준값 (자료를 받은 뒤 채움)
  const MUST = [
    { id: "academy", label: "학원가", sub: "주요 학원가까지 도보·지하철 20분 이내 (추정)", test: c => ctx.hasHub ? c.hm != null && c.hm <= 20 : (c.f.academy_math ?? c.f.academy ?? -1) >= ctx.acadQ },
    { id: "edu", label: "학군 상위", sub: "학군 점수 상위 30%", test: c => c.ed != null && c.ed >= ctx.eduQ },
    { id: "mart", label: "대형마트", sub: "1km 안", test: c => c.f.mart != null && c.f.mart <= 1000 },
    { id: "hospital", label: "병원 많은 곳", sub: "반경 1km 병원 수 상위 30%", test: c => c.f.hospital != null && c.f.hospital >= ctx.hospQ },
    { id: "top", label: "A등급 이상", sub: "종합 지수 65점 이상", test: c => c.i != null && c.i >= 65 },
    { id: "rising", label: "5년 흐름 상위", sub: "최근 5년 해마다 평균 상승률이 상위 40%", test: c => c.st[2] != null && c.st[2] >= 60 },
    { id: "dip", label: "최고가보다 내림", sub: "역대 최고가보다 10% 이상 낮음", test: c => c.dd != null && c.dd <= -10 },
    { id: "high", label: "최근 신고가", sub: "최근 90일 안에 같은 면적대 신고가", test: c => !!c.h },
    { id: "big", label: "대단지", sub: "1,000세대 이상", test: c => c.hh != null && c.hh >= 1000 },
    { id: "mid", label: "500세대 이상", sub: "중간 규모 이상 단지", test: c => c.hh != null && c.hh >= 500 },
    { id: "park", label: "주차 넉넉", sub: "세대당 1.2대 이상", test: c => c.pk != null && c.pk >= 1.2 },
    { id: "flat", label: "평지에 가까운 곳", sub: "주변 고저차 22m 미만 · 역보다 10m 넘게 높지 않음 (위성 지형 어림)",
      test: c => !!c.hl && c.hl[0] != null && c.hl[0] < 22 && !(c.hl[1] != null && c.hl[1] > 10) },
  ];

  // 규제지역 집값 구간별 주택담보대출 최대 한도 [[집값 상한, 최대 대출], ...] (만원). 없으면 LTV·DSR 만.
  const CAPS = Array.isArray(cfg.loan_caps) && cfg.loan_caps.length ? cfg.loan_caps : null;
  // 살 수 있는 최대 가격 P: P − 자기자본 ≤ min(LTV × P, DSR 로 빌릴 수 있는 돈, 그 집값 구간의 한도)
  // 반환 {p: 가격, why: 무엇이 한도를 정했는지(ltv·dsr·cap·edge), 그 구간의 hi·cap·next(다음 구간 한도)}
  function maxPrice(equity, loanDsr, ltv) {
    const byLtv = ltv < 1 ? equity / (1 - ltv) : Infinity;
    if (!CAPS) return equity + loanDsr < byLtv ? { p: equity + loanDsr, why: "dsr" } : { p: byLtv, why: "ltv" };
    let best = { p: equity, why: "none" }, lo = 0;
    CAPS.forEach(([hi, cap], k) => {
      const [p, why] = [[byLtv, "ltv"], [equity + loanDsr, "dsr"], [equity + cap, "cap"], [hi, "edge"]].reduce((a, b) => b[0] < a[0] ? b : a);
      if (p >= lo && p > best.p) best = { p, why, hi, cap, next: (CAPS[k + 1] || [])[1] };
      lo = hi;
    });
    return best;
  }

  const blank = () => ({ step: 0, status: "", gus: [], works: [{ w: "", lim: 0 }, { w: "", lim: 0 }], two: false, commute: "",
    budget: 0, bmode: "price", af: { income: "", equity: "", rate: cfg.default_rate || 4, years: cfg.default_years || 30, debt: 0 },
    py: [], age: "", stn: 0, sch: 0, must: [], sort: "i", here: null });
  const savedSurvey = DJ.load("survey", {});
  const S = Object.assign(blank(), savedSurvey);
  // 빠른 설정에서 고른 예산·평형(·아이 키우기)을 찾기 첫 방문에만 미리 채움: 찾기를 한 번이라도 연 기기(저장된 조건이 있는 기기)는 건드리지 않고, 주소로 온 조건이 있으면 그쪽이 우선. 읽기만 하며 새로 저장하는 값은 없음
  let prefilled = false;
  (function () {
    if (Object.keys(savedSurvey).length || /[?&](budget|py|gu|age|stn|sch|must)=/.test(location.search)) return;
    let w = null; try { w = DJ.prefs().want; } catch (e) { return; }
    if (!w || typeof w !== "object") return;
    const b = +w.budget, py = String(w.py || "");
    if (BUDGETS.includes(b)) { S.bmode = "price"; S.budget = b; prefilled = true; }
    const ids = py === "40" ? ["40", "50"] : [py];
    if (py && ids.every(id => PY.some(x => x.id === id))) { S.py = ids; prefilled = true; }
    if (Array.isArray(w.goals) && w.goals.includes("아이 키우기") && prefilled) S.must = ["edu"];
  })();
  // 이전 버전에 직장 조건이 있던 이용자는 선택한 내용을 그대로 이어 봅니다.
  if (!("commute" in savedSurvey) && DJWorkplaces.active(savedSurvey, cfg.workplaces || []).length) S.commute = "work";
  const save = () => DJ.save("survey", S);
  const eok = v => v >= 10000 ? (+(v / 10000).toFixed(v >= 100000 ? 0 : 1)) + "억" : Math.round(v).toLocaleString() + "만";

  function km(a, b, c, d) {
    const R = 6371, rad = x => x * Math.PI / 180;
    const h = Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const places = () => (cfg.workplaces || []).concat(S.here ? [{ name: "내 위치", lat: S.here[0], lng: S.here[1], here: true }] : []);
  function works(s) {
    return DJWorkplaces.active(s, cfg.workplaces || []);
  }
  const shortName = n => n.split(/[·(]/)[0];

  // ---------- 거르기 ----------
  const types = c => c.tp && c.tp.length ? c.tp : (c.p ? [[34, c.p, "84"]] : []);
  function fit(c, s) {   // 평형·예산에 맞는 평형들 (가격 낮은 순)
    return types(c).filter(([py, pr]) => (!s.py.length || s.py.some(id => PY.find(p => p.id === id).test(py)))
      && (!s.budget || pr <= s.budget * 10000)).sort((a, b) => a[1] - b[1]);
  }
  function pass(c, s) {
    if (s.gus.length && !s.gus.includes(c.gu)) return false;
    for (const w of works(s)) if (c.la == null || c.ln == null || km(w.lat, w.lng, c.la, c.ln) > w.lim) return false;
    if ((s.py.length || s.budget) && !fit(c, s).length) return false;
    const age = AGE.find(a => a.id === s.age);
    if (age && age.years && !(c.y && c.y >= NOW - age.years)) return false;
    if (s.stn && !(c.f.subway != null && c.f.subway <= s.stn)) return false;
    if (s.sch && !(c.f.elementary != null && c.f.elementary <= s.sch)) return false;
    for (const id of s.must) { const m = MUST.find(x => x.id === id); if (m && !m.test(c)) return false; }
    return true;
  }
  let ALL = [];
  const count = s => ALL.reduce((n, c) => n + (pass(c, s) ? 1 : 0), 0);
  const countWith = patch => count(Object.assign({}, S, patch));

  // ---------- 질문 ----------
  const STEPS = [
    { id: "status", pick: "one", name: "상황", q: "지금 어떤 상황인가요?", sub: "예산 단계의 대출 한도 계산에만 쓰입니다. 결과 수는 바뀌지 않습니다.",
      on: () => !!S.status, clear: () => { S.status = ""; }, draw: drawStatus },
    { id: "gu", pick: "many", name: "지역", q: "어느 지역을 찾으세요?", sub: `여러 곳을 고를 수 있습니다. 건너뛰면 ${REGION} 전체가 대상입니다.`,
      on: () => S.gus.length > 0, clear: () => { S.gus = []; }, draw: drawGu },
    { id: "work", pick: "one", name: "직장", q: "출퇴근도 고려할까요?", sub: "직장 주소·건물명을 검색하거나 주요 장소를 고르세요. 직장이 없거나 재택근무라면 출퇴근 조건 없이 찾을 수 있습니다.",
      on: () => works(S).length > 0, clear: () => { S.works = blank().works; S.two = false; S.commute = "any"; }, draw: drawWork },
    { id: "budget", pick: "one", name: "예산", q: "예산은 얼마인가요?", sub: "가격대를 고르거나, 연소득과 자기자본으로 대출 한도를 계산해 보세요.",
      on: () => !!S.budget, clear: () => { S.budget = 0; }, draw: drawBudget },
    { id: "py", pick: "many", name: "평형", q: "몇 평이 필요하세요?", sub: "공급면적 기준입니다. 여러 개를 고를 수 있습니다.",
      on: () => S.py.length > 0, clear: () => { S.py = []; }, draw: drawPy },
    { id: "age", pick: "one", name: "연식", q: "원하는 연식이 있나요?", sub: "준공 연도 기준입니다.",
      on: () => !!S.age, clear: () => { S.age = ""; }, draw: drawAge },
    { id: "near", pick: "one", name: "noStop" in box.dataset ? "학교" : "역·학교",
      q: "noStop" in box.dataset ? "초등학교는 얼마나 가까워야 하나요?" : `${DJ.josa(STOP, "과/와")} 학교는 얼마나 가까워야 하나요?`, sub: "단지에서 가장 가까운 곳까지의 직선거리 기준입니다.",
      on: () => !!(S.stn || S.sch), clear: () => { S.stn = 0; S.sch = 0; }, draw: drawNear },
    { id: "must", pick: "many", name: "필수 조건", q: "꼭 필요한 조건을 골라 주세요", sub: "선택한 조건을 모두 갖춘 단지만 남습니다.",
      on: () => S.must.length > 0, clear: () => { S.must = []; }, draw: drawMust },
  ];

  // UX v2: 화면은 4묶음(예산 / 생활권 / 집 / 생활)으로 이동한다. STEPS 8개의 순서·id 와 저장된 설문의 step 번호는 그대로라서
  // 이전에 저장한 설문은 이주 없이 같은 질문을 가리킨다. '상황'은 따로 묻지 않고 예산의 '대출 한도 계산'을 고를 때만 묻는다.
  const idx = id => STEPS.findIndex(x => x.id === id);
  const GROUPS = [
    { name: "예산", ids: ["budget"] },
    { name: "생활권", ids: ["gu", "work"] },
    { name: "집", ids: ["py", "age"] },
    { name: "생활", ids: ["near", "must"] },
  ];
  const ORDER = GROUPS.flatMap(g => g.ids);
  const q = box.querySelector("[data-sv-q]");
  function option(label, sub, n, on, onClick, cls) {
    const b = el("button", "sv-opt" + (on ? " on" : "") + (cls ? " " + cls : ""));
    b.type = "button";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.append(el("b", "", label));
    if (sub) b.append(el("span", "", sub));
    if (n != null) b.append(el("em", "", n.toLocaleString() + "곳"));
    if (n === 0 && !on) b.classList.add("zero");
    b.addEventListener("click", () => { onClick(); changed(); if (DJ.act) DJ.act("find"); });   // 임장 배지 '내 조건 정리'
    return b;
  }
  const grid = (cls, ...kids) => { const g = el("div", "sv-opts " + (cls || "")); g.append(...kids); return g; };
  const label = text => el("p", "sv-label", text);

  function drawStatus() {
    q.append(grid("c4", ...STATUS.map(st => option(st.label, st.sub, null, S.status === st.id,
      () => { S.status = S.status === st.id ? "" : st.id; }))));
    if (S.status) q.append(el("p", "sv-note", `집값 대비 대출 비율(LTV) ${Math.round(LTV[S.status] * 100)}% 기준의 참고용 계산입니다. 실제 한도는 은행 심사와 정책에 따라 달라집니다.`));
  }
  function drawGu() {
    const n = {};
    ALL.forEach(c => { n[c.gu] = (n[c.gu] || 0) + 1; });
    const gus = Object.keys(n).sort((a, b) => n[b] - n[a]);
    const many = gus.length > 10;
    const shown = many && !S.allGu ? gus.slice(0, 9).concat(gus.slice(9).filter(g => S.gus.includes(g))) : gus;
    const opts = shown.map(g => option(g, null, countWith({ gus: [g] }), S.gus.includes(g),
      () => { S.gus = S.gus.includes(g) ? S.gus.filter(x => x !== g) : [...S.gus, g]; }, "sm"));
    const g = grid("c5", ...opts);
    if (many && !S.allGu) {
      const more = el("button", "sv-opt sm more", `+${gus.length - shown.length}곳 더 보기`);
      more.type = "button";
      more.addEventListener("click", () => { S.allGu = true; render(); });
      g.append(more);
    }
    q.append(g);
  }
  function drawWork() {
    q.append(grid("", option("직장 기준으로 찾기", "직장과 가까운 단지 찾기", null, S.commute === "work", () => { S.commute = "work"; }),
      option("출퇴근 조건 없이", "직장 없음·재택·거리 무관", null, S.commute === "any", () => { S.commute = "any"; })));
    if (S.commute === "any") {
      q.append(el("p", "sv-note", "직장 거리로 단지를 제한하지 않습니다. 예산·평형·생활 조건으로 나에게 맞는 집을 찾아보세요."));
      return;
    }
    if (S.commute !== "work") return;
    const ps = places();
    const slot = k => {
      const w = S.works[k];
      const wrap = el("div", "sv-work");
      wrap.append(label(k ? "두 번째 직장" : "첫 번째 직장"));
      const searchRow = el("form", "sv-work-row sv-work-search");
      searchRow.setAttribute("role", "search"); searchRow.setAttribute("aria-label", (k ? "두 번째" : "첫 번째") + " 직장 주소 검색");
      const input = el("input"); input.type = "search"; input.placeholder = "도로명 주소 또는 건물·회사명"; input.maxLength = 100;
      input.setAttribute("aria-label", (k ? "두 번째" : "첫 번째") + " 직장 주소 또는 건물명"); input.autocomplete = "off";
      const search = el("button", "btn", "검색"); search.type = "submit";
      searchRow.append(input, search);
      const message = el("p", "sv-note"); message.setAttribute("role", "status");
      const found = el("div", "sv-work-found");
      found.setAttribute("aria-label", "직장 검색 결과");
      let request = 0;
      input.addEventListener("input", () => { request++; search.disabled = false; search.removeAttribute("aria-busy"); search.style.width = ""; search.textContent = "검색"; found.replaceChildren(); message.textContent = ""; });
      searchRow.addEventListener("submit", async e => {
        e.preventDefault();
        const query = input.value.trim(), id = ++request;
        found.replaceChildren();
        if (query.length < 2) { message.textContent = "주소나 장소 이름을 두 글자 이상 입력해 주세요."; input.focus(); return; }
        search.style.width = search.offsetWidth + "px"; search.disabled = true; search.setAttribute("aria-busy", "true"); search.textContent = "검색 중"; message.textContent = "주소와 장소를 찾고 있어요…";
        try {
          const rows = await DJWorkplaces.search(query);
          if (id !== request || !wrap.isConnected) return;
          message.textContent = rows.length ? "주소를 확인하고 직장으로 쓸 장소를 선택해 주세요." : "검색 결과가 없어요. 지역명과 도로명 또는 건물명을 함께 입력해 보세요.";
          rows.forEach(p => {
            const b = el("button", "sv-work-place"); b.type = "button";
            b.append(el("b", "", p.name), el("span", "", p.address));
            b.addEventListener("click", () => { w.w = "custom"; w.p = p; if (!w.lim) w.lim = 8; changed(); });
            found.append(b);
          });
        } catch (_) {
          if (id === request && wrap.isConnected) message.textContent = "주소 검색에 연결하지 못했어요. 다시 검색하거나 아래 주요 장소에서 골라 주세요.";
        } finally { if (id === request) { search.disabled = false; search.removeAttribute("aria-busy"); search.style.width = ""; search.textContent = "검색"; } }
      });
      if (!DJWorkplaces.available()) {
        input.disabled = search.disabled = true;
        message.textContent = "지금은 주소 검색을 사용할 수 없어요. 주요 장소를 고르거나 내 위치를 이용해 주세요.";
      }
      wrap.append(searchRow, message, found);
      const picked = DJWorkplaces.resolve(w, cfg.workplaces || [], S.here);
      if (picked) {
        const selected = el("div", "sv-work-picked");
        const text = el("div"); text.append(el("b", "", picked.name));
        if (picked.address) text.append(el("span", "", picked.address));
        const remove = el("button", "btn sm", "해제"); remove.type = "button";
        remove.setAttribute("aria-label", (k ? "두 번째" : "첫 번째") + " 직장 해제");
        remove.addEventListener("click", () => { S.works[k] = { w: "", lim: 0 }; changed(); });
        selected.append(text, remove); wrap.append(selected);
      }
      wrap.append(label("또는 주요 장소에서 고르기"));
      const sel = el("select", "pc-sel");
      sel.setAttribute("aria-label", (k ? "두 번째" : "첫 번째") + " 직장 주요 장소");
      sel.append(new Option("주요 장소 선택", ""));
      if (w.w === "custom" && w.p) sel.append(new Option(w.p.name + " (검색한 장소)", "custom"));
      ps.forEach((p, i) => sel.append(new Option(p.name, p.here ? "here" : String(i))));
      sel.value = w.w;
      sel.addEventListener("change", () => { w.w = sel.value; if (w.w !== "custom") delete w.p; if (w.w && !w.lim) w.lim = 8; changed(); });
      const row = el("div", "sv-work-row");
      row.append(sel);
      if (!k) {
        const here = el("button", "btn", "내 위치");
        here.type = "button";
        here.addEventListener("click", () => {
          if (!navigator.geolocation) return DJ.toast("위치를 사용할 수 없습니다", "이 브라우저는 위치 기능을 지원하지 않습니다");
          navigator.geolocation.getCurrentPosition(pos => {
            if (!wrap.isConnected || S.commute === "any") return;
            S.here = [pos.coords.latitude, pos.coords.longitude]; w.w = "here"; if (!w.lim) w.lim = 8; changed();
          }, () => DJ.toast("위치를 가져오지 못했습니다", "브라우저에서 위치 권한을 확인해 주세요"), { timeout: 8000 });
        });
        row.append(here);
      }
      wrap.append(row);
      if (picked) {
        wrap.append(label("직장에서 직선거리 · 실제 통근 시간과는 달라요"));
        wrap.append(grid("c4", ...LIMITS.map(lim => {
          const works2 = S.works.map((x, j) => j === k ? Object.assign({}, x, { lim }) : x);
          return option(lim + "km 이내", null, countWith({ works: works2 }), w.lim === lim, () => { w.lim = lim; }, "sm");
        })));
      }
      return wrap;
    };
    q.append(slot(0));
    const two = el("label", "sv-check");
    const cb = el("input"); cb.type = "checkbox"; cb.checked = S.two;
    cb.addEventListener("change", () => { S.two = cb.checked; changed(); });
    two.append(cb, document.createTextNode(" 직장 두 곳 모두 고려하기 (맞벌이 등)"));
    q.append(two);
    if (S.two) q.append(slot(1));
    q.append(el("p", "sv-note", "검색어는 검색 버튼을 누를 때 카카오맵으로 전달됩니다. 선택한 위치는 찾기 조건과 함께 저장되며, 로그인하면 계정에 동기화됩니다."));
  }
  function drawBudget() {
    const seg = el("div", "seg sv-seg");
    [["price", "가격대로"], ["calc", "대출 한도 계산하기"]].forEach(([id, t]) => {
      const b = el("button", "seg-btn" + (S.bmode === id ? " active" : ""), t);
      b.type = "button"; b.setAttribute("aria-pressed", S.bmode === id);
      b.addEventListener("click", () => { S.bmode = id; render(); });
      seg.append(b);
    });
    q.append(seg);
    if (S.bmode === "calc") { q.append(label("지금 어떤 상황인가요? (대출 한도 계산에만 쓰여요)")); drawStatus(); }
    if (S.bmode === "price") {
      const top = Math.max(...ALL.map(c => Math.max(0, ...types(c).map(t => t[1])))) / 10000;
      const list = BUDGETS.filter((b, i) => i === 0 || BUDGETS[i - 1] < top);
      q.append(grid("c4", ...list.map(b => option(b + "억 이하", null, countWith({ budget: b }), S.budget === b,
        () => { S.budget = S.budget === b ? 0 : b; }, "sm"))));
      const own = el("label", "sv-own");
      const inp = el("input"); inp.type = "number"; inp.min = "0.5"; inp.step = "0.5"; inp.inputMode = "decimal";
      inp.placeholder = "예: 6.5"; if (S.budget && !list.includes(S.budget)) inp.value = S.budget;
      inp.addEventListener("change", () => { S.budget = Math.max(0, +inp.value || 0); changed(); });
      own.append(el("span", "", "직접 입력"), inp, el("span", "", "억 이하"));
      q.append(own);
      return;
    }
    const fields = [["income", "연소득 (세전, 만원)", "예: 6000"], ["equity", "자기자본 (만원)", "예: 20000"],
      ["rate", "대출 금리 (%)", ""], ["years", "대출 기간 (년)", ""], ["debt", "기존 대출 연간 상환액 (만원)", ""]];
    const g = el("div", "sv-calc");
    const out = el("div", "sv-calc-out");
    fields.forEach(([k, t, ph]) => {
      const f = el("label", "field");
      const inp = el("input"); inp.type = "number"; inp.inputMode = "decimal"; inp.min = "0"; inp.placeholder = ph; inp.value = S.af[k];
      inp.addEventListener("input", () => { S.af[k] = inp.value; calc(); save(); });
      f.append(el("span", "", t), inp);
      g.append(f);
    });
    q.append(g, out);
    function calc() {
      out.replaceChildren();
      const income = +S.af.income, equity = +S.af.equity, rate = +S.af.rate, years = +S.af.years, debt = +S.af.debt || 0;
      if (!income || !equity || !years) { out.append(el("p", "muted", "연소득과 자기자본을 입력하면 바로 계산됩니다.")); return; }
      const ltv = LTV[S.status || "none"];
      const r = rate / 100 / 12, n = years * 12;
      const monthly = Math.max(0, income * DSR - debt) / 12;
      const loanDsr = r > 0 ? monthly * (1 - Math.pow(1 + r, -n)) / r : monthly * n;
      const lim = maxPrice(equity, loanDsr, ltv), max = lim.p, loan = Math.max(0, max - equity);
      const why = lim.why === "cap" ? `집값 ${eok(lim.hi)} 이하 대출 한도(${eok(lim.cap)}) 기준`
        : lim.why === "edge" ? `${DJ.josa(eok(lim.hi), "을/를")} 넘으면 대출 한도가 ${eok(lim.next)}으로 줄어 이 금액이 상한`
        : lim.why === "dsr" ? `소득 기준(DSR ${Math.round(DSR * 100)}%)`
        : lim.why === "ltv" ? `집값 대비 대출 비율(LTV ${Math.round(ltv * 100)}%) 기준` : "대출 없이 자기자본 기준";
      const pay = r > 0 ? loan * r / (1 - Math.pow(1 + r, -n)) : loan / n;
      const big = el("div", "af-big");
      big.append(el("span", "label", "매수 가능 가격 (참고용 추정)"), el("strong", "", eok(max)));
      out.append(big, el("p", "muted", `대출 ${eok(loan)} · 매달 갚는 돈 약 ${Math.round(pay).toLocaleString()}만원 · ` +
        why));
      const b = Math.max(0.5, Math.floor(max / 5000) / 2);
      const apply = el("button", "btn primary", `${b}억을 예산으로 정하기 (${countWith({ budget: b }).toLocaleString()}곳)`);
      apply.type = "button";
      apply.addEventListener("click", () => { S.budget = b; changed(); });
      out.append(apply);
    }
    calc();
  }
  function drawPy() {
    q.append(grid("c5", ...PY.map(p => option(p.label, p.sub, countWith({ py: [p.id] }), S.py.includes(p.id),
      () => { S.py = S.py.includes(p.id) ? S.py.filter(x => x !== p.id) : [...S.py, p.id]; }))));
  }
  function drawAge() {
    q.append(grid("c3", ...AGE.map(a => option(a.label, a.sub, countWith({ age: a.id }), S.age === a.id, () => { S.age = a.id; }))));
  }
  function drawNear() {
    if (!("noStop" in box.dataset)) q.append(label(STOP));
    if (!("noStop" in box.dataset)) q.append(grid("c4", ...[300, 500, 800, 0].map(m => option(m ? `${m}m 안` : "상관없어요", null, countWith({ stn: m }), S.stn === m, () => { S.stn = m; }, "sm"))));
    q.append(label("초등학교"));
    q.append(grid("c4", ...[300, 500, 0].map(m => option(m ? `${m}m 안` : "상관없어요", m === 300 ? "초등학교 가까이" : null, countWith({ sch: m }), S.sch === m, () => { S.sch = m; }, "sm"))));
  }
  function drawMust() {
    q.append(grid("c3", ...MUST.map(m => option(m.label, m.sub, countWith({ must: S.must.includes(m.id) ? S.must : [...S.must, m.id] }),
      S.must.includes(m.id), () => { S.must = S.must.includes(m.id) ? S.must.filter(x => x !== m.id) : [...S.must, m.id]; }))));
  }

  // ---------- 그리기: 단계, 질문, 개수, 그림 ----------
  const stepsBox = box.querySelector("[data-sv-steps]");
  const adv = box.querySelector("[data-sv-adv]"), quickBox = box.querySelector("[data-sv-fast]"), ADV = ["work", "age", "near", "must"];   // 빠른 모드 밖의 자세한 질문
  let lastN = null;
  function render() {
    if (!STEPS[S.step] || STEPS[S.step].id === "status") S.step = idx("budget");   // 옛 설문의 '상황' 단계(0번)는 예산으로
    const st = STEPS[S.step], ord = ORDER.indexOf(st.id), gi = GROUPS.findIndex(g => g.ids.includes(st.id)), g = GROUPS[gi];
    stepsBox.replaceChildren(...GROUPS.map((x, i) => {
      const li = el("li");
      const done = x.ids.some(id => STEPS[idx(id)].on());
      const b = el("button", "sv-step" + (i === gi ? " cur" : "") + (done ? " done" : ""));
      b.type = "button";
      b.append(el("i", "", done && i !== gi ? "✓" : String(i + 1)), el("span", "", x.name));
      if (i === gi) b.setAttribute("aria-current", "step");
      b.addEventListener("click", () => { S.step = idx(x.ids[0]); render(); });
      li.append(b);
      return li;
    }));
    const cur = stepsBox.querySelector(".cur");   // 좁은 화면: 지금 묶음이 보이게 가로로 밀기
    if (cur && stepsBox.scrollWidth > stepsBox.clientWidth) stepsBox.scrollLeft = cur.offsetLeft - stepsBox.clientWidth / 2 + cur.offsetWidth / 2;
    const pos = g.ids.length > 1 ? ` ${g.ids.indexOf(st.id) + 1}/${g.ids.length}` : "";
    q.replaceChildren(el("p", "sv-qn", `질문 ${ord + 1} / ${ORDER.length} · ${g.name}${pos} · ${st.pick === "many" ? "여러 개 고를 수 있어요" : st.id === "near" ? "각각 하나만 고르세요" : "하나만 고르세요"}`), el("h3", "sv-qt", st.q), el("p", "sv-qs", st.id === "budget" ? "가격대를 고르거나, 연소득과 자기자본으로 대출 한도를 계산해 보세요. 대출 계산을 고르면 현재 보유 주택 상황을 한 번 물어요." : st.sub));
    st.draw();
    box.querySelector("[data-sv-prev]").disabled = ord <= 0;
    box.querySelector("[data-sv-skip]").hidden = !st.on();
    box.querySelector("[data-sv-next]").textContent = ord === ORDER.length - 1 ? "결과 보기" : "다음";
    art();
    drawQuick();
    save();
  }
  // 아직 아무것도 안 골랐으면 (상황은 남는 단지 수를 안 바꿈) '결과'라고 하지 않고 전체 단지 수만 보여 줘요
  const narrowed = () => STEPS.some(st => st.id !== "status" && st.on());
  function changed() {
    const n = count(S), idle = !narrowed();
    const d = box.querySelector("[data-sv-delta]"), go = box.querySelector("[data-sv-go]");
    go.classList.toggle("idle", idle);
    if (idle) go.removeAttribute("href"); else go.setAttribute("href", "#results");
    box.querySelector("[data-sv-all]").hidden = !idle;
    box.querySelector("[data-sv-unit]").textContent = idle ? "곳" : "곳 결과 보기";
    d.textContent = "";
    d.className = "sv-delta";
    // 처음(조건 없음)에는 안내 문장을 두지 않는다: 아래 큰 버튼("하나만 골라도 맞는 단지가 보여요") 하나가 같은 말을 대신함
    if (idle) d.textContent = "";
    else if (lastN != null) {
      d.textContent = n === lastN ? `그대로 ${n.toLocaleString()}곳` : `${Math.abs(n - lastN).toLocaleString()}곳 ${n < lastN ? "줄어듦" : "늘어남"}`;
      d.className = "sv-delta " + (n < lastN ? "down" : n > lastN ? "up" : "");
    }
    if (n === 0) d.textContent += " · 조건을 하나 풀어 보세요";
    lastN = n;
    box.querySelector("[data-sv-n]").textContent = n.toLocaleString();
    const nr = box.querySelector("[data-sv-navres]");   // 아래 고정 줄: 위쪽과 같은 개수·같은 조건, 조건이 없거나 0곳이면 숨김
    nr.hidden = idle || n === 0; box.querySelector("[data-sv-navn]").textContent = n.toLocaleString();
    render();
    results();
  }
  box.querySelector("[data-sv-prev]").addEventListener("click", () => { const ord = ORDER.indexOf(STEPS[S.step].id); if (ord > 0) { S.step = idx(ORDER[ord - 1]); render(); } });
  box.querySelector("[data-sv-next]").addEventListener("click", () => {
    const ord = ORDER.indexOf(STEPS[S.step].id);
    if (ord < ORDER.length - 1) { S.step = idx(ORDER[ord + 1]); render(); box.scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth", block: "start" }); }
    else document.getElementById("results").scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth" });
  });
  box.querySelector("[data-sv-skip]").addEventListener("click", () => { STEPS[S.step].clear(); changed(); });
  function reset() {
    const sort = S.sort, here = S.here;
    Object.assign(S, blank(), { sort, here });
    lastN = null;
    changed();
    box.scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth", block: "start" });
  }
  box.querySelector("[data-sv-reset]").addEventListener("click", reset);

  // ---------- 빠른 찾기: 예산 · 평형 · 지역 세 가지만 고르면 바로 결과 (같은 설문 값 S 를 쓰므로 저장·주소 조건·계산은 그대로) ----------
  function budgetList() {
    const top = Math.max(0, ...ALL.map(c => Math.max(0, ...types(c).map(t => t[1])))) / 10000;
    return BUDGETS.filter((b, i) => i === 0 || BUDGETS[i - 1] < top);
  }
  function drawQuick() {
    if (!quickBox || !ALL.length) return;
    const grp = (title, node) => { const g = el("section", "sv-qg"); g.append(el("h3", "", title), node); return g; };
    const bud = grid("c3", ...budgetList().map(b => option(b + "억 이하", null, countWith({ budget: b }), S.budget === b && S.bmode !== "calc",
      () => { S.bmode = "price"; S.budget = S.budget === b ? 0 : b; }, "sm")));
    const py = grid("c3", ...PY.map(p => option(p.label, null, countWith({ py: [p.id] }), S.py.includes(p.id),
      () => { S.py = S.py.includes(p.id) ? S.py.filter(x => x !== p.id) : [...S.py, p.id]; }, "sm")));
    const cnt = {}; ALL.forEach(c => { cnt[c.gu] = (cnt[c.gu] || 0) + 1; });
    const gus = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a]);
    const shown = gus.slice(0, 8).concat(gus.slice(8).filter(g => S.gus.includes(g)));
    const gu = grid("c3", ...shown.map(g => option(g, null, countWith({ gus: [g] }), S.gus.includes(g),
      () => { S.gus = S.gus.includes(g) ? S.gus.filter(x => x !== g) : [...S.gus, g]; }, "sm")));
    const n = count(S), idle = !narrowed();
    const go = el("a", "btn primary sv-quick-go", idle ? "하나만 골라도 맞는 단지가 보여요" : n ? `맞는 단지 ${n.toLocaleString()}곳 보기` : "맞는 단지가 없어요 · 조건을 하나 풀어 보세요");
    go.dataset.svQgo = ""; go.setAttribute("aria-disabled", String(idle || !n));
    if (!idle && n) go.href = "#results";
    const hint = el("p", "sv-qhint", "예산은 가격 구간, 평형과 지역은 여러 개를 고를 수 있어요. 직장·연식·역·학교는 아래 ‘더 자세한 조건’에서 고르세요.");
    const clear = el("button", "sv-quick-clear", "조건 모두 지우기"); clear.type = "button"; clear.hidden = idle; clear.addEventListener("click", reset);
    const dock = el("div", "sv-quick-dock" + (idle || !n ? " idle" : "")); dock.append(go);   // 조건을 고른 뒤에만 화면 아래에 붙음(고르기 전에는 칩을 덮지 않게 제자리)
    const pre = el("p", "sv-prefill", "빠른 설정에서 고른 조건으로 시작했어요. 바꾸거나 아래에서 지울 수 있어요."); pre.hidden = !prefilled;
    quickBox.replaceChildren(pre, grp("예산", bud), grp("평형", py), grp(UNIT === "구" ? "지역(구)" : "지역", gu), clear, hint, dock);
  }

  // ---------- 고른 조건 꼬리표 ----------
  // 조건 칩: 글자와 '어느 질문에서 고른 것인지'를 함께 돌려줌 (칩을 누르면 그 질문으로 돌아가 고칠 수 있게)
  function tagItems() {
    const t = [], add = (text, step) => t.push({ t: text, step });
    const st = STATUS.find(x => x.id === S.status); if (st) add(st.label, "budget");
    if (S.gus.length) add(S.gus.length > 2 ? `${S.gus[0]} 외 ${S.gus.length - 1}곳` : S.gus.join("·"), "gu");
    works(S).forEach(w => add(`${shortName(w.name)} ${w.lim}km`, "work"));
    if (S.budget) add(`${S.budget}억 이하`, "budget");
    S.py.forEach(id => add(PY.find(p => p.id === id).label, "py"));
    const age = AGE.find(a => a.id === S.age); if (age && age.years) add(age.label, "age");
    if (S.stn) add(`${box.dataset.stopShort || "역"} ${S.stn}m`, "near");
    if (S.sch) add(`초등학교 ${S.sch}m`, "near");
    S.must.forEach(id => add(MUST.find(m => m.id === id).label, "must"));
    return t;
  }
  const tags = () => tagItems().map(x => x.t);

  // ---------- 그림: 고른 조건이 올라가는 작은 동네 ----------
  const art = (() => {
    const holder = box.querySelector("[data-sv-art]");
    const W = 560, H = 400, U = 22, CX = W / 2, CY = 92;
    const iso = (x, y, z = 0) => [CX + (x - y) * U * 0.866, CY + (x + y) * U * 0.5 - z * U];
    const pts = a => a.map(p => p.map(v => v.toFixed(1)).join(",")).join(" ");
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const city = [];
    for (let gx = 0; gx < 6; gx++) for (let gy = 0; gy < 6; gy++) {
      if ((gx === 2 || gx === 3) && (gy === 2 || gy === 3)) continue;   // 가운데 = 우리 단지
      const n = 1 + Math.floor(rnd() * 3);
      for (let k = 0; k < n; k++) city.push({ x: gx * 2 + 0.2 + rnd() * 0.9, y: gy * 2 + 0.2 + rnd() * 0.9, w: 0.5 + rnd() * 0.5, d: 0.5 + rnd() * 0.5, h: 0.3 + rnd() * 1.4 });
    }
    function cube(g, b, cls) {
      const { x, y, w, d, h } = b;
      const top = [iso(x, y, h), iso(x + w, y, h), iso(x + w, y + d, h), iso(x, y + d, h)];
      const left = [iso(x, y + d), iso(x + w, y + d), iso(x + w, y + d, h), iso(x, y + d, h)];
      const right = [iso(x + w, y), iso(x + w, y + d), iso(x + w, y + d, h), iso(x + w, y, h)];
      [["l", left], ["r", right], ["t", top]].forEach(([f, p]) => {
        const e = document.createElementNS(NS, "polygon");
        e.setAttribute("points", pts(p)); e.setAttribute("class", `${cls} ${f}`);
        g.appendChild(e);
      });
    }
    function s(tag, attrs, parent, text) {
      const e = document.createElementNS(NS, tag);
      for (const k in attrs) e.setAttribute(k, attrs[k]);
      if (text != null) e.textContent = text;
      parent.appendChild(e);
      return e;
    }
    function bubble(g, x, y, text, cls) {
      const t = s("text", { x, y, "text-anchor": "middle", class: "art-bt " + (cls || "") }, g, text);
      const w = Math.max(40, text.length * 13 + 20);
      const r = s("rect", { x: x - w / 2, y: y - 19, width: w, height: 28, rx: 14, class: "art-b " + (cls || "") }, g);
      g.insertBefore(r, t);
    }
    return function draw() {
      const svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `20 46 ${W - 40} ${H - 70}`); svg.setAttribute("class", "sv-svg");
      svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "고른 조건 그림");
      s("polygon", { points: pts([iso(-0.5, -0.5), iso(12, -0.5), iso(12, 12), iso(-0.5, 12)]), class: "art-ground" }, svg);
      for (let k = 0; k <= 6; k++) {   // 길
        s("line", { x1: iso(k * 2 - 0.25, -0.5)[0], y1: iso(k * 2 - 0.25, -0.5)[1], x2: iso(k * 2 - 0.25, 12)[0], y2: iso(k * 2 - 0.25, 12)[1], class: "art-road" }, svg);
        s("line", { x1: iso(-0.5, k * 2 - 0.25)[0], y1: iso(-0.5, k * 2 - 0.25)[1], x2: iso(12, k * 2 - 0.25)[0], y2: iso(12, k * 2 - 0.25)[1], class: "art-road" }, svg);
      }
      // 단지 땅
      s("polygon", { points: pts([iso(4, 4), iso(8, 4), iso(8, 8), iso(4, 8)]), class: "art-lot" + (S.budget || S.py.length ? " on" : "") }, svg);
      const ws = works(S);
      const g = s("g", {}, svg);
      const blocks = city.map(b => Object.assign({}, b, { cls: "art-bld" }));
      // 직장 탑 (오른쪽 위·왼쪽 위)
      const towers = [{ x: 10.2, y: 0.4 }, { x: 0.4, y: 10.2 }];
      ws.forEach((w, k) => blocks.push({ x: towers[k].x, y: towers[k].y, w: 1.1, d: 1.1, h: 4.2, cls: "art-tower" }));
      // 학교·역·마트
      if (S.sch) blocks.push({ x: 4.3, y: 8.6, w: 1.5, d: 0.8, h: 0.6, cls: "art-school" });
      if (S.must.includes("mart")) blocks.push({ x: 8.6, y: 6.2, w: 1.2, d: 1.2, h: 0.5, cls: "art-mart" });
      // 우리 단지: 평형을 고르면 동이 늘고, 신축이면 더 높게
      const tall = S.age === "new" ? 3.4 : S.age === "semi" ? 2.8 : 2.2;
      const homes = S.py.length || S.budget ? [{ x: 4.5, y: 4.5 }, { x: 6.3, y: 4.6 }, { x: 4.6, y: 6.3 }, { x: 6.2, y: 6.3 }] : [{ x: 5.3, y: 5.3 }];
      homes.forEach(h => blocks.push({ x: h.x, y: h.y, w: 1.2, d: 1.2, h: tall, cls: "art-home" }));
      blocks.sort((a, b) => (a.x + a.y) - (b.x + b.y)).forEach(b => cube(g, b, b.cls));
      // 학원가: 분홍 안개
      if (S.must.includes("academy") || S.must.includes("edu")) {
        const [ax, ay] = iso(9, 9);
        s("ellipse", { cx: ax, cy: ay, rx: 70, ry: 36, class: "art-haze" }, svg);
        bubble(svg, ax, ay + 6, "학원가", "soft");
      }
      // 역: 단지에서 점선으로
      if (S.stn) {
        const [sx, sy] = iso(8.4, 2.6), [hx, hy] = iso(6.4, 4.4);
        s("path", { d: `M${hx},${hy} L${sx},${sy}`, class: "art-walk" }, svg);
        s("circle", { cx: sx, cy: sy, r: 9, class: "art-stn" }, svg);
        bubble(svg, sx + 34, sy + 30, `${box.dataset.stopShort || "역"} ${S.stn}m`, "stn");
      }
      if (S.sch) { const [cx2, cy2] = iso(5, 9.2, 0.6); bubble(svg, cx2, cy2 + 34, `초등학교 ${S.sch}m`, "soft"); }
      // 직장 이름표
      ws.forEach((w, k) => {
        const [tx, ty] = iso(towers[k].x + 0.55, towers[k].y + 0.55, 4.2);
        bubble(svg, tx, ty - 12, `${shortName(w.name)} ${w.lim}km`, "work");
        const [hx, hy] = iso(6, 6, 1);
        s("path", { d: `M${hx},${hy} L${tx},${ty + 30}`, class: "art-link" }, svg);
      });
      // 예산 말풍선
      const [bx, by] = iso(5.6, 5.6, tall + 0.4);
      if (S.budget) bubble(svg, bx, by - 6, `~${S.budget}억${S.py.length ? " · " + S.py.map(id => PY.find(p => p.id === id).label).join("·") : ""}`, "main");
      const frame = el("div", "sv-art-in");
      const where = el("span", "sv-where", S.gus.length ? (S.gus.length > 2 ? `${S.gus[0]} 외 ${S.gus.length - 1}곳` : S.gus.join(" · ")) : REGION);
      const tagBox = el("div", "sv-art-tags");
      tags().forEach(t => tagBox.append(el("span", "", "#" + t.replace(/\s/g, ""))));
      frame.append(where, svg, tagBox);
      holder.replaceChildren(frame);
    };
  })();

  // ---------- 결과 ----------
  const PAGE = 24;
  let list = [], shown = 0;
  const gridBox = document.getElementById("finder-results"), more = document.getElementById("finder-more");
  gridBox.classList.add("hc-flist");
  if (location.search.length > 1) { gridBox.setAttribute("aria-busy", "true"); for (let i = 0; i < 3; i++) gridBox.append(el("span", "skel skel-card")); }   // 조건을 들고 들어오면 단지 목록이 올 때까지 빈 칸 대신 자리표시(목록이 오면 바로 지워짐)
  // 조건 링크 복사: 지금 조건(직장 위치 제외)을 주소에 담음. 받은 사람은 같은 조건으로 시작(fromUrl). 저장 형식은 그대로
  const shareBtn = document.querySelector("[data-sv-share]");
  if (shareBtn) shareBtn.addEventListener("click", () => {
    const q = DJ.condQuery ? DJ.condQuery(S) : ""; if (!q) return;
    const url = new URL("finder.html?" + q + "#results", location.href).href;
    const note = works(S).length ? " 직장 위치 조건은 개인 정보라 링크에 담지 않았어요." : "";
    DJ.copy(url).then(ok => DJ.toast(ok ? "링크를 복사했어요" : "복사하지 못했어요", ok ? "받은 사람은 같은 조건으로 시작해요." + note : "주소창의 주소를 직접 복사해 주세요.", 6000));
  });
  let staggered = false;
  function results() {
    gridBox.removeAttribute("aria-busy");   // 스켈레톤 자리표시는 아래 replaceChildren 에서 지워짐
    const idle = !narrowed();
    document.querySelector("[data-sv-wait]").hidden = !idle;
    document.querySelector("#results .seg").hidden = idle;
    const mg = document.querySelector("[data-sv-map]"); if (mg) mg.hidden = idle;   // 조건을 고른 뒤에만(저장된 조건을 지도가 읽음)
    const qstr = DJ.condQuery ? DJ.condQuery(S) : "";
    if (mg) mg.setAttribute("href", "map.html" + (qstr && !works(S).length ? "?" + qstr : ""));   // 직장 조건이 있으면 주소에 못 담으니 저장된 조건으로 그대로 이어감(지금 동작)
    const sb = document.querySelector("[data-sv-share]"); if (sb) sb.hidden = idle || !qstr;
    if (idle) {   // 조건을 고르기 전엔 단지를 늘어놓지 않아요
      list = []; shown = 0; peek();
      document.querySelector("[data-sv-res-n]").textContent = "";
      document.querySelector("[data-sv-tags]").replaceChildren();
      gridBox.replaceChildren();
      more.hidden = true;
      if (window.DJUnderlay) DJUnderlay.hide(document.querySelector("[data-underlay=fd]"));
      return;
    }
    list = ALL.filter(c => pass(c, S)).map(c => ({ c, f: fit(c, S) }));
    const priceOf = x => (x.f[0] || [0, x.c.p || Infinity])[1];
    list.sort((a, b) => S.sort === "p" ? priceOf(a) - priceOf(b) : (b.c.i || 0) - (a.c.i || 0));
    document.querySelector("[data-sv-res-n]").textContent = list.length.toLocaleString() + "곳";
    const tg = document.querySelector("[data-sv-tags]");
    tg.replaceChildren(...tagItems().map(({ t, step }) => {
      const b = el("button", "chip sm sv-tag", t); b.type = "button"; b.setAttribute("aria-label", t + " 조건 고치기");
      b.addEventListener("click", () => { S.step = Math.max(0, STEPS.findIndex(x => x.id === step)); if (adv && ADV.includes(step)) adv.open = true; render(); box.scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth", block: "start" }); });
      return b;
    }));
    gridBox.replaceChildren();
    shown = 0;
    page();
    if (!list.length) gridBox.append(relax());
    else if (!staggered) { staggered = true; DJ.stagger(gridBox.children); }   // 이 화면에서 결과가 처음 나올 때 한 번만(조건을 바꿔 다시 그릴 때는 부르지 않음)
    peek();
    fdUnderlay();
  }
  // 질문 바로 위 '바로 보기' 줄: 조건을 바꿀 때마다 지금 맨 위 후보 3곳이 바뀐다 (결과 목록과 같은 계산, 새 저장 없음)
  function peek() {
    const pk = box.querySelector("[data-sv-peek]");
    if (!pk) return;
    if (!narrowed()) { pk.className = "sv-peek idle"; pk.replaceChildren(); return; }   // 조건이 없을 땐 빈 칸(같은 안내 문장 반복 제거)
    if (!list.length) { pk.className = "sv-peek idle"; pk.replaceChildren(el("p", "sv-peek-hint", "맞는 단지가 없어요. 조건을 하나 풀어 보세요")); return; }
    pk.className = "sv-peek";
    const row = el("div", "sv-peek-row");
    list.slice(0, 3).forEach(({ c, f }) => {
      const a = el("a", "sv-peek-card"); a.href = DJ.href(c);
      a.append(el("b", "", c.n), el("span", "", f.length ? `${f[0][0]}평 ${eok(f[0][1])}` : (DJ.place(c) || "")));
      row.append(a);
    });
    if (list.length > 3) { const m = el("a", "sv-peek-card more", `${(list.length - 3).toLocaleString()}곳 더`); m.href = "#results"; row.append(m); }
    pk.replaceChildren(row);
  }
  // 언더레이(결과 끝): 같은 조건으로 다른 지역을 열어 보는 실제 링크. 구·역까지 거리는 지역마다 뜻이 달라 빼고, 예산·평형·준공·꼭 필요한 것·학교만 이어 감. 저장은 하지 않음
  function fdUnderlay() {
    const U = window.DJUnderlay, host = document.querySelector("[data-underlay=fd]");
    if (!U || !host) return;
    let rg = []; try { rg = JSON.parse(document.getElementById("ul-regions").textContent) || []; } catch (e) { /* 지역 목록이 없으면 제안하지 않음 */ }
    const q = list.length && DJ.condQuery ? DJ.condQuery(Object.assign({}, S, { gus: [], stn: 0 })) : "";
    if (!q || !rg.length) { U.hide(host); return; }
    U.show(host, { id: "fd", title: S.budget > 0 ? "비슷한 가격대, 다른 지역도 볼까요?" : "같은 조건으로, 다른 지역도 볼까요?", sub: "조건은 그대로 두고 지역만 바꿔서 열어요. 구와 역까지 거리는 지역마다 달라서 뺐어요.",
      links: rg.slice(0, 3).map(g => ({ href: g.url + "finder.html?" + q + "#results", label: g.name + "에서 보기" })) });
  }
  // 결과가 없을 때: 어떤 조건을 빼면 몇 곳이 되는지 보여주고 바로 뺄 수 있게
  function relax() {
    const wrap = el("div", "sv-empty");
    wrap.append(el("p", "", "조건에 맞는 아파트가 없습니다. 지역이나 예산을 조정하거나 조건을 하나 빼 보세요."));
    const opts = STEPS.map((st, i) => {
      if (!st.on()) return null;
      const keep = Object.assign({}, S);   // clear() 는 값을 새로 넣기만 해서 얕은 복사로 되돌릴 수 있음
      st.clear(); const n = count(S); Object.assign(S, keep);
      return { i, st, n };
    }).filter(x => x && x.n > 0).sort((a, b) => b.n - a.n).slice(0, 4);
    const row = el("div", "sv-relax");
    opts.forEach(({ i, st, n }) => {
      const b = el("button", "btn", `${st.name} 빼면 0곳 → ${n.toLocaleString()}곳`);
      b.type = "button";
      b.addEventListener("click", () => { STEPS[i].clear(); changed(); });
      row.append(b);
    });
    if (!opts.length) {
      const b = el("button", "btn", "조건 모두 지우고 처음부터");
      b.type = "button";
      b.addEventListener("click", reset);
      row.append(b);
    }
    wrap.append(row);
    return wrap;
  }
  function page() {
    const ws = works(S);
    list.slice(shown, shown + PAGE).forEach(({ c, f }) => {
      const bits = [];
      if (f.length) bits.push(`${f[0][0]}평 ${eok(f[0][1])}` + (f.length > 1 ? ` 외 ${f.length - 1}개 평형` : ""));
      ws.forEach(w => bits.push(`${shortName(w.name)} ${km(w.lat, w.lng, c.la, c.ln).toFixed(1)}km`));
      if (S.stn && c.f.subway != null) bits.push(`${box.dataset.stopShort || "역"} ${Math.round(c.f.subway)}m`);
      // 결과를 훑으며 바로 관심 단지에 담기: 집감 카드(미니) + 별. 카드 한 장에 이름·지역·등급·84㎡ 추정가, 조건에 맞는 이유는 위 한 줄
      gridBox.append(DJ.hc.fcard(c, { fav: true, cmp: toggleCmp, cmpPaint: paintCmp, match: bits.length ? bits.join(" · ") : "" }));
    });
    shown = Math.min(list.length, shown + PAGE);
    more.hidden = shown >= list.length;
    more.textContent = Math.min(PAGE, list.length - shown) + "곳 더 보기";
  }
  more.addEventListener("click", page);

  // ---------- 비교함 (이 화면 안에서만 기억: 새 저장 키 없음. '비교하기'는 기존 compare.html?s= 로 넘김) ----------
  const CMP_MAX = 4;
  let basket = [];
  const bar = el("div", "fd-cmpbar"); bar.hidden = true; bar.setAttribute("role", "region"); bar.setAttribute("aria-label", "비교함");
  const barTxt = el("span", "fd-cmp-txt"), barGo = el("a", "btn primary fd-cmp-go"), barClear = el("button", "btn ghost fd-cmp-clear", "비우기"); barClear.type = "button";
  bar.append(barTxt, barClear, barGo); document.body.append(bar);
  let resVisible = false;
  function paintCmp(b) {
    const on = basket.includes(b.dataset.slug), c = (DJ.data.cache || {}).bySlug;
    b.setAttribute("aria-pressed", String(on)); b.classList.toggle("on", on);
    b.setAttribute("aria-label", (on ? "비교함에서 빼기" : "비교함에 담기") + (c && c[b.dataset.slug] ? " · " + c[b.dataset.slug].n : ""));
    b.firstChild.textContent = on ? "✓ 비교" : "비교";
  }
  function paintBar() {
    document.querySelectorAll(".hc-cmp").forEach(paintCmp);
    bar.hidden = !basket.length || !resVisible;
    barTxt.textContent = `비교함 ${basket.length}/${CMP_MAX}`;
    barGo.textContent = basket.length >= 2 ? "나란히 비교하기" : "1곳 더 고르면 비교해요";
    barGo.setAttribute("aria-disabled", String(basket.length < 2));
    barGo.href = basket.length >= 2 ? (window.DJ_ROOT || "") + "compare.html?s=" + basket.join(",") : "#results";
    document.documentElement.classList.toggle("fd-cmp-on", !bar.hidden);
  }
  function toggleCmp(c) {
    if (basket.includes(c.s)) {
      const was = basket.slice(); basket = basket.filter(x => x !== c.s); paintBar();
      DJ.toastUndo(c.n + " 비교함에서 뺐어요", "", () => { basket = was; paintBar(); });
      return;
    }
    if (basket.length >= CMP_MAX) { DJ.toast("비교는 " + CMP_MAX + "곳까지 담을 수 있어요", "비교함에서 하나를 빼고 담아 주세요."); return; }   // 담기 전에 알림 (자동으로 빼지 않음)
    const was = basket.slice(); basket = [...basket, c.s]; paintBar();
    DJ.toastUndo(c.n + " 비교함에 담았어요 (" + basket.length + "/" + CMP_MAX + ")", "", () => { basket = was; paintBar(); });
  }
  barClear.addEventListener("click", () => { const was = basket.slice(); basket = []; paintBar(); DJ.toastUndo("비교함을 비웠어요", "", () => { basket = was; paintBar(); }); });
  barGo.addEventListener("click", e => { if (basket.length < 2) { e.preventDefault(); document.getElementById("results").scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth" }); } });
  if ("IntersectionObserver" in window) new IntersectionObserver(es => { resVisible = es.some(x => x.isIntersecting); paintBar(); }, { rootMargin: "0px 0px -20% 0px" }).observe(document.getElementById("results"));
  else { resVisible = true; }

  document.querySelectorAll("[data-sort]").forEach(b => b.addEventListener("click", () => {
    S.sort = b.dataset.sort;
    document.querySelectorAll("[data-sort]").forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-pressed", x === b); });
    results(); save();
  }));

  let STATS = [];
  DJ.data().then(d => {
    DJ.data.cache = d;
    ALL = d.complexes;
    STATS = d.stats;
    const q70 = arr => { const v = arr.filter(x => x != null).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length * 0.7)] : Infinity; };
    ctx = { hasHub: ALL.some(c => c.hm != null), acadQ: q70(ALL.map(c => c.f.academy_math ?? c.f.academy)),
            eduQ: q70(ALL.map(c => c.ed)), hospQ: q70(ALL.map(c => c.f.hospital)) };
    if (!ALL.some(c => c.f.mart !== undefined)) MUST.splice(MUST.findIndex(m => m.id === "mart"), 1);
    // 단지 정보(세대수·주차)가 없으면 그 조건은 빼요
    if (!ALL.some(c => c.hh)) for (const id of ["big", "mid", "park"]) MUST.splice(MUST.findIndex(m => m.id === id), 1);
    if (!ALL.some(c => c.hl)) MUST.splice(MUST.findIndex(m => m.id === "flat"), 1);   // 언덕 자료가 없는 지역
    document.querySelectorAll("[data-sort]").forEach(x => { x.classList.toggle("active", x.dataset.sort === S.sort); x.setAttribute("aria-pressed", x.dataset.sort === S.sort); });
    const fromSearch = fromUrl();
    // 자세한 조건을 이미 골라 둔 사람에게는 펼쳐서 보여 줌. 단, 조건을 주소로 들고 온 사람(검색창·공유·지역 바꾸기 링크)은 결과를 보러 온 것이라 닫아 둠:
    // 자료가 도착한 순간 이 상자가 56px→1257px 로 한꺼번에 펼쳐져 아래 결과가 1260px 밀려나던 것(화면 밀림 0.9). 조건은 결과 위 칩으로 보이고, 칩을 누르면 그 질문이 펼쳐짐
    if (adv && !fromSearch && ADV.some(id => STEPS[idx(id)].on())) adv.open = true;
    changed();
    if (fromSearch) document.getElementById("results").scrollIntoView();
  }).catch(() => {   // 단지 목록을 못 받았을 때: 빈 화면 대신 안내와 다시 시도 (자동으로 조건을 지우지 않음)
    box.querySelector("[data-sv-n]").textContent = "-";
    const ic = el("span", "il-art"); ic.setAttribute("aria-hidden", "true"); ic.innerHTML = '<svg viewBox="0 0 96 96" width="88" height="88" aria-hidden="true" focusable="false" stroke="currentColor" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 42a40 40 0 0156 0M30 54a26 26 0 0136 0M40 65a12 12 0 0116 0"/><circle cx="48" cy="75" r="2.6" fill="currentColor"/><path d="M22 20l52 52" stroke="var(--il-mute)"/></svg>';   // 장식 그림(직접 그린 선, 외부 파일 없음)
    const advBox = q.closest("details"); if (advBox) advBox.open = true;   // 안내·다시 시도가 닫힌 상자 안에 있어 안 보이던 것
    q.replaceChildren(ic, el("h3", "sv-qt", "단지 목록을 불러오지 못했어요"), el("p", "sv-qs", "인터넷 연결을 확인하고 다시 시도해 주세요. 골라 둔 조건은 그대로 남아 있어요."));
    const retry = el("button", "btn primary", "다시 시도"); retry.type = "button"; retry.addEventListener("click", () => location.reload()); q.append(retry);
    document.querySelector("[data-sv-wait]").hidden = true;
    gridBox.replaceChildren(el("p", "sv-empty", "결과를 불러오지 못했어요. 위의 '다시 시도'를 눌러 주세요."));
  });
  // 키보드가 올라오면 입력 중인 칸을 화면 가운데로 (가림 방지; 아래 버튼 줄은 CSS 로 키보드 위에 붙음)
  box.addEventListener("focusin", e => { if (e.target.matches("input")) setTimeout(() => e.target.scrollIntoView({ block: "center", behavior: DJ.calm ? "auto" : "smooth" }), 320); });

  // 검색창에서 '7억 이하 30평대'처럼 조건을 넣고 오면 (finder.html?budget=7&py=30#results) 그 조건으로 새로 시작합니다.
  // 상황·대출 계산 값과 정렬은 그대로 두고, 주소의 조건은 한 번 읽은 뒤 지웁니다 (새로고침해도 고친 조건 유지).
  function fromUrl() {
    const qs = new URLSearchParams(location.search);
    const list = k => (qs.get(k) || "").split(",").filter(Boolean);
    if (!["budget", "py", "gu", "age", "stn", "sch", "must"].some(k => qs.has(k))) return false;
    Object.assign(S, blank(), { sort: S.sort, here: S.here, status: S.status, af: S.af });
    const at = [];
    const b = +qs.get("budget");
    if (b > 0) { S.budget = b; at.push("budget"); }
    S.py = list("py").filter(id => PY.some(p => p.id === id)); if (S.py.length) at.push("py");
    const gus = new Set(ALL.map(c => c.gu));
    S.gus = list("gu").filter(g => gus.has(g)); if (S.gus.length) at.push("gu");
    if (AGE.some(a => a.id && a.id === qs.get("age"))) { S.age = qs.get("age"); at.push("age"); }
    S.stn = Math.max(0, +qs.get("stn") || 0); S.sch = Math.max(0, +qs.get("sch") || 0); if (S.stn || S.sch) at.push("near");
    S.must = list("must").filter(id => MUST.some(m => m.id === id)); if (S.must.length) at.push("must");
    S.step = idx(at.length ? ORDER[Math.max(...at.map(id => ORDER.indexOf(id)))] : "budget");
    try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) { /* 그대로 */ }
    return true;
  }
})();
