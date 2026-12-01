"""V7-8 지도 라벨(지하철역) 글자: 라벨 바탕은 흰색이므로 어느 설정에서나 대비 4.5 이상이어야 함(어두운 설정에서 점 색 #2a78d6 = 4.42 가 글자에 쓰이던 것 바로잡음)."""
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-8 지도 라벨"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]

def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + .05) / (lb + .05)

def test_label_text_is_dark_enough_on_its_white_chip_in_every_color_scheme():
    assert ".lm-dot span { position: absolute;" in CSS and "background: #fff;" in CSS.split(".lm-dot span {")[1].split("}")[0]
    assert ".lm-dot.stn span { color: #1f64bd; }" in B
    assert "@media" not in B.split("*/", 1)[1]                      # 설정에 상관없이 항상 적용(밝은 설정 전용이 아님)
    assert cr("#1f64bd", "#ffffff") >= 4.5 > cr("#2a78d6", "#ffffff")  # 옛 색은 모자랐고 새 색은 넘음

def test_only_color_changes():
    import re
    body = B.split("*/", 1)[1]
    assert not re.search(r"font-size|padding|margin|width|height|animation|transition|background", body)
