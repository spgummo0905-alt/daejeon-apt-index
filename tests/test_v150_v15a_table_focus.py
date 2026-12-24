"""V15-A 폭 320px 의 좁은 폰에서 거래 내역 표 칸이 옆으로 밀어야 보이는데 키보드로 초점을 줄 수 없어
접근성 검사(scrollable-region-focusable)에 걸리던 것. 칸에 초점·이름·역할을 주고 초점 표시를 굵게."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
APT = (R / "templates/apt.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
BLK = CSS[CSS.index("/* V15-A"):CSS.index("/* V17 힉의 법칙")]   # 이 시험은 자기 블록까지만 읽음(뒤에 덧붙는 블록과 분리)
TR = APT[APT.index('<section class="panel" id="trades">'):]


def test_trades_table_wrap_is_focusable_named_region():
    assert '<div class="table-wrap" tabindex="0" role="region" aria-label="최근 거래 표(옆으로 밀어서 보기)">\n  <table class="trades" data-trades data-page="15">' in TR
    assert TR.count('class="table-wrap"') == 1


def test_same_pattern_as_the_other_scrollable_table_in_the_site():
    js = (R / "static/pricechart.js").read_text(encoding="utf8")
    assert 'wrap.tabIndex = 0; wrap.setAttribute("role", "region");' in js
    assert "옆으로 밀어서 보기" in js and "옆으로 밀어서 보기" in TR


def test_table_markup_and_values_unchanged():
    for k in ('<table class="trades" data-trades data-page="15">', "<th>계약일</th>", 'data-price-h>거래가</th>', "<th>비고</th>"):
        assert k in TR, k


def test_focus_ring_is_thick_blue_inside_and_only_for_keyboard_focus():
    assert "#trades .table-wrap:focus-visible { outline: 3px solid #2f6fe4; outline-offset: -3px; }" in BLK
    assert ":focus {" not in BLK and "!important" not in BLK and "font-size" not in BLK
    assert "#2f6fe4" in CSS[:CSS.index("/* V15-A")]          # 사이트의 다른 초점 표시와 같은 파랑


def test_block_is_last_and_no_other_page_table_changed():
    assert CSS.count("/* V15-A") == 1 and not re.search(r"/\* V\d", BLK[10:])
    for page in ("index.html", "my.html", "compare.html"):
        assert 'class="table-wrap" tabindex' not in (R / "templates" / page).read_text(encoding="utf8"), page
