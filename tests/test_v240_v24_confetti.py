"""V24 코스 완주 색종이: 코스(2곳 이상) 마지막 단지의 '다녀왔어요'가 저장된 순간에만, 한 번, 작게."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
FL, CSS = (R / "static/field.js").read_text(encoding="utf8"), (R / "static/style.css").read_text(encoding="utf8")
FN = FL[FL.index("function courseConfetti()"):FL.index("  // 5. 메모와")]
BLK = CSS[CSS.index("/* V24 코스 완주"):]


def test_called_only_after_a_confirmed_save_on_turning_visit_on():
    i = FL.index("been.addEventListener(\"click\", () => {")
    c = FL[i:i + 900]
    assert c.index("if (!persist())") < c.index("if (!was) courseConfetti();")     # 저장 실패 return 뒤에만 도달
    assert "if (!was) courseConfetti();" in c and c.count("courseConfetti()") == 1


def test_conditions_course_two_plus_all_visited_once_per_tab_and_calm_off():
    assert "if (DJ.calm || !Element.prototype.animate) return;" in FN
    assert "if (stops.length < 2 || !stops.every(c => (DJ.visit(c.s) || {}).d)) return;" in FN
    assert 'if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, "1");' in FN


def test_twelve_thin_pieces_transform_opacity_600ms_site_curve():
    assert "for (let i = 0; i < 12; i++)" in FN and 'duration: 600, delay: i * 12, easing: "cubic-bezier(0.22, 1, 0.36, 1)"' in FN
    props = set(re.findall(r"[{,] (transform|opacity|top|left|width|height|margin|offset):", FN)) - {"offset"}
    assert props == {"transform", "opacity"}, props
    assert "box.remove()" in FN and "setTimeout(() => box.remove(), 2500);" in FN                                    # 끝나면 치우고 안전장치도


def test_hidden_from_assistive_tech_no_clicks_no_layout_and_brand_colors_only():
    assert 'box.setAttribute("aria-hidden", "true")' in FN
    assert ".cf-box { position: absolute;" in BLK and "pointer-events: none;" in BLK
    assert ".cf-0 { background: #13795b; } .cf-1 { background: #6fd1ae; } .cf-2 { background: #d9a93f; }" in BLK
    assert "@media (prefers-reduced-motion: reduce) { .cf-box { display: none; } }" in BLK
    assert CSS.count("/* V24 코스 완주") == 1 and CSS.rstrip().endswith("}")
