"""V18 지도 요약 시트: 누른 핀 쪽 기준점에서 살짝 커지며 올라오고, 닫을 때 같은 기준점으로 줄어듦(움직임만)."""
import pathlib

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
JS, CSS = rd("static/map.js"), rd("static/style.css")
BLK = CSS[CSS.index("/* V18 지도 요약"):]
FN = JS[JS.index("function growFrom(slug)"):JS.index("function select(s, opts)")]


def test_origin_is_set_before_the_sheet_opens_and_only_on_first_open():
    sel = JS[JS.index("function select(s, opts)"):JS.index("function closeSheet()")]
    assert sel.index("if (first) growFrom(s);") < sel.index('sheet.classList.add("open");')


def test_origin_comes_from_the_pressed_pin_and_falls_back_to_center():
    assert "let ox = 50;\n" in FN and "return;" not in FN.split("sheet.style.setProperty")[0] and "pinOf.get(slug)" in FN
    assert "r.left + r.width / 2 - sr.left) / sr.width * 100" in FN and "Math.max(0, Math.min(100," in FN
    assert "!km && view === \"map\"" in FN                      # 카카오 지도·목록에서 고른 경우는 가운데 기준


def test_no_grow_while_the_card_guide_is_running():
    assert "[data-cg][data-state=\"run\"]" in FN and 'guide ? "1" : ".94"' in FN


def test_css_uses_transform_only_300ms_site_curve_and_same_origin_for_close():
    assert ".mp-sheet { transform-origin: var(--sh-ox, 50%) 100%; transform: translateY(105%) scale(var(--sh-sc, .94));" in BLK
    assert BLK.count("transform 300ms cubic-bezier(.22, 1, .36, 1)") == 2
    assert ".mp-sheet.open { transform: none;" in BLK
    assert "visibility 0s linear 300ms" in BLK                     # 닫는 동안 보이다가 끝나면 숨김
    for bad in ("top:", "height:", "width:", "margin"):
        assert bad not in BLK.split("@media")[0].replace("max-height", "")
    assert "@media (prefers-reduced-motion: reduce) { .mp-sheet, .mp-sheet.open { transition: none; } }" in BLK


def test_sheet_position_size_and_content_rules_are_untouched():
    assert ".mp-sheet.expanded { max-height: 94%; }" in CSS and CSS.count("/* V18 지도 요약") == 1
    assert CSS.rstrip().endswith("}")
