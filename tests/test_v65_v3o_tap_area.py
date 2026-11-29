"""V3-15 작은 누르는 칸 넓히기(폰): MY 개인정보 링크의 보이지 않는 누르는 영역만 44px. 보이는 모양은 그대로."""
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-15 작은 누르는 칸"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
RULES = B[B.index("@media"):].split("{", 1)[1]      # 미디어 조건 줄 뒤 규칙만 검사

def test_invisible_44_hit_area_for_privacy_link_phone_only():
    assert "@media (max-width: 720px) {" in B
    assert ".acct-fine a { position: relative; }" in B      # 기준 위치가 없으면 누르는 영역이 엉뚱한 곳에 생김
    assert ".acct-fine a::after { content: \"\"; position: absolute; left: -6px; right: -6px; top: 50%; height: 44px;" in B

def test_visible_look_untouched():
    for bad in ("width:", "padding", "font-size", "background", "color:", "border", "margin"):
        assert bad not in RULES, bad

def test_existing_areas_for_footer_source_and_card_turn_still_there():
    assert "footer a::after, .pb-asof a::after { content: \"\"; position: absolute;" in CSS
    assert ".mcard-turn::after { content: \"\"; position: absolute; inset: -7px;" in CSS and ".mcard-turn::before { content: \"\"; position: absolute; inset: -8px;" in CSS
