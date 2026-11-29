"""V4-3 글씨가 색에 묻히는 곳 정리(폰): 다크 형광펜 옅게, 상세 면적 글자 투명도 제거, 작은 링크 두 곳 4.5:1 이상."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V4-3 글씨가"):]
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

def test_three_blocks_each_scoped_to_phone_and_right_color_scheme():
    assert RULES.count("@media") == 3
    assert "@media (max-width: 720px) {\n  body[data-page=\"apt\"] .mc-under .ar small { opacity: 1; }" in RULES
    assert "@media (prefers-color-scheme: dark) and (max-width: 720px) {\n  .hcc-num .n { background: linear-gradient(transparent 62%, rgba(111, 209, 174, .22) 62%); }" in RULES
    assert "@media (prefers-color-scheme: light) and (max-width: 720px) {" in RULES

def test_small_links_reach_4_5_on_their_real_backgrounds():
    assert ".pb-check b { color: #0f6a4f; }" in RULES and cr("#0f6a4f", "#efe9db") >= 4.5      # 크림 칩 위
    assert ".lm-dot.stn span { color: #1f64bd; }" in RULES and cr("#1f64bd", "#ffffff") >= 4.5

def test_dark_highlight_is_much_fainter_than_the_light_one_so_mint_text_stays_readable():
    a = float(re.search(r"rgba\(111, 209, 174, (\.\d+)\) 62%", RULES).group(1))
    assert a <= .3 and ".55" in CSS and a < .55      # 밝은 설정의 .55 형광펜은 그대로(V3-12), 어두운 설정만 옅게

def test_only_color_and_opacity_no_size_motion():
    body = RULES.replace("(max-width: 720px)", "")
    assert not re.search(r"font-size|min-height|padding|margin|width:|height:|animation|transition|backdrop", body)
