"""V21-3 스태거드 스크롤: 처음 한 번만, 앞쪽 8장, 0.1초 간격, 글자·링크는 처음부터 문서에 있음."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
APP, HOME, FD, CSS = rd("static/app.js"), rd("static/home.js"), rd("static/finder.js"), rd("static/style.css")
FN = APP[APP.index("const STAGGER_MAX"):APP.index('  // "+12.3%"')]


def test_limits_and_timing():
    assert "const STAGGER_MAX = 8, STAGGER_STEP = 100, stagDone = new WeakSet();" in FN
    assert "if (shown.length + waiting.length >= STAGGER_MAX) break;" in FN
    assert 'duration: 300, delay: k * STAGGER_STEP, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "backwards"' in FN
    assert '[{ opacity: 0, transform: "translateY(12px)" }, { opacity: 1, transform: "none" }]' in FN


def test_runs_once_per_card_and_respects_reduced_motion():
    assert "if (DJ.calm || !(\"IntersectionObserver\" in window) || !Element.prototype.animate) return;" in FN
    assert "if (stagDone.has(e) || !e.getClientRects().length) continue;" in FN and "stagDone.add(e);" in FN
    assert "now.forEach(t => io.unobserve(t)); play(now);" in FN
    assert 'e.classList.remove("stg-wait"); io.unobserve(e);' in FN and "}, 8000);" in FN        # 안전장치: 투명하게 남지 않음


def test_only_first_render_calls_it_not_sort_filter_or_more():
    assert "else if (!staggered) { staggered = true; DJ.stagger(gridBox.children); }" in FD and "let staggered = false;" in FD
    assert HOME.count("DJ.stagger(") == 1 and "vio.disconnect(); DJ.stagger(vl.querySelectorAll(\"li\"))" in HOME
    assert "DJ.stagger(" not in rd("static/table.js")      # 정렬·거르기를 맡은 표 코드는 스태거를 부르지 않음


def test_css_only_hides_waiting_cards_and_text_stays_in_dom():
    blk = CSS[CSS.index("/* V21 스태거드"):CSS.index("/* V24 코스 완주")]   # 자기 블록까지만
    assert ".stg-wait { opacity: 0; }" in blk and "display" not in re.sub(r"/\*.*?\*/", "", blk, flags=re.S)
