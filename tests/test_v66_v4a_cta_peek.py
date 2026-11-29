"""V4-1 상세 본문 '임장 코스에 넣기'가 하단 메뉴 뒤에 걸쳐 고정 버튼과 둘로 보이는 구간: 본문 쪽만 투명(자리 유지)."""
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent
APP = (R / "static/app.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V4-1 상세"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_peek_observer_uses_same_margin_and_threshold_as_the_bar_so_one_button_is_always_visible():
    assert 'inline.classList.toggle("peek", e.intersectionRatio < 0.95)' in APP      # 고정 버튼 off(>=0.95)와 정확히 반대
    seg = APP[APP.index('inline.classList.toggle("peek"'):]
    assert "rootMargin: `0px 0px -${tabH}px 0px`, threshold: [0, 0.95, 1] }).observe(inline);" in seg.split("\n")[0]      # 같은 기준
    assert 'bar.classList.toggle("off", e.intersectionRatio >= 0.95)' in APP and "threshold: [0, 0.95, 1]" in APP      # 기존 고정 버튼 가림 규칙은 그대로

def test_peek_only_fades_and_never_removes_or_moves_the_button_phone_only():
    assert "@media (max-width: 720px) {" in B and ".apt-cta-inline.peek { opacity: 0; pointer-events: none; }" in B
    for bad in ("display:", "height", "margin", "position", "visibility", "transition", "animation"):
        assert bad not in B[B.index("@media"):], bad
