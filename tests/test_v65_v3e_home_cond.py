"""V3-5 홈 본문(폰): 내 조건 N곳 묶음(읽기만, 찾기와 같은 DJ.cond 계산) + 위에 떠 있는 탭·하단 버튼에만 글래스."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
IDX = (R / "templates/index.html").read_text(encoding="utf8")
JS = (R / "static/home-cond.js").read_text(encoding="utf8")
SITE = (R / "djdex/site.py").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-5 홈 본문"):]

def test_reads_saved_condition_only_with_shared_calculation_and_never_writes():
    assert "DJ.cond(all, null)" in JS and "cond.pass(c)" in JS and "cond.tags()" in JS
    for bad in ("DJ.save", "localStorage", "sessionStorage", "Math.random", "fetch("):
        assert bad not in JS, bad
    assert "finder.html?budget=" in JS and "t[1] <= b * 10000" in JS      # 찾기와 같은 'N억 이하' 규칙, 찾기 주소 규칙 그대로

def test_budget_pills_skip_duplicate_counts_and_recent_rows_come_from_filtered_list():
    assert "seen.has(n)" in JS and "list.filter(c => c.ld && c.lp)" in JS and "slice(0, 3)" in JS
    assert "내 조건 최근 거래" in JS and "최근 거래 단지" in JS

def test_markup_wired_and_old_entries_hidden_not_deleted():
    for k in ("data-hc-cond", "home-cond.js", "findcond.js", "workplaces.js", 'id="finder-cfg"', "hm-quick", "hm-hero", "hm-insight"):
        assert k in IDX, k
    assert "finder_cfg=" in SITE
    assert 'body[data-page="index"] .hm-quick, body[data-page="index"] .hm-hero, body[data-page="index"] .hm-insight { display: none; }' in B

def test_glass_only_on_floating_things_with_fallbacks_and_taps_44():
    assert "backdrop-filter: blur(22px)" in B
    assert "@media (prefers-reduced-transparency: reduce) { .tabbar { background: var(--surface); backdrop-filter: none; -webkit-backdrop-filter: none; } }" in B
    assert "@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) { .tabbar { background: var(--surface); } }" in B
    for flat in (".hcc-list", ".hcc-pill", ".hc-cond:not([hidden])"):
        seg = B[B.index(flat):]; seg = seg[:seg.index("}")]
        assert "backdrop-filter" not in seg, flat           # 평평한 면에는 유리 효과 없음
    assert "min-height: 52px" in B and "min-height: 56px" in B and "min-height: 44px" in B
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B)
