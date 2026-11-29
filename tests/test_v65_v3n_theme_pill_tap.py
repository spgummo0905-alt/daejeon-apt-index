"""V3-14 테마 칩 누르는 칸 44px 복구(폰)."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-14 테마 칩"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_theme_pill_tap_height_44_phone_only():
    assert "@media (max-width: 720px) {" in B and 'body[data-page="themes"] .theme-pill { min-height: 44px; }' in B

def test_only_height_changes():
    assert B[B.index("@media"):].count("{") == 2 and "background" not in B[B.index("@media"):] and not re.search(r"font-size", B[B.index("@media"):])
