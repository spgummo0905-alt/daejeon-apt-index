"""V3-1: 홈(폰) 머리줄 정리. 큰 제목·설명과 중복 버튼(카드첩 책·돋보기)만 숨기고 지역·로그인·검색창은 그대로."""
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
BASE = (R / "templates/base.html").read_text(encoding="utf8")
IDX = (R / "templates/index.html").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-1 홈 머리줄 정리"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]      # 자기 블록만

def test_phone_home_hides_big_copy_and_duplicate_buttons():
    assert "@media (max-width: 720px) {" in B
    for sel in ('body[data-page="index"] .hm-h1', 'body[data-page="index"] .hm-sub', 'body[data-page="index"] .hd-cards', 'body[data-page="index"] .hs-btn'):
        assert sel in B
    assert B.count("display: none;") == 2

def test_only_home_and_no_other_page_changes():
    assert B.count('body[data-page="index"]') == 4
    assert "header.site" not in B and "animation" not in B

def test_functions_and_markup_untouched():
    assert "data-rg-open" in BASE and "data-hs-open" in BASE and 'class="acct-btn"' in BASE and "data-search-go" in IDX
    assert "hm-h1" in IDX and "hm-sub" in IDX      # 글은 지우지 않고 숨김만(검색엔진용 제목 hm-seo 도 그대로)
    assert 'class="hm-seo"' in IDX
