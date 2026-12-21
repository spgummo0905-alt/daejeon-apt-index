"""V10-C: 첫 진입 문 열기 인트로(덮는 막). 본문은 처음부터 문서에 있고, 기록 있는 사람이 이 창에서 처음 들어올 때만 보인다."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
IDX = (R / "templates/index.html").read_text(encoding="utf8")
DOOR = (R / "templates/_door_intro.html").read_text(encoding="utf8")
INTRO = (R / "templates/intro.html").read_text(encoding="utf8")


def _gate_lines():
    return [l for l in IDX.splitlines() if "__djDoor" in l]


def test_index_includes_door_after_gate_script():
    assert IDX.count('{% include "_door_intro.html" %}') == 1
    assert IDX.index("__djDoor=1") < IDX.index('{% include "_door_intro.html" %}')


def test_gate_only_for_people_with_records_first_time_in_this_window():
    lines = _gate_lines()
    assert len(lines) == 1
    g = lines[0]
    # 바깥에서 들어옴 + 이전 화면 없음 + 내 기록 있음 + 이 창에서 아직 안 봄
    assert "ext&&" in g and "!r&&" in g and "own()" in g and "!own()" not in g
    assert 'sessionStorage.getItem("dj-door")' in g and "window.__djDoor=1" in g
    # 기록 없는 첫 방문자는 기존 소개 화면으로 (그 줄은 그대로)
    assert 'location.replace("intro.html")' in IDX and "!own()" in IDX


def test_gate_comes_after_region_redirect_and_intro_redirect():
    i_go = IDX.index("if(go)location.replace(go)")
    i_intro = IDX.index('location.replace("intro.html")')
    i_door = IDX.index("window.__djDoor=1")
    assert i_go < i_intro < i_door
    assert "else if(ext&&!r&&own()" in IDX


def test_door_exits_for_no_flag_reduced_motion_and_bots():
    assert "if(!window.__djDoor)return;" in DOOR
    assert 'matchMedia("(prefers-reduced-motion: reduce)").matches' in DOOR
    assert "bot|crawl|spider|slurp|yeti|daum|lighthouse" in DOOR
    # 막을 만들기 전에 끝낸다(순서)
    assert DOOR.index("prefers-reduced-motion") < DOOR.index('createElement("div")')
    assert DOOR.index("if(!window.__djDoor)return;") < DOOR.index("prefers-reduced-motion")


def test_door_records_seen_so_it_shows_once_per_window():
    assert 'sessionStorage.setItem("dj-door","1")' in DOOR
    # 건너뛰는 경우(움직임 줄이기·로봇) 뒤, 막 스타일을 만들기 전에 기록한다
    i_set = DOOR.index('sessionStorage.setItem("dj-door","1")')
    assert DOOR.index("prefers-reduced-motion") < i_set < DOOR.index('createElement("style")')


def test_door_is_overlay_only_and_not_focusable():
    assert 'setAttribute("aria-hidden","true")' in DOOR
    assert DOOR.count('setAttribute("aria-hidden","true")') == 2          # 막, 날아가는 로고
    assert "tabindex" not in DOOR and "<button" not in DOOR and "<a " not in DOOR and "<input" not in DOOR
    assert "location." not in DOOR and "localStorage" not in DOOR and "fetch(" not in DOOR


def test_skip_on_tap_key_scroll_and_absorbs_tap():
    for ev in ("pointerdown", "keydown", "wheel", "touchmove"):
        assert '"' + ev + '"' in DOOR
    assert "capture:true" in DOOR and "once:true" in DOOR
    assert "pointer-events:none" not in DOOR.split("#dji{")[1].split("}")[0]     # 막은 탭을 흡수(아래 버튼이 눌리지 않게)


def test_motion_times_are_only_120_220_300():
    css = DOOR.split("var CSS=`")[1].split("`;")[0]
    durs = set(re.findall(r"animation:[a-z-]+ (\d+)ms", css)) | set(re.findall(r",[a-z-]+ (\d+)ms", css))
    assert durs <= {"1", "120", "220", "300"}, durs
    assert {"120", "220", "300"} <= durs
    for bad in ("450ms", "700ms", "1050ms", "560ms", "400ms;"):
        assert bad not in css.replace("T+380", ""), bad
    assert css.count("cubic-bezier") == 0            # 곡선은 변수 E 하나만
    assert DOOR.count("cubic-bezier(") == 1 and 'E="cubic-bezier(.22,1,.36,1)"' in DOOR


def test_palette_matches_logo_and_has_no_lime_or_old_prototype_hooks():
    assert "#182848" in DOOR and "#d9a93f" in DOOR and "#F7F4EC" in DOOR
    assert "c6f432" not in DOOR.lower()
    assert "__DJI_PAUSE" not in DOOR and "OV=" not in DOOR


def test_main_is_not_hidden_only_dimmed_during_door():
    # 본문은 숨기지 않는다(검색엔진·첫 글자). 막 아래에서 살짝 흐렸다 또렷해질 뿐
    css = DOOR.split("var CSS=`")[1].split("`;")[0]
    assert "html.dji main{animation:dji-settle" in css
    rules = re.findall(r"([^{}]+)\{([^{}]*)\}", css)
    for sel, body in rules:
        if re.search(r"\bmain\b|\.hero-copy|header\.site", sel) and "@keyframes" not in sel:
            assert "display:none" not in body.replace("!important", "") or "dji-skip" in sel, sel
            assert "visibility" not in body and "opacity:0" not in body.replace(" ", "") or "dji-skip" in sel, sel
    assert "@keyframes dji-settle{from{transform:scale(.97);opacity:.55}to{transform:none;opacity:1}}" in css


def test_flash_guard_and_auto_gone_fallback():
    css = DOOR.split("var CSS=`")[1].split("`;")[0]
    assert 'html.dji::before{content:"";position:fixed;inset:0;background:var(--djbg)' in css
    assert "animation:dji-gone 120ms steps(1,end) ${U}ms both" in css      # 스크립트가 실패해도 걷힘
    assert "setTimeout(function(){h.classList.remove(\"dji\");o.remove();L.remove()},U+400)" in DOOR


def test_existing_first_visit_intro_page_is_untouched():
    assert "dj-door" not in INTRO and "_door_intro" not in INTRO
    assert 'sessionStorage.setItem("dj-intro"' in INTRO or "dj-intro" in INTRO


def test_no_new_static_file_or_stylesheet_change_needed():
    # CSS 는 막 안에서 만들어 쓰므로 style.css·서비스워커 목록은 그대로
    css = (R / "static/style.css").read_text(encoding="utf8")
    assert "dji-" not in css
    assert "_door_intro" not in (R / "static/sw.js").read_text(encoding="utf8")
