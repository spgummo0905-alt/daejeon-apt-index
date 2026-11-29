"""V4-0 다크 모드 복구(폰): V3가 고정한 밝은 바탕·면·칩·입력칸을 어두운 설정일 때만 어두운 변수로 되돌림. 밝은 설정은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V4-0 다크 모드 복구"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
RULES = B[B.index("@media"):]

def test_dark_only_phone_only_block_covers_every_page_that_v3_painted_light():
    assert "@media (prefers-color-scheme: dark) and (max-width: 720px) {" in RULES
    for page in ("index", "cards", "apt", "finder", "rank", "compare", "my", "projects", "map", "themes", "stations"):
        assert f'[data-page="{page}"]' in RULES, page

def test_every_light_value_v3_fixed_has_a_dark_counterpart():
    # V3 블록에서 밝은 고정값을 쓴 선택자 묶음마다 어두운 쪽 규칙이 있어야 함
    for need in ("var(--bg)", "var(--surface)", "var(--chip)", "rgba(255,255,255,.08)", "rgba(255,255,255,.12)"):
        assert need in RULES, need
    for sel in (".hc-cond:not([hidden])", ".hcc-list", ".ob-banner:not([hidden])", ".hcc-chip, .hcc-pill", ".hcc-row + .hcc-row::before",
                ".album-empty", ".empty-next", ".panel", ".mc", ".pb-board", ".acct", "input[type=\"search\"]", ".seg-btn:not(.active)",
                ".apt-tile-loc", ".rg-btn", ".pd3", ".theme-pill", ".st-items > li"):
        assert sel in RULES, sel

def test_no_light_hex_inside_dark_block_and_light_theme_untouched():
    assert not re.search(r"#(?:fff|ffffff|F1EFE8|EEF4F0)\b", RULES, re.I)      # 어두운 블록에 밝은 고정색을 다시 쓰지 않음
    assert "@media (prefers-color-scheme: dark) and (max-width: 720px) {" == RULES.splitlines()[0]
    assert RULES.count("@media") == 1 and "animation" not in RULES and "transition" not in RULES
    BODY = RULES.split("{", 1)[1]      # 미디어 조건 줄(max-width) 뒤의 규칙만 검사
    assert not re.search(r"font-size|min-height|padding|margin|width:|height:", BODY)      # 크기·간격은 건드리지 않음(색만)
