"""V3-6 아이폰 결(폰 홈): 회색 바탕 위 테두리 없는 흰 면, 회색 검색칸, 납작한 버튼, 가는 구분선. 기능·마크업·색 규칙은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-6 아이폰 결"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_home_only_phone_grey_ground_and_borderless_white_surfaces():
    assert "@media (max-width: 720px) {" in B and 'body[data-page="index"] { background: #F1EFE8; }' in B
    assert "border: 0; box-shadow: none; background: #fff; border-radius: 22px;" in B
    assert B.count('body[data-page="index"]') >= 5

def test_search_filled_grey_and_buttons_flat_without_gloss():
    assert "background: rgba(120,116,100,.12); border: 0;" in B
    assert ".hcc-go::before, .apt-cta .btn:not(.done)::before { display: none; }" in B and ".hcc-go { box-shadow: none;" in B

def test_hairline_separators_start_at_text_and_taps_kept():
    assert "left: 44px" in B and "height: .5px" in B
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "animation" not in B and "backdrop-filter" not in B
