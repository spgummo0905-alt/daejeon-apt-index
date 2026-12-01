"""V7-7 하단 고정 버튼과 떠 있는 둥근 메뉴: 버튼이 메뉴 윗선 위(6px)에 놓이도록 한 곳의 계산식으로 모음."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-7 하단 고정 버튼"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
JS = (R / "static/ux-motion.js").read_text(encoding="utf8")

def test_one_formula_uses_measured_tabbar_height_plus_floating_gap_and_safe_area():
    assert "--dock-bottom: calc(var(--tabbar-height, 68px) + 10px + 6px + env(safe-area-inset-bottom))" in B
    assert "@media (max-width: 719px)" in B

def test_every_bottom_docked_bar_uses_it():
    for sel in (".apt-cta:not([hidden])", ".pj-start:not([hidden])", "body.cmp-ready .next-step", ".sv-nav", ".sv-quick-dock"):
        assert sel in B, sel
    assert B.count("bottom: var(--dock-bottom)") == 2

def test_floating_menu_gap_matches_the_menu_rule_and_height_is_still_published():
    glass = CSS[CSS.index("/* 글래스: 아래 탭"):]
    assert "bottom: calc(10px + env(safe-area-inset-bottom))" in glass.split("}")[0] + "}" or "bottom: calc(10px + env(safe-area-inset-bottom))" in glass[:600]
    assert '"--tabbar-height"' in JS

def test_no_size_or_motion_added():
    assert not re.search(r"font-size|transition|animation|\d+ms", B)
