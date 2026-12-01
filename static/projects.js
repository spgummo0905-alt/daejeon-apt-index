(function () {
  const root = document.getElementById("projects");
  if (!root) return;
  const { el } = DJ, P = DJProjects, REGION = root.dataset.region;
  const find = s => root.querySelector(s), form = find("[data-pj-create]"), edit = find("[data-pj-edit]");
  const editor = find("[data-pj-editor]"), status = find("[data-pj-status]");
  const picked = new Set();
  let current = null, D = null, journal = null;
  let searchLimit = 12, lastOpened = null;
  const wsDialog = find("[data-pj-workspace]");
  const workspace = DJProjectWorkspace({ dialog: wsDialog,
    context: () => current && D ? { project: current, data: D, selected: [...picked] } : null,
    onAdd: s => { if (D.bySlug[s]) add(D.bySlug[s]); },
    onLogin: () => DJ.loginPrompt?.("기록 이어 보기") });
  wsDialog.addEventListener("close", () => { if (current && D) summary(); });   // 현장 체크·방문 기록을 닫으면 정리를 새로 모아요
  function error(e) {
    status.textContent = e.message === "conflict" ? "다른 화면에서 프로젝트가 바뀌었어요. 내용을 복사해 두고 새로고침한 뒤 다시 저장해 주세요."
      : e.message === "fields" ? "프로젝트 이름은 1~50자, 중요한 조건은 200자 이내로, 방문 예정일은 오늘 이후 날짜로 적어 주세요."
      : e.message === "limit" ? "진행 중인 프로젝트와 프로젝트별 후보는 각각 100개까지예요. 끝난 프로젝트는 보관해 주세요."
      : "프로젝트를 저장하지 못했어요. 계정 연결 상태와 브라우저 저장 공간을 확인해 주세요.";
    DJ.toast("변경을 저장하지 못했어요", status.textContent);
  }
  function mutate(patch) {
    if (!current) return false;
    if ((patch.name === undefined && metadataDirty() || journal?.dirty()) && !confirm("저장하지 않은 수정·방문 메모가 있어요. 저장하지 않고 진행할까요?")) return false;
    try { current = P.update(current.id, REGION, current.updated, patch); status.textContent = "프로젝트를 저장했어요."; render(); return true; }
    catch (e) { error(e); return false; }
  }
  function add(c) {
    if (!current || current.archived) return;
    if (current.slugs.includes(c.s)) { DJ.toast("이미 담은 후보예요", "이 프로젝트의 후보 목록에서 확인해 주세요."); return; }
    return mutate({ slugs: [...current.slugs, c.s] });
  }
  // V6-3 내 표시: 마음에 들어요 · 더 볼래요 · 접어 둘게요. 같은 버튼을 다시 누르면 풀림. 저장이 확인된 뒤에만 채워지고 '저장됨'이 붙음(실패하면 원래대로 + 안내). 앱은 판단하지 않고 누른 것만 기록
  function pickRow(slug, name) {
    const row = el("div", "pj-pick"), lab = el("span", "pj-pick-t", "내 표시"), btns = el("div", "pj-pick-b"), note = el("p", "pj-pick-n"); note.setAttribute("role", "status");
    const paint = (saved) => {
      const cur = DJProjectPicks.get(current.id, slug), at = DJProjectPicks.when(current.id, slug);
      btns.querySelectorAll("button").forEach(b => { const on = b.dataset.state === cur; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on ? "true" : "false"); });
      note.textContent = cur === "fold" ? "접어 뒀어요 · 기록과 사진은 그대로 있어요. 다시 누르면 돌아와요."
        : cur && saved ? `저장됨 · ${new Date(at).getMonth() + 1}.${new Date(at).getDate()}` : "";
    };
    DJProjectPicks.STATES.forEach(st => {
      const b = el("button", "pj-pick-btn", DJProjectPicks.LABEL[st]); b.type = "button"; b.dataset.state = st;
      b.setAttribute("aria-label", `${name} ${DJProjectPicks.LABEL[st]}`);
      b.addEventListener("click", () => {
        const next = DJProjectPicks.get(current.id, slug) === st ? "" : st;
        if (!DJProjectPicks.set(current.id, slug, next)) { paint(false); note.textContent = "저장하지 못했어요. 다시 눌러 주세요."; return; }   // 저장 확인 전에는 채우지 않음
        paint(true);
        wrap_(row).classList.toggle("pj-is-fold", next === "fold");
        const hint = find("[data-pj-pick-hint]"); if (hint) hint.hidden = true;
        render();   // 정한 집 줄·맨 위 한 줄까지 한 번에 맞춤(저장은 위에서 이미 확인됨)
      });
      btns.append(b);
    });
    // V7-6 이 집으로 정했어요: 마음에 든 곳 카드 안의 작은 글자 한 줄(큰 버튼에는 올리지 않음). 이유는 묻지 않고, 앱이 대신 정하지 않음
    const decideRow = el("div", "pj-decide");
    const dpaint = () => {
      const cur = DJProjectPicks.get(current.id, slug), d = DJProjectPicks.decided(current.id);
      decideRow.replaceChildren(); decideRow.hidden = cur !== "like" && d !== slug;
      if (d === slug) { const at = new Date(DJProjectPicks.decidedAt(current.id)); decideRow.append(el("span", "pj-stamp", `정한 집 · ${at.getMonth() + 1}.${at.getDate()}`)); }
      else if (cur === "like") {
        const b = el("button", "pj-decide-b", "이 집으로 정했어요"); b.type = "button"; b.setAttribute("aria-label", `${name} 이 집으로 정했어요`);
        b.addEventListener("click", () => { if (!DJProjectPicks.decide(current.id, slug)) { note.textContent = "저장하지 못했어요. 다시 눌러 주세요."; return; } render(); });   // 저장 확인 뒤에만 도장
        decideRow.append(b);
      }
    };
    dpaint();
    row.append(lab, btns, note, decideRow); paint(false); return row;
  }
  const wrap_ = row => row.closest(".pj-candidate") || row;
  // 담아 둔 곳(관심 단지 + 임장 코스) 중 이 프로젝트에 없는 것
  function savedPlaces() {
    if (!current || !D || DJ.locked()) return [];
    const st = DJ.load("course", {}), course = Array.isArray(st.list) && !st.auto ? st.list : [];
    return DJProjectFlow.saved(DJ.favs(), course, current.slugs, D.bySlug);
  }
  function importSaved() {
    const room = P.MAX - current.slugs.length, list = savedPlaces().slice(0, Math.max(0, room));
    if (!list.length) return;
    if (mutate({ slugs: [...current.slugs, ...list] })) DJ.toast(`${list.length}곳을 후보로 가져왔어요`, "관심 단지와 임장 코스는 그대로 남아 있어요.");   // 저장이 확인된 뒤에만 알림
  }
  function metadataDirty() { return current && (edit.elements.name.value !== current.name || edit.elements.goal.value !== current.goal); }
  function dirty() { return metadataDirty() || journal?.dirty() || workspace.dirty(); }
  DJ.hasProjectDraft = () => !!(form.elements.name.value.trim() || form.elements.goal.value.trim() || dirty());
  function updatedElsewhere() {
    if (DJ.hasProjectDraft()) { status.textContent = "다른 화면의 변경이 도착했어요. 작성 중인 내용을 먼저 저장해 주세요."; return; }
    if (current) current = P.read(current.id);
    render(); status.textContent = "다른 화면의 변경을 반영했어요. 검색 조건과 후보 선택은 유지됩니다.";
  }
  addEventListener("dj:projects-updated", updatedElsewhere);
  function choose(p) {
    if (dirty() && !confirm("저장하지 않은 수정·방문 메모가 있어요. 저장하지 않고 다른 프로젝트를 볼까요?")) return;
    workspace.reset(); journal = null;
    current = p; picked.clear(); render();
  }
  form.addEventListener("submit", e => {
    e.preventDefault();
    if (dirty() && !confirm("저장하지 않은 수정이 있어요. 새 프로젝트 만들기로 이동할까요?")) return;
    try { const p = P.create(form.elements.name.value, form.elements.goal.value, REGION); workspace.reset(); journal = null; current = p; picked.clear(); form.reset();
      status.textContent = "프로젝트를 만들었어요. 이제 후보를 담아보세요."; render(); find("[data-pj-new]").open = false; find("#pj-search").focus(); }
    catch (e) { error(e); }
  });
  edit.addEventListener("submit", e => { e.preventDefault(); mutate({ name: edit.elements.name.value, goal: edit.elements.goal.value }); });
  find("[data-pj-toggle]").addEventListener("click", () => { if (current) mutate({ archived: !current.archived }); });
  function projectButton(p) {
    const b = el("button", "pj-item" + (current?.id === p.id ? " on" : "")); b.type = "button";
    b.setAttribute("aria-pressed", current?.id === p.id ? "true" : "false");
    const visits = DJVisitLog.list({ region: REGION, projectId: p.id }).length;
    b.append(el("b", "", p.name), el("span", "", `후보 ${p.slugs.length}곳 · 방문 ${visits}건${p.archived ? " · 보관 중" : ""}`));
    b.addEventListener("click", () => choose(p)); return b;
  }
  function render() {
    const projects = P.list(REGION), active = projects.filter(p => !p.archived), archived = projects.filter(p => p.archived);
    root.classList.toggle("pj-none", !projects.length);
    find("[data-pj-list]").replaceChildren(...active.map(projectButton));
    find("[data-pj-empty]").hidden = !!active.length;
    if (!active.length && archived.length) find("[data-pj-empty]").textContent = "진행 중인 프로젝트가 없어요. 보관함에서 다시 시작할 수 있습니다.";
    find("[data-pj-archive]").hidden = !archived.length;
    find("[data-pj-archive-list]").replaceChildren(...archived.map(projectButton));
    const other = P.list().filter(p => p.region !== REGION).length;
    find("[data-pj-other]").hidden = !other;
    find("[data-pj-other]").textContent = `다른 지역 프로젝트 ${other}개는 위쪽 지역을 바꾸면 이어 볼 수 있어요.`;
    editor.hidden = !current || !D;   // 단지 자료가 오기 전에는 비어 있는 편집 영역을 보이지 않음
    root.classList.toggle("pj-wait", !!current && !D);   // 대신 그 자리를 미리 잡아 둠(바닥글이 화면 안에 있다가 아래로 밀려나는 흔들림 방지, style.css .pj-wait)
    if (!current || !D) { workspace.reset(); return; }
    find("[data-pj-title]").textContent = current.name;
    find("[data-pj-goal]").textContent = current.goal || "후보를 살펴보며 나에게 중요한 조건을 정해보세요.";
    find("[data-pj-state]").textContent = `${REGION} · ${current.archived ? "보관한 프로젝트" : "집 찾는 중"}`;
    find("[data-pj-toggle]").textContent = current.archived ? "다시 시작하기" : "프로젝트 보관하기";
    edit.elements.name.value = current.name; edit.elements.goal.value = current.goal;
    find("[data-pj-settings]").hidden = current.archived;
    find("[data-pj-add]").hidden = current.archived;
    if (lastOpened !== current.id) { lastOpened = current.id; find("[data-pj-add]").open = current.slugs.length < 2; }
    const favs = DJ.favs().map(s => D.bySlug[s]).filter(c => c && !current.slugs.includes(c.s));
    find("[data-pj-favs]").replaceChildren(...favs.map(c => { const b = el("button", "chip", "+ " + c.n); b.type = "button"; b.addEventListener("click", () => add(c)); return b; }));
    const cards = find("[data-pj-candidates]"); cards.replaceChildren();
    if (!current.slugs.length) {
      const emp = el("div", "pj-empty empty-next"), go = el("a", "btn primary", "아파트 찾으러 가기"); go.href = (window.DJ_ROOT || "") + "finder.html";
      const have = current.archived ? [] : savedPlaces();
      if (have.length) {   // 담아 둔 곳이 있으면 그것부터 가져오게 함(단지 화면의 '임장 코스에 넣기'는 코스에만 담기므로 여기서 이어 줌)
        const imp = el("button", "btn primary", `담아 둔 ${have.length}곳 가져오기`); imp.type = "button"; imp.dataset.pjImport = "";
        imp.addEventListener("click", importSaved);
        go.className = "btn ghost";
        emp.append(el("p", "muted", `관심 단지와 임장 코스에 담아 둔 ${have.length}곳이 있어요. 한 번에 후보로 가져올 수 있어요.`), imp, go);
      } else emp.append(el("p", "muted", "아직 담은 후보가 없어요. 눈여겨본 아파트 두 곳부터 시작해 보세요."), go);
      cards.append(emp);
    }
    {   // 첫 안내: 다녀온 곳이 있고 표시를 한 번도 안 남겼을 때만 한 줄. 첫 표시가 저장되면 사라지고 다시 안 나옴(시간으로 사라지지 않음)
      const ws = wentSet(), hint = find("[data-pj-pick-hint]");
      if (hint) hint.hidden = !(ws.size && !DJProjectPicks.any() && !current.archived);
    }
    current.slugs.forEach((s, idx) => {
      const c = D.bySlug[s], wrap = el("div", "pj-candidate");
      if (c) {
        const logs = DJVisitLog.list({ region: REGION, slug: s, projectId: current.id });
        const select = el("label", "pj-check"), cb = el("input"); cb.type = "checkbox"; cb.checked = picked.has(s);
        cb.setAttribute("aria-label", c.n + " 비교·코스에 선택");
        cb.addEventListener("change", () => { if (cb.checked) picked.add(s); else picked.delete(s); actions(); });
        select.append(cb);
        const main = el("button", "pj-cand-main"); main.type = "button";
        const info = el("span", "pj-cand-info");
        info.append(el("b", "", c.n), el("span", "muted", `${DJ.place(c)} · 84㎡ ${c.pt || "가격 정보 없음"}`));
        main.append(el("span", "pj-no", String(idx + 1)), el("span", "grade g-" + c.g, c.g), info);
        main.querySelector(".pj-no").setAttribute("aria-label", `방문 순서 ${idx + 1}번`);
        main.addEventListener("click", () => workspace.open("detail", s));
        const stampD = DJ.visit(s).d, went1 = logs.length || stampD;   // 도장만 찍은 단지도 다녀온 것으로 셈(V6-1)
        const state = el("span", "pj-cand-state" + (went1 ? " done" : ""), logs.length ? `다녀옴 · ${logs[0].date}` : stampD ? `다녀옴 · ${stampD}` : "아직 안 가봄");
        wrap.append(select, main, state);
        if (went1 || DJProjectPicks.get(current.id, s)) wrap.append(pickRow(s, c.n));   // 다녀온 곳과, 이미 표시를 남긴 곳(다녀왔어요를 꺼도 되돌릴 길을 남김). 표시 없는 안 가 본 곳 카드는 그대로
        if (DJProjectPicks.get(current.id, s) === "fold") wrap.classList.add("pj-is-fold");
        const note = DJ.visit(s);
        const field = el("button", "btn ghost sm", "현장 체크"); field.type = "button";
        field.setAttribute("aria-label", c.n + " 현장 체크와 지난 기록");
        field.addEventListener("click", () => workspace.open("field", s)); wrap.append(field);
        if (!current.archived) {   // V6-4 폰에서는 순서 이동·빼기를 '⋯' 한 곳으로 모음(데스크톱은 그대로 보임). 기능은 그대로, 펼치기만
          const more = el("button", "btn ghost sm pj-more-b", "⋯"); more.type = "button";
          more.setAttribute("aria-label", c.n + " 순서 바꾸기·빼기 열기"); more.setAttribute("aria-expanded", "false");
          more.addEventListener("click", () => { const on = wrap.classList.toggle("pj-tools-open"); more.setAttribute("aria-expanded", on ? "true" : "false"); });
          wrap.append(more);
        }
        if (note.d || note.m) wrap.append(el("p", "pj-note", `${note.d ? note.d + " 방문 · " : ""}${note.m ? note.m.slice(0, 90) : "단지에 현장 기록이 있어요"}`));
      } else wrap.append(el("p", "muted", `현재 자료에 없는 후보 (${s}) · 기록은 유지됩니다.`));
      if (!current.archived && current.slugs.length > 1) {   // 방문 순서 바꾸기: 후보 목록 순서만 바꿈(후보·기록은 그대로)
        const mv = el("span", "pj-mv");
        const grab = el("button", "pj-mvb pj-grab", "≡"); grab.type = "button";
        grab.setAttribute("aria-label", `${c?.n || s} 끌어서 순서 바꾸기. 키보드는 위·아래 버튼을 쓰세요`);
        grab.addEventListener("pointerdown", e => dragReorder(e, wrap, idx, cards)); mv.append(grab);
        [["↑", -1, "위로"], ["↓", 1, "아래로"]].forEach(([ch, dir, word]) => {
          const b = el("button", "pj-mvb", ch); b.type = "button"; b.disabled = idx + dir < 0 || idx + dir >= current.slugs.length;
          b.setAttribute("aria-label", `${c?.n || s} 방문 순서 ${word}`);
          b.addEventListener("click", () => { const a = current.slugs.slice(); [a[idx], a[idx + dir]] = [a[idx + dir], a[idx]]; mutate({ slugs: a }); });
          mv.append(b);
        });
        wrap.append(mv);
      }
      if (!current.archived) {
        const remove = el("button", "btn ghost sm pj-remove", "빼기"); remove.type = "button";
        remove.setAttribute("aria-label", (c?.n || s) + " 이 프로젝트 후보에서 빼기");
        remove.addEventListener("click", () => { if (mutate({ slugs: current.slugs.filter(x => x !== s) })) { picked.delete(s); actions(); } });
        wrap.append(remove);
      }
      cards.append(wrap);
    });
    dash(); plan(); summary(); startBar();
    journal = DJVisitLogUI({ region: REGION, projectId: current.id, candidates: current.slugs.map(s => D.bySlug[s]).filter(Boolean),
      names: Object.fromEntries(Object.values(D.bySlug).map(c => [c.s, c.n])), archived: current.archived, data: D });
    find("[data-pj-journal]").replaceChildren(journal.element);
    renderSearch(); workspace.refresh();
    actions();
  }
  // 다녀온 뒤 정리: 후보마다 확인한 것·아직 못 확인한 것·남긴 메모 (방문 기록을 모아 보여 줄 뿐, 평가는 하지 않아요)
  // 방문 요약 계산 재료 모으기 (다녀온 뒤 정리와 한 장 보고서가 같은 자료를 씀: 후보 순서대로 모든 후보, visited 로 구분)
  function summaryRows() {
    const logs = DJVisitLog.list({ region: REGION, projectId: current.id });
    const names = Object.fromEntries(Object.values(D.bySlug).map(c => [c.s, c.n]));
    // 현장 모드의 단지 공통 기록: 다녀온 날·메모, 체크는 하나라도 눌렀을 때만 (안 눌렀는데 전부 '못 확인'으로 쏟아지지 않게)
    const field = {};
    current.slugs.forEach(s => {
      const c = D.bySlug[s], v = DJ.visit(s); if (!c) return;
      const any = v.c.some(Boolean) || Object.values(v.x).some(Boolean);
      const labels = any ? [...DJ.CHECK.map((label, i) => ({ label, on: !!v.c[i] })), ...DJ.visitItems(c, REGION).map(([k, label]) => ({ label, on: !!v.x[k] }))] : null;
      if (v.d || v.m || labels) field[s] = { d: v.d || "", m: v.m || "", labels };
    });
    return DJVisitSummary.build(current.slugs, logs, names, field);
  }
  function summary() {
    const box = find("[data-pj-summary]"); box.replaceChildren();
    const rows = summaryRows().filter(r => r.visited);
    box.hidden = !rows.length; if (!rows.length) return;
    box.append(el("h3", "", "다녀온 뒤 정리"), el("p", "sv-note", "방문 기록과 현장 체크에서 모은 내용이에요. 어느 집이 낫다는 판단은 하지 않아요."));
    const again = rows.filter(r => D.bySlug[r.slug]).slice(0, 4).map(r => r.slug);   // 다녀온 단지로 다시 비교 (2곳 이상일 때만)
    if (again.length >= 2) {
      const a = el("a", "btn sm", `다녀온 ${again.length}곳 다시 비교하기`);
      a.href = "compare.html?s=" + again.map(encodeURIComponent).join(",");
      box.append(a);
    }
    rows.forEach(r => {
      const d = el("details", "pj-sum-row"); d.open = rows.length <= 2;
      const when = r.visits ? `방문 ${r.visits}번${r.last ? " · 마지막 " + r.last : ""}` : `현장 기록${r.last ? " · " + r.last : ""}`;
      d.append(el("summary", "", `${r.name} · ${when}${r.total ? ` · 확인 ${r.checked}/${r.total}` : ""}`));
      if (r.done.length) { d.append(el("p", "pj-sum-h", "확인한 것")); const ul = el("ul"); r.done.forEach(t => ul.append(el("li", "", "✓ " + t))); d.append(ul); }
      if (r.todo.length) {   // 길어지지 않게 5개까지만 보이고, 나머지는 펼쳐서
        d.append(el("p", "pj-sum-h", `아직 못 확인한 것 ${r.todo.length}가지`)); const ul = el("ul"); r.todo.slice(0, 5).forEach(t => ul.append(el("li", "", t))); d.append(ul);
        if (r.todo.length > 5) { const more = el("details", "pj-sum-more"); more.append(el("summary", "", `나머지 ${r.todo.length - 5}가지 보기`)); const ul2 = el("ul"); r.todo.slice(5).forEach(t => ul2.append(el("li", "", t))); more.append(ul2); d.append(more); }
      }
      if (!r.total) d.append(el("p", "muted", "체크한 항목이 아직 없어요. 현장 체크에서 확인한 것을 눌러 두면 여기에 모여요."));
      if (r.memos.length) { d.append(el("p", "pj-sum-h", "남긴 메모")); r.memos.forEach(m => d.append(el("p", "pj-sum-memo", `${m.field ? "현장 메모" : m.date + (m.period ? " " + m.period : "")}${m.field && m.date ? " (" + m.date + ")" : ""} · ${m.text}`))); }
      box.append(d);
    });
  }
  // 한 장 보고서: 내 조건 / 후보별 공개 자료 숫자 / 확인한 것 / 아직 못 확인한 것 / 내 메모를 따로 모아 인쇄·PDF 로 (계산은 project-report.js).
  // 임장 노트 엑셀·인쇄(관심 화면)와 달리 한 프로젝트의 후보를 한 장에서 견주어 볼 수 있게 하고, 기록이 없는 칸은 만들지 않아요.
  function report() {
    if (!current || !D) return;
    const r = DJProjectReport.build({ project: current, rows: summaryRows(), bySlug: D.bySlug, today: DJ.today(), region: REGION });
    const sheet = el("section", "pj-report");
    sheet.append(el("h2", "", r.title), el("p", "pj-r-sub", `집감 ${REGION} · ${r.date} 정리 · 후보 ${r.totals.candidates}곳 (다녀온 곳 ${r.totals.visited}, 아직 ${r.totals.pending})`));
    if (r.conditions) { const b = el("div", "pj-r-box"); b.append(el("h3", "", "내가 정한 조건"), el("p", "pj-r-cond", r.conditions)); sheet.append(b); }
    const addFacts = (art, f) => { if (f.length) { const dl = el("dl", "pj-r-facts"); f.forEach(([k, v]) => dl.append(el("dt", "", k), el("dd", "", v))); art.append(dl); } };
    r.visited.forEach(v => {
      const art = el("article", "pj-r-c");
      art.append(el("h3", "", v.name), el("p", "pj-r-meta", [v.place, v.visits ? `방문 ${v.visits}번` : "현장 기록", v.last ? "마지막 " + v.last : "", v.total ? `확인 ${v.checked}/${v.total}` : ""].filter(Boolean).join(" · ")));
      addFacts(art, v.facts);
      if (v.done.length) { art.append(el("h4", "", "직접 확인한 것")); const ul = el("ul", "pj-r-done"); v.done.forEach(x => ul.append(el("li", "", "✓ " + x))); art.append(ul); }
      if (v.todo.length) { art.append(el("h4", "", `아직 확인 못 한 것 ${v.todo.length}가지`)); const ul = el("ul", "pj-r-todo"); v.todo.forEach(x => ul.append(el("li", "", "☐ " + x))); art.append(ul); }
      if (v.memos.length) { art.append(el("h4", "", "내가 남긴 메모")); v.memos.forEach(m => {
        const head = m.field ? "현장 메모" : m.date + (m.period ? " " + m.period : "");
        DJProjectReport.chunks(m.text).forEach((part, k) => {
          const box = el("div", "pj-r-mb");   // 토막 하나는 쪽 중간에서 끊기지 않음
          if (k) box.append(el("p", "pj-r-more", `${v.name} · ${head} 이어서`));
          box.append(el("p", "pj-r-memo", k ? part : `${head}: ${part}`));
          art.append(box);
        });
      }); }
      sheet.append(art);
    });
    if (r.pending.length) {
      const art = el("article", "pj-r-c"); art.append(el("h3", "", "아직 다녀오지 않은 후보"));
      const ul = el("ul", "pj-r-pend");
      r.pending.forEach(v => ul.append(el("li", "", [v.name, v.place, ...v.facts.map(([k, x]) => `${k} ${x}`)].filter(Boolean).join(" · "))));
      art.append(ul); sheet.append(art);
    }
    sheet.append(el("p", "pj-r-note", r.notice));
    return DJ.printSheet(sheet);
  }
  find("[data-pj-report]").addEventListener("click", () => { report(); });
  // 한눈에 보는 현황: 후보 수·다녀온 단지·방문 기록, 3단계 진행, 지금 할 일 하나
  function openDiscover() {
    const d = find("[data-pj-add]"); d.open = true;
    d.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    find("#pj-search").focus({ preventScroll: true });
  }
  // 다녀온 단지: 날짜별 방문 기록 또는 현장 모드 도장(화면마다 세는 기준이 달랐던 것을 하나로, 저장은 그대로)
  function wentSet() { return DJProjectFlow.visited(current.slugs.filter(s => D.bySlug[s]), DJVisitLog.list({ region: REGION, projectId: current.id }), s => DJ.visit(s).d); }
  function pickAndOpen(kind, only) {
    const went = wentSet();
    let list = current.slugs.filter(s => D.bySlug[s]).sort((a, b) => went.has(b) - went.has(a));
    if (only) list = list.filter(s => DJProjectPicks.get(current.id, s) === only);   // V7-6 꼬리 규칙: 내가 표시한 곳만
    if (kind === "course") list = list.filter(s => Number.isFinite(D.bySlug[s].la) && Number.isFinite(D.bySlug[s].ln));
    picked.clear(); list.slice(0, kind === "course" ? 8 : 4).forEach(s => picked.add(s));
    render(); workspace.open(kind);
  }
  // 방문 예정일: 예정일(계획)과 실제 방문 기록(visitlog)을 날짜로만 견줘 보여 줌. 서로의 데이터는 바꾸지 않음
  const dayDiff = (a, b) => Math.round((new Date(a + "T12:00:00Z") - new Date(b + "T12:00:00Z")) / 86400000);
  const niceDate = d => `${+d.slice(5, 7)}월 ${+d.slice(8, 10)}일`;
  function plan() {
    const box = find("[data-pj-plan]"), state = find("[data-pj-plan-state]"), f = find("[data-pj-plan-form]"), clear = find("[data-pj-plan-clear]");
    const date = f.elements.planned, today = DJ.today();
    box.hidden = current.archived; if (current.archived) return;
    date.min = today; date.value = current.planned || "";
    f.querySelector("[data-pj-plan-save]").textContent = current.planned ? "예정일 바꾸기" : "예정일 저장";
    clear.hidden = !current.planned;
    state.replaceChildren();
    if (!current.planned) { state.textContent = "아직 정한 방문 예정일이 없어요."; return; }
    const d = dayDiff(current.planned, today);
    const logs = DJVisitLog.list({ region: REGION, projectId: current.id }), onDay = logs.filter(v => v.date === current.planned).length;
    const whenText = d > 0 ? `${niceDate(current.planned)} (${d}일 남음)` : d === 0 ? `${niceDate(current.planned)} (오늘)` : `${niceDate(current.planned)} (${-d}일 지남)`;
    state.append(el("b", "", "예정 · " + whenText));
    if (d < 0 && !onDay) {
      state.append(el("span", "muted", "예정일이 지났어요. 다녀왔다면 방문 기록을 남기고, 일정이 바뀌었다면 새 날짜를 골라 주세요."));
      const go = el("button", "btn sm", "방문 기록 남기기"); go.type = "button"; go.addEventListener("click", () => workspace.open("history")); state.append(go);
    } else if (onDay) state.append(el("span", "muted", `예정일에 남긴 방문 기록이 ${onDay}건 있어요.`));
  }
  find("[data-pj-plan-form]").addEventListener("submit", e => { e.preventDefault(); mutate({ planned: e.target.elements.planned.value }); });
  find("[data-pj-plan-clear]").addEventListener("click", () => { if (current && confirm("방문 예정일을 취소할까요? 후보와 방문 기록은 그대로예요.")) mutate({ planned: "" }); });
  // 진행 중 프로젝트의 맨 위 한 줄: 다음에 갈 단지 · 예정일 · 진행 · 방문 순서 (모두 이 프로젝트의 실제 기록에서만)
  function nextVisit(n, logs, went) {
    const box = find("[data-pj-nv]"); box.replaceChildren();
    box.hidden = current.archived || !n;
    if (box.hidden) return;
    const usable = current.slugs.filter(s => D.bySlug[s]);
    const doneSet = wentSet(), visited = s => doneSet.has(s);
    const next = usable.find(s => !visited(s));
    const head = el("div", "pj-nv-head");
    if (next) {
      head.append(el("small", "", "다음 방문"), el("b", "", `${usable.indexOf(next) + 1}번 ${D.bySlug[next].n}`));
      const d = current.planned ? dayDiff(current.planned, DJ.today()) : null;
      head.append(el("span", "muted", [current.planned ? (d > 0 ? `예정 ${niceDate(current.planned)} (${d}일 남음)` : d === 0 ? "예정 오늘" : `예정일 ${-d}일 지남`) : "방문 예정일 없음", `다녀온 단지 ${went}/${usable.length}곳`].join(" · ")));
      const go = el("button", "btn primary sm", "현장 체크 시작"); go.type = "button";
      go.addEventListener("click", () => workspace.open("field", next)); head.append(go);
    } else {
      head.append(el("small", "", "진행 상태"), el("b", "", "후보를 모두 다녀왔어요"));
      const a = el("a", "btn primary sm", "기록으로 다시 비교하기"); a.href = "compare.html?s=" + usable.slice(0, 4).map(encodeURIComponent).join(","); head.append(a);
    }
    const ol = el("ol", "pj-nv-order"); ol.setAttribute("aria-label", "방문 순서");
    usable.forEach((s, i) => { const li = el("li", visited(s) ? "done" : s === next ? "now" : ""); li.append(el("span", "pj-nv-n", visited(s) ? "✓" : String(i + 1)), el("span", "", D.bySlug[s].n)); if (s === next) li.setAttribute("aria-current", "step"); ol.append(li); });
    box.append(head, ol);
  }
  // 방문 순서를 끌어서 바꾸기 (손잡이를 잡고 위아래로). 위·아래 버튼은 그대로 있어 키보드로도 같은 일을 할 수 있음. 끌어 놓은 순서는 후보 목록 순서로만 저장됨
  function dragReorder(e, wrap, from, cards) {
    if (e.button > 0) return;
    e.preventDefault();
    const items = [...cards.children], y0 = e.clientY, h = wrap.getBoundingClientRect().height, handle = e.currentTarget;
    let to = from;
    wrap.classList.add("pj-dragging"); try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    const live = find("[data-pj-selection]");
    const move = ev => {
      const dy = ev.clientY - y0; wrap.style.transform = `translateY(${dy}px)`;
      const mid = wrap.getBoundingClientRect().top + h / 2;
      to = items.filter(n => n !== wrap && n.getBoundingClientRect().top + n.getBoundingClientRect().height / 2 < mid).length;
      items.forEach((n, i) => n.classList.toggle("pj-drop", n !== wrap && i === (to >= from ? to + 0 : to) && to !== from));
    };
    const end = ev => {
      handle.removeEventListener("pointermove", move); handle.removeEventListener("pointerup", end); handle.removeEventListener("pointercancel", cancel);
      wrap.classList.remove("pj-dragging"); wrap.style.transform = ""; items.forEach(n => n.classList.remove("pj-drop"));
      if (to !== from) { const a = current.slugs.slice(); const [m] = a.splice(from, 1); a.splice(to, 0, m); mutate({ slugs: a }); }
    };
    const cancel = () => { to = from; end(); };
    handle.addEventListener("pointermove", move); handle.addEventListener("pointerup", end); handle.addEventListener("pointercancel", cancel);
  }
  function dash() {
    const n = current.slugs.length, logs = DJVisitLog.list({ region: REGION, projectId: current.id }), went = wentSet().size;
    find("[data-pj-count]").textContent = n ? `${n}곳` : "";
    find("[data-pj-report]").disabled = !n;
    nextVisit(n, logs, went);
    foldLine(n, went, logs);
    const stats = find("[data-pj-stats]"); stats.replaceChildren();
    [["후보", n + "곳"], ["다녀온 단지", went + "곳"], ["방문 기록", logs.length + "건"]].forEach(([k, v]) => {
      const box = el("div", "pj-stat"); box.append(el("dd", "", v), el("dt", "", k)); stats.append(box);
    });
    // 실제 기록이 있는 것만 ✓. 비교·코스는 했다는 기록이 남지 않으므로 완료로 세지 않고 '언제든'(free)으로 둠. 순서는 강요하지 않음(방문을 먼저 해도 3번이 바로 진행 중)
    const steps = [
      { t: "후보 담기", s: n >= 2 ? "done" : "now", d: n ? `${n}곳 담았어요` : "2곳 이상 담아 보세요" },
      { t: "비교하고 순서 정하기", s: n < 2 ? "todo" : "free", d: n < 2 ? "후보가 2곳 되면 열려요" : "원할 때 · 단지 비교 · 임장 코스" },
      { t: "다녀와서 기록하기", s: !went ? "todo" : went >= 2 ? "done" : "now", d: went ? `다녀온 단지 ${went}곳` : "방문 기록 0건" }];
    find("[data-pj-steps]").replaceChildren(...steps.map((x, i) => {
      const li = el("li", "pj-step " + x.s); if (x.s === "now") li.setAttribute("aria-current", "step");
      li.append(el("span", "pj-step-n", x.s === "done" ? "✓" : String(i + 1)), el("b", "", x.t), el("span", "muted", x.d)); return li;
    }));
    find("[data-pj-steps]").setAttribute("aria-describedby", "pj-steps-note");
    const box = find("[data-pj-next]"); box.replaceChildren(); box.hidden = current.archived;
    if (current.archived) return;
    const btns = [], go = (label, fn, primary) => { const b = el("button", "btn sm" + (primary ? " primary" : ""), label); b.type = "button"; b.addEventListener("click", fn); btns.push(b); };
    const usable = current.slugs.filter(s => D.bySlug[s]), names = Object.fromEntries(usable.map(s => [s, D.bySlug[s].n]));
    const gp = DJProjectPicks.grouped(current.id, usable);
    const st = DJProjectFlow.nextStep({ n, went, saved: savedPlaces().length, order: usable, done: wentSet(), names, planned: current.planned, today: DJ.today(), picks: { like: gp.like.length, more: gp.more.length, fold: gp.fold.length } });
    const act = { import: importSaved, find: openDiscover, order: () => pickAndOpen("compare"), field: () => workspace.open("field", st.slug),
      cmpLike: () => pickAndOpen("compare", "like"), cmpMore: () => pickAndOpen("compare", "more"), findMore: openDiscover, report: () => { report(); },
      organize: () => { const d = find("[data-pj-summary]"); if (!d.hidden) { const f = d.closest("details"); if (f) f.open = true; d.scrollIntoView({ behavior: DJ.calm ? "auto" : "smooth", block: "start" }); } else pickAndOpen("compare"); } };
    go(st.label, act[st.id], true);
    if (st.id === "order") go("임장 코스 만들기", () => pickAndOpen("course"));
    if (st.id === "import") go("아파트 찾으러 가기", openDiscover);
    if (st.id === "field" || st.id === "organize") go("후보 비교하기", () => pickAndOpen("compare"));
    const msg = st.msg;
    box.append(el("p", "pj-next-t", "지금 할 일"), el("p", "pj-next-m", msg), ...btns);
  }
  // V6-2 한 줄 현황과 접힌 줄의 요약(모두 실제 기록에서 센 사실만, 판단 없음)
  function foldLine(n, went, logs) {
    const dec = find("[data-pj-decided]");
    if (dec) {   // V7-6 정한 집이 있을 때만 맨 위 한 줄(꽃가루 없음). '바꾸기'로 풀 수 있음
      const d = DJProjectPicks.decided(current.id), c = d && D.bySlug[d];
      dec.hidden = !c || current.archived; dec.replaceChildren();
      if (c) {
        const at = new Date(DJProjectPicks.decidedAt(current.id));
        const ch = el("button", "pj-decided-b", "바꾸기"); ch.type = "button"; ch.setAttribute("aria-label", "정한 집 바꾸기(풀기)");
        ch.addEventListener("click", () => { if (DJProjectPicks.decide(current.id, "")) render(); });
        dec.append(el("span", "pj-decided-t", `정한 집: ${c.n} · ${at.getMonth() + 1}.${at.getDate()}`), ch);
      }
    }
    const line = find("[data-pj-line]"); line.hidden = current.archived || !n;
    line.textContent = DJProjectFlow.statusLine(n, went, current.planned, niceDate);
    const put = (k, t) => { const e = find(`[data-pj-fold-s="${k}"]`); if (e) e.textContent = t; };
    const pk = DJProjectPicks.summary(DJProjectPicks.grouped(current.id, current.slugs.filter(s => D.bySlug[s])));
    put("cands", n ? `${n}곳 · 다녀온 ${went}곳${pk ? " · " + pk : ""}` : "아직 담은 후보가 없어요");
    put("plan", current.planned ? `${niceDate(current.planned)} 예정` : "예정일 없음");
    put("rec", went ? `${went}곳 · 방문 기록 ${logs.length}건` : "아직 다녀온 곳이 없어요");
  }
  // 아래 고정 '현장 체크 시작': 아직 안 다녀온 첫 후보의 기존 현장 체크 화면을 연다(새 저장 없음). 다 다녀왔으면 첫 후보
  function startBar() {
    const bar = find("[data-pj-start-bar]"), usable = current.slugs.filter(s => D.bySlug[s]);
    find("[data-pj-order-note]").hidden = current.slugs.length < 2 || current.archived;
    bar.hidden = current.archived || !usable.length;
    if (bar.hidden) return;
    const doneSet = wentSet(), next = usable.find(s => !doneSet.has(s)) || usable[0];
    bar.dataset.slug = next;
    find("[data-pj-start-t]").textContent = `${usable.indexOf(next) + 1}번 ${D.bySlug[next].n} 현장 체크 시작`;
  }
  // 위쪽 '지금 할 일' 카드가 화면에 보이는 동안은 고정 버튼을 숨겨 그 카드를 가리지 않음(스크롤해서 지나가면 나타남)
  const nextCard = find("[data-pj-next]");
  if (nextCard && "IntersectionObserver" in window) new IntersectionObserver(es => editor.classList.toggle("pj-next-seen", es[es.length - 1].isIntersecting), { threshold: 0.2 }).observe(nextCard);
  find("[data-pj-start]").addEventListener("click", () => { const s = find("[data-pj-start-bar]").dataset.slug; if (s) workspace.open("field", s); });
  function actions() {
    if (!current || !D) return;
    const slugs = current.slugs.filter(s => picked.has(s) && D.bySlug[s]);
    for (const s of [...picked]) if (!current.slugs.includes(s) || !D.bySlug[s]) picked.delete(s);
    const state = DJProjectFlow.selection(slugs, D.bySlug), loc = slugs.every(s => Number.isFinite(D.bySlug[s].la) && Number.isFinite(D.bySlug[s].ln)), n = slugs.length;
    find("[data-pj-selection]").textContent = `후보 ${current.slugs.length}곳 중 ${n}곳 선택${!loc ? " · 위치 정보가 없는 후보는 코스에 넣을 수 없어요" : ""}`;
    find("[data-pj-compare]").disabled = !state.compare;
    find("[data-pj-course]").disabled = !state.course;
    find("[data-pj-dock]").hidden = n < 2; editor.classList.toggle("pj-docked", n >= 2);
    find("[data-pj-dock-count]").textContent = `${n}곳 선택`;
    find("[data-pj-quick-compare]").disabled = !state.compare;
    find("[data-pj-quick-course]").disabled = !state.course;
    workspace.refresh();
  }
  find("[data-pj-compare]").addEventListener("click", () => workspace.open("compare"));
  find("[data-pj-course]").addEventListener("click", () => workspace.open("course"));
  find("[data-pj-quick-compare]").addEventListener("click", () => workspace.open("compare"));
  find("[data-pj-quick-course]").addEventListener("click", () => workspace.open("course"));
  root.querySelectorAll("[data-pj-history]").forEach(b => b.addEventListener("click", () => workspace.open("history")));
  find("[data-pj-finder]").addEventListener("click", () => workspace.open("finder"));
  function renderSearch() {
    if (!D || !current) return;
    const input = find("#pj-search"), district = find("[data-pj-district]"), budget = find("[data-pj-budget]");
    const result = DJProjectFlow.search(D.complexes, { query: input.value, district: district.value, maxPrice: budget.value });
    find("[data-pj-results-count]").textContent = !budget.validity.valid ? "환산가 상한을 0.1억 이상 숫자로 입력해 주세요."
      : `${result.length}곳 검색 · ${Math.min(searchLimit, result.length)}곳 표시 · 담은 후보는 아래 목록에 유지됩니다.`;
    const box = find("[data-pj-results]"); box.replaceChildren();
    if (!result.length) box.append(el("p", "muted", "맞는 단지가 없어요. 이름·지역·가격 상한 중 하나를 넓혀보세요."));
    result.slice(0, searchLimit).forEach(c => {
      const row = el("article", "pj-result"), title = el("button", "pj-result-name", c.n); title.type = "button";
      title.addEventListener("click", () => workspace.open("detail", c.s));
      const info = el("div"); info.append(title, el("p", "muted small", `${DJ.place(c)} · 84㎡ 기준 ${c.pt || "가격 정보 없음"}`));
      const addButton = el("button", "btn sm", current.slugs.includes(c.s) ? "후보에 담김" : "후보로 담기"); addButton.type = "button";
      addButton.disabled = current.archived || current.slugs.includes(c.s); addButton.setAttribute("aria-label", c.n + " " + addButton.textContent);
      addButton.addEventListener("click", () => add(c)); row.append(info, addButton); box.append(row);
    });
    find("[data-pj-more]").hidden = result.length <= searchLimit;
  }
  [find("#pj-search"), find("[data-pj-district]"), find("[data-pj-budget]")].forEach(input => input.addEventListener("input", () => { searchLimit = 12; renderSearch(); }));
  find("[data-pj-more]").addEventListener("click", () => { searchLimit += 12; renderSearch(); });
  find("[data-pj-all]").addEventListener("click", () => {
    if (!current) return;
    current.slugs.filter(s => D.bySlug[s]).forEach(s => picked.add(s));
    find("[data-pj-candidates]").querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = true; }); actions();
  });
  find("[data-pj-none]").addEventListener("click", () => { picked.clear(); find("[data-pj-candidates]").querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; }); actions(); });
  // 목록·'새 프로젝트' 상자는 저장된 기록만으로 정해지니 단지 자료를 기다리지 않고 먼저 맞춰 둠(자료가 도착한 뒤 상자가 접히며 아래가 밀리던 흔들림 방지)
  current = P.list(REGION).find(p => !p.archived) || P.list(REGION)[0] || null;
  find("[data-pj-new]").open = !P.list(REGION).length;
  render();
  DJ.data().then(d => {
    D = d; current = P.list(REGION).find(p => !p.archived) || P.list(REGION)[0] || null;
    const district = find("[data-pj-district]");
    [...new Set(D.complexes.map(c => c.gu))].sort().forEach(gu => { const o = el("option", "", gu); o.value = gu; district.append(o); });
    render();
  }).catch(() => { status.textContent = "단지 자료를 불러오지 못했어요. 새로고침해 주세요. 프로젝트 기록은 그대로 보관됩니다."; });
  addEventListener("storage", e => {
    if (!e.key?.startsWith(DJ.records.key("project:")) && !e.key?.startsWith(DJ.records.key("visitlog:")) && !e.key?.startsWith(DJ.records.key("pick:"))) return;
    updatedElsewhere();
  });
})();
