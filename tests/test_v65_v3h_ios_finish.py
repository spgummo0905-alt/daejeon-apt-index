"""V3-8 아이폰 결 마무리(폰): 카드첩 바탕·면, 테마·역세권 목록 줄을 구분선으로. 카드 그림·등급색·기능은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-8 아이폰 결 마무리"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_cards_page_uses_same_ground_and_flat_surfaces_phone_only():
    assert "@media (max-width: 720px) {" in B and 'body[data-page="cards"] { background: #F1EFE8; }' in B
    assert "border: 0; box-shadow: none; background: #fff; border-radius: 22px;" in B

def test_card_art_and_grade_colors_untouched():
    for k in ("g-S", "g-A", "hc-art", "mcard", "grade"):
        assert k not in B, k

def test_theme_station_rows_become_hairlines_and_no_hidden_function():
    assert "border-bottom: .5px solid rgba(60,60,50,.22)" in B and "last-child" in B
    assert "display: none" not in B and "backdrop-filter" not in B and "animation" not in B
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B)
