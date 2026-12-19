"""V9-4 임장 화면: 저장된 프로젝트가 하나도 없으면 'pj-none'(제목 구역을 보이는 표시)을 첫 그림 전에 켬.
핵심 스타일(V9-3)로 첫 그림이 스크립트보다 앞서면서, 제목 구역(90px)이 안 보이는 모양으로 그려졌다가 나타나 아래가 밀렸음(운영 실측 0.099 → 0)."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
T = (R / "templates/projects.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
PJ = (R / "static/projects.js").read_text(encoding="utf8")
START = T.index("<script>try{var a=JSON.parse")
SCRIPT = T[START:T.index("</script>", START)]

def test_none_is_turned_on_only_when_no_saved_project_and_before_first_paint():
    assert 'else{document.getElementById("projects").classList.add("pj-none")}' in SCRIPT
    # if(has){...}else{...} 모양이어야 함: 프로젝트가 있으면 pj-none 을 켜지 않음
    assert re.search(r'if\(has\)\{[^}]*pj-wait"\)\}else\{[^}]*"pj-none"\)\}', SCRIPT)
    assert T.index("<script>try{var a=JSON.parse") > T.index('<div id="projects"')   # 켤 요소가 문서에 나온 뒤

def test_script_only_reads_and_never_saves_and_keeps_the_old_wait_behaviour():
    assert "setItem" not in SCRIPT and "removeItem" not in SCRIPT
    assert 'removeAttribute("open")' in SCRIPT and 'classList.add("pj-wait")' in SCRIPT
    assert "}catch(e){}" in SCRIPT                                             # 못 읽으면 아무것도 안 켬(옛 동작)

def test_same_name_and_meaning_as_projects_js_and_the_css_rule_that_needs_it():
    assert 'root.classList.toggle("pj-none", !projects.length);' in PJ          # 스크립트가 뜬 뒤에도 같은 이름·같은 뜻
    assert "body:has(#projects:not(.pj-none)) .pj-hero { display: none; }" in CSS   # pj-none 이 있으면 제목 구역이 보임

def test_condition_is_never_looser_than_the_store_so_pj_none_is_never_wrong():
    # 저장소가 프로젝트로 인정하는 조건(version 1, 지역, slugs 배열)을 이 스크립트가 모두 보므로, '없음'이면 저장소도 없다고 함
    assert "v.version===1&&v.region===rg&&Array.isArray(v.slugs)" in SCRIPT
    store = (R / "static/project-store.js").read_text(encoding="utf8")
    assert "value.version !== 1" in store and "!Array.isArray(value.slugs)" in store and "typeof value.region !== \"string\"" in store

def test_no_motion_or_size_added():
    assert not re.search(r"transition|animation|\d+ms", SCRIPT)
