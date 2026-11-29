"""V3-12 통통 튀는 세 가지(폰): 큰 숫자 민트 형광펜, 눌림 탄성, 선택 탭 민트 채움. 새 색은 민트뿐, 줄이는 모션 설정이면 끔."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-12 통통 튀는"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_three_effects_phone_only_with_mint_only():
    assert "@media (max-width: 720px) {" in B
    assert "rgba(111, 209, 174, .55) 62%" in B and "rgba(111, 209, 174, .42)" in B and "cubic-bezier(.34, 1.56, .64, 1)" in B
    assert not re.search(r"#(?!6fd1ae)[0-9a-fA-F]{6}\b", B)      # 새 색 없음(민트 rgba만)
    for bad in ("#DDF3E8", "#FFF0BF", "rotate("):                 # 연두·노랑 타일·기울인 표식은 쓰지 않음
        assert bad not in B

def test_reduced_motion_turns_everything_off_and_taps_untouched():
    seg = B[B.index("@media (prefers-reduced-motion: reduce)"):]
    assert "animation: none" in seg and "transition: none" in seg
    assert "pointer-events" not in B and "min-height" not in B and "height:" not in B      # 누르는 칸 크기는 건드리지 않음

def test_motion_times_stay_in_the_three_step_system_and_press_scales_and_no_small_text():
    assert re.findall(r"(\d+)ms", B) == ["300", "120", "300"] and "260ms" not in B and "160ms" not in B and "360ms" not in B
    assert re.findall(r"scale\(([^)]*)\)", B) == [".95", ".975", ".86", "1"]
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "backdrop-filter" not in B
