"""V6-1 말 맞추기: 저장 형식은 그대로 두고 (1) 다녀옴 세는 기준 통일 (2) 현장 완료 큰 버튼=다음 할 일 (3) 후보 0곳일 때 담아 둔 곳 가져오기."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
PJ = (R / "static/projects.js").read_text(encoding="utf8")
FD = (R / "static/field.js").read_text(encoding="utf8")
FL = (R / "static/project-flow.js").read_text(encoding="utf8")
APT = (R / "templates/apt.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
STORE = (R / "static/project-store.js").read_text(encoding="utf8")

def test_one_visited_rule_used_everywhere_in_projects():
    assert "function wentSet()" in PJ and "DJProjectFlow.visited(" in PJ and "s => DJ.visit(s).d" in PJ
    assert PJ.count("wentSet()") >= 5                                   # 다음 방문·숫자·단계·고정 버튼·코스 고르기
    assert "new Set(logs.map(v => v.slug))" not in PJ                    # 예전 방식(기록만 셈)이 남지 않음
    assert "DJVisitLog.list({ region: REGION, slug: s, projectId: current.id }).length > 0" not in PJ
    assert "const stampD = DJ.visit(s).d" in PJ and "stampD ? `다녀옴 · ${stampD}`" in PJ     # 카드도 도장을 인정

def test_done_card_big_button_is_next_step_and_cards_page_is_secondary():
    assert "다음: ${order.indexOf(nx) + 1}번 ${d.bySlug[nx].n} 현장 체크" in FD
    assert 'doneGo.textContent = "다녀온 것 정리하기"' in FD
    assert 'const doneCards = el("a", "btn ghost fm-done-cards", "내 카드첩에서 보기")' in FD and "done.append(doneIc, doneT, doneS, doneL, doneGo);" in FD and "done.append(doneCards);" in FD
    assert "showDone = () =>" in FD and "done.hidden = false; nextStep();" in FD     # 뒤에 V6-5 표시 줄 보임 처리가 이어짐(test_v72가 순서를 지킴)
    assert "window.DJWorkspaceEmbed?.projectId" in FD                    # 프로젝트 안에서 열면 그 후보 순서를 따름

def test_field_page_loads_project_flow_before_field_js():
    assert APT.index("static/project-flow.js") < APT.index("static/field.js")
    assert "fm-done-cards" in CSS and ".fm-done-cards[hidden] { display: none; }" in CSS

def test_import_saved_places_is_one_save_after_confirmation_and_keeps_originals():
    i = PJ.index("function importSaved()"); seg = PJ[i:PJ.index("function metadataDirty()")]
    assert "P.MAX - current.slugs.length" in seg and "mutate({ slugs: [...current.slugs, ...list] })" in seg
    assert seg.index("mutate(") < seg.index("DJ.toast(")                  # 저장이 된 뒤에만 알림
    assert "DJ.save(" not in seg and "favs" not in seg.replace("savedPlaces", "")   # 관심·코스 기록은 건드리지 않음
    assert "course.list" not in seg and "!st.auto" in PJ                  # 자동 코스(관심을 따라가는 것)는 이중으로 안 셈
    assert "imp.dataset.pjImport" in PJ and "import: importSaved" in PJ      # 빈 화면 버튼과 위쪽 큰 버튼(V6-2 nextStep)이 같은 가져오기 함수

def test_no_storage_shape_change():
    assert 'const KNOWN = new Set(["version", "id", "name", "goal", "region", "slugs", "archived", "created", "updated", "planned"]);' in STORE        # 프로젝트 저장 칸 목록이 한 글자도 안 바뀜
    assert "version: 1, id, ...fields(name, goal), region, slugs: [], archived: false, created: now, updated: now, planned" in STORE
    assert "picks" not in STORE and "pick:" not in STORE

def test_pure_helpers_exposed():
    assert "window.DJProjectFlow = { search, selection, url, kinds, visited, saved, nextUnvisited, nextStep, statusLine };" in FL
