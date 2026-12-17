"""V8-7 홈 검색칸 안내 글자 대비: 브라우저 기본 회색(#757575)은 입력칸 배경 위에서 밝게 3.65:1·어둡게 2.98:1 로 기준(4.5)에 못 미침.
이미 쓰는 보조 글자색 --muted 로 바꾸고, 그 색이 두 화면 모두 4.5 를 넘는지 계산으로 지킴."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")

def lum(c):
    f = lambda v: (v / 255 / 12.92) if v / 255 <= 0.03928 else (((v / 255) + 0.055) / 1.055) ** 2.4
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2])

def ratio(a, b):
    la, lb = lum(a), lum(b)
    return (max(la, lb) + .05) / (min(la, lb) + .05)

def blend(fg, a, bg):
    return tuple(fg[i] * a + bg[i] * (1 - a) for i in range(3))

def hexc(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))

def muted_values():
    return re.findall(r"--muted\s*:\s*(#[0-9a-fA-F]{6})\s*;", CSS)

def test_placeholder_uses_the_muted_text_color_and_is_not_faded():
    m = re.search(r"\.hero-search input::placeholder\s*\{([^}]*)\}", CSS)
    assert m, "홈 검색칸 안내 글자 규칙이 없음"
    assert re.search(r"color:\s*var\(--muted\)", m.group(1))
    assert re.search(r"opacity:\s*1\b", m.group(1))          # 브라우저가 기본으로 흐리게(opacity) 만드는 것도 막음

def test_muted_text_on_the_search_box_background_reaches_4_5_in_both_schemes():
    vals = muted_values()
    assert "#5b6472" in vals and "#aeada3" in vals            # 밝은/어두운 화면의 보조 글자색(바뀌면 아래 계산도 다시 확인해야 함)
    light_bg = blend((120, 116, 100), .12, (247, 244, 236))   # 홈 검색칸 배경(밝게): 크림 위 반투명 회갈색(스타일의 body[data-page=index] 규칙)
    dark_bg = blend((255, 255, 255), .08, (11, 31, 26))       # 어둡게: 어두운 초록 위 반투명 흰색
    assert ratio(hexc("#5b6472"), light_bg) >= 4.5
    assert ratio(hexc("#aeada3"), dark_bg) >= 4.5

def test_the_old_default_grey_would_have_failed_so_this_test_means_something():
    light_bg = blend((120, 116, 100), .12, (247, 244, 236))
    dark_bg = blend((255, 255, 255), .08, (11, 31, 26))
    assert ratio((117, 117, 117), light_bg) < 4.5 and ratio((117, 117, 117), dark_bg) < 4.5

def test_search_box_background_rules_that_the_calculation_assumes_still_exist():
    assert "body[data-page=\"index\"] .hero-main .hero-search input { background: rgba(120,116,100,.12)" in CSS
    assert "body[data-page=\"index\"] .hero-main .hero-search input { background: rgba(255,255,255,.08)" in CSS
