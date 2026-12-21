"""V6-2 임장 화면 접기: 큰 버튼 하나(단계별 글자)·한 줄 현황·접힌 줄 3개. 기능은 하나도 지우지 않고(숨기거나 접기만), 저장 형식·키는 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
HTML = (R / "templates/projects.html").read_text(encoding="utf8")
PJ = (R / "static/projects.js").read_text(encoding="utf8")
FL = (R / "static/project-flow.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
STORE = (R / "static/project-store.js").read_text(encoding="utf8")
B = CSS[CSS.index("/* V6-2 임장 화면 접기"):CSS.index("/* V11-A") if "/* V11-A" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖

def test_three_folds_wrap_existing_parts_and_nothing_is_removed():
    assert HTML.count("data-pj-fold open") == 3
    for hook in ("data-pj-plan-form", "data-pj-plan-clear", "data-pj-summary", "data-pj-history", "data-pj-candidates", "data-pj-actions", "data-pj-compare", "data-pj-course", "data-pj-all", "data-pj-none",
                 "data-pj-report", "data-pj-toggle", "data-pj-settings", "data-pj-add", "data-pj-nv", "data-pj-stats", "data-pj-steps", "data-pj-next", "data-pj-start-bar", "data-pj-workspace"):
        assert hook in HTML, hook
    assert HTML.index("data-pj-fold-s=\"cands\"") < HTML.index("data-pj-candidates")
    assert HTML.index("data-pj-fold-s=\"plan\"") < HTML.index("data-pj-plan-form") and HTML.index("data-pj-fold-s=\"rec\"") < HTML.index("data-pj-summary")

def test_folds_start_closed_on_phone_before_first_paint_and_open_on_desktop():
    assert 'if(matchMedia("(max-width: 720px)").matches)document.querySelectorAll("[data-pj-fold]").forEach(function(d){d.removeAttribute("open")})' in HTML
    assert HTML.index("data-pj-fold open") < HTML.index('querySelectorAll("[data-pj-fold]")')

def test_big_button_comes_from_one_pure_function_and_covers_every_state():
    assert "DJProjectFlow.nextStep({ n, went, saved: savedPlaces().length, order: usable, done: wentSet()" in PJ
    for k in ("import:", "find:", "order:", "field:", "organize:"):
        assert k in PJ[PJ.index("const act = {"):PJ.index("go(st.label, act[st.id], true);")]
    assert 'go(st.label, act[st.id], true);' in PJ
    assert FL.count("id: \"") >= 6
    old = ("먼저 눈여겨본 아파트를 담아 보세요", "후보가 모였어요")
    assert all(w in FL for w in old)                      # 예전 안내 문구는 그대로 옮겨 씀(없어지지 않음)

def test_status_line_and_fold_summaries_use_only_counted_facts():
    seg = PJ[PJ.index("function foldLine("):PJ.index("// 아래 고정")]
    assert "DJProjectFlow.statusLine(n, went, current.planned, niceDate)" in seg
    assert "예정일 없음" in seg and "아직 다녀온 곳이 없어요" in seg and "방문 기록 ${logs.length}건" in seg
    assert not re.search(r"추천|좋은|나쁜|유리|최고", seg)
    assert "foldLine(n, went, logs);" in PJ

def test_phone_hides_duplicates_only_and_desktop_keeps_everything_visible():
    desk, phone = B[:B.index("@media (max-width: 720px)")], B[B.index("@media (max-width: 720px)"):]
    allowed = (".pj-line { order: 2; display: none; }", ".pj-fold > summary::-webkit-details-marker { display: none; }")   # 한 줄 현황은 폰에서만 보임 / 기본 삼각형 대신 우리 화살표
    left = [l for l in desk.split("\n") if "display: none" in l and l.strip() not in allowed]
    assert left == []                                       # 데스크톱은 기능을 숨기는 규칙이 없음
    assert ".pj-nv, .pj-stats, .pj-steps, .pj-steps-note, .pj-cands-head h3 { display: none; }" in phone
    assert "body:has(#projects:not(.pj-none)) .pj-hero { display: none; }" in phone          # 프로젝트가 있을 때만 큰 제목을 줄임
    assert "#projects:not(.pj-none) .pj-sidebar h2 { display: none; }" in phone

def test_big_button_style_is_lime_56px_and_secondary_is_44px_and_motion_respects_reduced():
    assert "min-height: 56px; background: #c6f432" in B and "color: #14231e" in B
    assert "min-height: 44px; background: transparent" in B
    assert "  .pj-editor > .pj-head { display: contents; }" in B and "  .pj-head .panel-head { order: 1; flex: none; margin: 0 4px 6px; }" in B     # 이름 영역이 큰 버튼보다 위, 도구 줄은 아래
    assert "  .pj-head .pj-tools { order: 10; margin: 14px 0 8px; }" in B and "  .pj-editor > .pj-next { order: 3; margin: 0 0 12px; }" in B
    assert "@media (prefers-reduced-motion: reduce) { .pj-fold > summary::after { transition: none; } }" in B
    assert set(re.findall(r"\d+ms", B)) == {"120ms"}                # 이 블록의 움직임 시간은 120ms 하나뿐

def test_storage_shape_untouched():
    assert 'const KNOWN = new Set(["version", "id", "name", "goal", "region", "slugs", "archived", "created", "updated", "planned"]);' in STORE
    assert "localStorage" not in HTML.replace("localStorage.getItem(\"djdex-auth\")", "").replace("localStorage.key", "").replace("localStorage.length", "").replace("localStorage.getItem(k)", "")
