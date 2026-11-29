"""V5-1 J안 색(폰): 주 행동 버튼만 라임 면+진한 글자(대비 12.7), 큰 숫자 형광펜은 밝은 설정에서만 라임, 살구 경고는 호박색. 글자·링크 초록과 다크 형광펜(V4-3)은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V5-1 J안"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
RULES = B[B.index("@media"):]

def lum(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    c = [x / 12.92 if x <= .03928 else ((x + .055) / 1.055) ** 2.4 for x in c]
    return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]

def cr(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + .05) / (lb + .05)

def test_lime_buttons_cover_all_primary_actions_incl_cards_empty_and_stay_readable():
    for sel in (".hcc-go", ".apt-cta .btn:not(.done)", ".ob-bn-go", ".btn.primary", 'body[data-page="cards"] .album-empty .btn.primary'):
        assert sel in RULES, sel
    assert ".hcc-go, .apt-cta .btn:not(.done), .ob-bn-go, .btn.primary { background: #c6f432; color: #14231e; box-shadow:" in RULES      # 한 묶음 규칙의 면·글자 짝
    assert ".hcc-go *, .apt-cta .btn:not(.done) *, .ob-bn-go *, .btn.primary * { color: #14231e; }" in RULES      # 안쪽 글자도 진한 색
    assert 'body[data-page="cards"] .album-empty .btn.primary { background: #c6f432; color: #14231e; border-color: transparent; }' in RULES
    assert cr("#c6f432", "#14231e") >= 12 and cr("#c6f432", "#ffffff") < 2      # 흰 글자는 안 읽힘을 못박음

def test_lime_only_on_surfaces_never_as_text_color_on_light_ground():
    assert not re.search(r"(?<!background: )(?<!-)color: #c6f432", RULES)      # 라임을 글자색으로 쓰지 않음(밝은 바탕 위 1.2:1)

def test_highlight_and_warning_only_in_light_scheme_and_dark_highlight_untouched():
    light = RULES[RULES.index("@media (prefers-color-scheme: light)"):]
    assert ".hcc-num .n { background: linear-gradient(transparent 52%, #c6f432 52%); }" in light
    assert ".empty-net { background: #fff4d6; }" in light and ".empty-net b { color: #6b4e00; }" in light and cr("#6b4e00", "#fff4d6") >= 4.5
    assert RULES.count("@media (prefers-color-scheme: dark)") == 0

def test_phone_only_colors_only_no_size_motion():
    body = RULES.replace("(max-width: 720px)", "")
    assert RULES.count("@media") == 2 and not re.search(r"font-size|min-height|padding|margin|width:|height:|animation|transition|backdrop", body)
