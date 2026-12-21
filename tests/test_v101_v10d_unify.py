"""V10-D: 내부 화면 통일(폰). 제목·구역 제목·카드 모서리와 그림자·주 버튼 높이를 하나로 모음. 크기·모서리·그림자만 바꾸고 데스크톱은 그대로."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
START = CSS.index("/* V10-D 내부 화면 통일")
B = CSS[START:CSS.index("/* V11-A")] if "/* V11-A" in CSS else CSS[START:]   # 뒤에 붙는 새 블록은 이 시험 범위 밖
PHONE = B[B.index("@media (max-width: 720px) {"):B.index("@media (max-width: 720px) and (prefers-color-scheme: dark)")]


def rule(sel_part):
    ls = [l for l in PHONE.split("\n") if sel_part in l]
    assert len(ls) == 1, (sel_part, ls)
    return ls[0]


def test_block_is_last_and_ends_with_brace():
    assert CSS.rstrip().endswith("}")
    assert "/* V10-D" in CSS and CSS.count("/* V10-D") == 1
    assert "/* V" not in B[10:]            # 이 블록 안에 다른 블록 표시 없음


def test_all_rules_phone_only_and_desktop_untouched():
    # 블록 안의 모든 규칙은 폰 미디어쿼리 안에만 있다
    outside = re.sub(r"@media[^{]*\{(?:[^{}]|\{[^{}]*\})*\}", "", B[B.index("\n"):], flags=re.S)
    assert outside.strip() == "", outside[:200]


def test_page_title_26_800():
    r = rule("body[data-page] .page-hero h1")
    assert "font-size: 26px" in r and "font-weight: 800" in r
    assert "body[data-page] .ac-head h1" in r          # 카드첩 제목도


def test_section_title_19_800_including_home_and_cards():
    r = rule("body[data-page] .panel h2")
    assert "font-size: 19px" in r and "font-weight: 800" in r
    for k in (".hc-sec-h h2", "h2.ac-sec", ".ac-sec h2", ".sv-top h2", ".sv-res-title", ".panel-head h2"):
        assert k in r, k


def test_card_radius_24_soft_shadow_no_border():
    r = rule("body[data-page] .panel, ")
    assert "border-radius: var(--u-r)" in r and "box-shadow: var(--u-sh)" in r and "border: 0" in r
    assert "--u-r: 24px" in PHONE
    # 남색 기운 그림자(로고 남색 #182848)를 세 겹 모두
    sh = re.search(r"--u-sh: ([^;]+);", PHONE).group(1)
    layers = [x for x in re.findall(r"[^,]+\([^)]*\)|[^,]+", sh)]
    assert sh.count("rgba(24, 40, 72") == 3, sh
    for k in (".stat-strip", "details.sv-adv", ".pj-sidebar", ".sv-wait", ".points"):
        assert k in r, k


def test_primary_button_56_and_single_radius():
    r = rule("body[data-page] .btn.primary")
    assert "min-height: 56px" in r and "border-radius: var(--u-btn-r)" in r and "--u-btn-r: 16px" in PHONE
    assert ".sv-quick-go" in r


def test_beats_old_specific_rules_with_equal_weight_prefix():
    # 앞 블록이 body:is([data-page=…]) 로 겨루므로 같은 무게(body[data-page] …)를 쓴다. 맨 선택자(.panel …)만 쓰면 밀린다
    for l in PHONE.split("\n"):
        l = l.strip()
        if l.endswith("{ ") or "{" not in l or l.startswith(("@media", ":root")):
            continue
        sels = l.split("{")[0].split(",")
        assert all(s.strip().startswith("body[data-page]") for s in sels), l[:90]


def test_dark_mode_shadow_is_dark_and_phone_only():
    d = B[B.index("@media (max-width: 720px) and (prefers-color-scheme: dark)"):]
    assert "--u-sh:" in d and "rgba(0, 0, 0" in d and "24, 40, 72" not in d


def test_no_text_below_12px_and_no_new_font_sizes_outside_scale():
    sizes = set(re.findall(r"font-size: (\d+)px", B))
    assert sizes <= {"16", "17", "19", "26"}, sizes


def test_no_important_and_no_content_change():
    assert "!important" not in B
    assert "content:" not in B and "display: none" not in B and "visibility" not in B


def test_no_motion_added():
    for k in ("transition", "animation", "@keyframes"):
        assert k not in B
