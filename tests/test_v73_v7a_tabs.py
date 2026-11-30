"""V7-1 탭 이동 손맛: 미리받기 정리(홈·찾기·비교·임장·MY, 손가락 올리기 전에) + 누른 순간 탭 색 먼저 켜기.
저장·로그인·점수·주소는 건드리지 않음. 현재 위치 표시(aria-current)는 안 바꿈."""
import json, pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
BASE = (R / "templates/base.html").read_text(encoding="utf8")
UX = (R / "static/ux-motion.js").read_text(encoding="utf8")
RULES = BASE.split('<script type="speculationrules">')[1].split("</script>")[0]

def test_prefetch_covers_exactly_the_five_bottom_tabs_without_html_suffix():
    data = json.loads(RULES.replace("{{ root or './' }}", "./").replace("{{ root }}", ""))
    urls = data["prefetch"][0]["urls"]
    assert urls == ["./", "finder", "compare", "projects", "my"]            # 하단 탭 5곳과 같은 목록(예전엔 비교가 빠지고 순위가 있었음)
    assert not any(u.endswith(".html") for u in urls)                      # 검색 로봇이 .html 주소까지 모으지 않게(기존 약속)
    assert data["prefetch"][0]["eagerness"] == "immediate"                 # moderate는 손가락을 올린 뒤에야 시작해 폰 터치에선 거의 안 먹었음
    assert "prerender" not in RULES                                        # 문서만 받음(저장·집계 코드가 미리 돌지 않게)

def test_prefetch_list_matches_the_tabbar_links_in_base():
    tabs = re.findall(r'<nav class="tabbar".*?</nav>', BASE, re.S)[0]
    hrefs = [h.replace("{{ root }}", "").replace(".html", "") for h in re.findall(r'href="([^"]+)" data-tab=', tabs)]
    want = {"index": "./"}
    got = [("./" if h in ("index", "") else h) for h in hrefs]
    assert got == ["./", "finder", "compare", "projects", "my"]

SEG = UX[UX.index("V7-1 하단 탭을 누른 순간"):UX.index("// 취소할 수 있는 알림:")]
CODE = "\n".join(l.split("//")[0] for l in SEG[SEG.index("const tabbar"):].split("\n"))        # 설명 주석은 빼고 코드만 검사

def test_tab_lights_on_press_but_never_touches_current_page_marker():
    assert 'tabbar.addEventListener("click"' in SEG and 'a.classList.add("on")' in SEG
    assert "aria-current" not in CODE                                       # 화면 읽어주기용 '현재 위치'는 그대로
    assert "preventDefault()" not in CODE and "location" not in CODE         # 이동은 브라우저 기본 동작 그대로(주소·뒤로가기 불변)

def test_ignores_new_tab_clicks_and_already_active_tab():
    for k in ("e.button !== 0", "e.metaKey", "e.ctrlKey", "e.shiftKey", "e.altKey", 'a.target === "_blank"', 'a.classList.contains("on")', "e.defaultPrevented"):
        assert k in SEG, k

def test_restores_on_back_navigation_and_after_ten_seconds():
    assert 'addEventListener("pageshow", e => { if (e.persisted) restore(); })' in SEG
    assert "setTimeout(restore, 10000)" in SEG and "clearTimeout(undo)" in SEG

def test_no_new_motion_or_animation_added():
    assert not re.search(r"transition|animation|\d+ms", SEG)
