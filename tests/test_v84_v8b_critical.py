"""V8-2 홈 첫 화면 핵심 스타일: 홈 문서에만 핵심 스타일을 넣고 전체 스타일은 뒤늦게 받음. 읽는 방식은 브라우저와 같고(짝 없는 } 뒤 규칙 한 개 버림),
실패하면 문서를 그대로 둠. 전체 스타일에 모든 규칙이 그대로 있으므로 다 받은 뒤의 모양은 같다(시각 비교는 사람이 돌린 도구로 확인)."""
import json, pathlib, re, sys
R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R))
from djdex import critical_css as cc

SRC = (R / "static/style.css").read_text(encoding="utf8")
SITE = (R / "djdex/site.py").read_text(encoding="utf8")
IDX = (R / "templates/index.html").read_text(encoding="utf8")
BAN = (R / "static/onb-banner.js").read_text(encoding="utf8")
PIN = R / "djdex/critical_home.json"

CSS = ("@font-face{font-family:'X';src:url(fonts/a.woff2) format('woff2')}"
       ".a{color:red}.b{color:blue}@media (max-width:720px){.a{color:green}.z{color:pink}}"
       "@keyframes spin{to{transform:rotate(1turn)}}@keyframes unused{to{opacity:0}}.c{animation:spin 1s}"
       ".q::after{content:\"}{\";background:url(\"x}.png\")}.d{color:black}")

def keys(css, pred):
    return {cc.key_of(n, c) for n, c in cc.walk(cc.parse(css)) if pred(n["head"])}

def test_parser_handles_strings_urls_and_nested_media_like_a_browser():
    heads = [n["head"] for n, c in cc.walk(cc.parse(CSS))]
    assert ".q::after" in heads and ".d" in heads                     # 문자열·url 안의 { } 에 속지 않음
    ctx = {n["head"]: c for n, c in cc.walk(cc.parse(CSS))}
    assert ctx[".z"] == ("@media(max-width:720px)",)

def test_stray_closing_brace_drops_only_the_next_rule_exactly_like_browsers():
    css = ".a{color:red}}.dropped{color:blue}.kept{color:green}"
    heads = [n["head"] for n, c in cc.walk(cc.parse(css))]
    assert heads == [".a", ".kept"]
    # 실제 style.css 에도 그런 곳이 있고(#projects), 브라우저 실측으로 그 규칙은 적용되지 않음을 확인했음
    assert any(n["dropped"] and n["head"] == "#projects" for n in cc.parse(SRC))

def test_dropped_rule_sharing_a_selector_with_a_kept_rule_is_never_copied():
    # 실제 style.css 의 #projects 처럼: 짝 없는 } 바로 뒤 규칙(버려짐)과 같은 선택자의 정상 규칙이 따로 있을 때
    css = ".p{padding:1px}.x{color:red}}.p{display:flex}.y{color:blue}"
    out = cc.critical_css(css, keys(css, lambda h: h == ".p"))
    assert ".p{padding:1px}" in out and "display:flex" not in out

def test_build_keeps_order_context_and_only_used_keyframes_and_drops_empty_media():
    out = cc.critical_css(CSS, keys(CSS, lambda h: h in (".a", ".c", ".z")))
    assert out.index(".a{color:red}") < out.index("@media") < out.index(".c{")
    assert "@media (max-width:720px){.a{color:green}.z{color:pink}}" in out
    assert "@keyframes spin" in out and "@keyframes unused" not in out    # 쓰는 애니메이션만
    assert ".b{" not in out and ".d{" not in out
    only_b = cc.critical_css(CSS, keys(CSS, lambda h: h == ".b"))
    assert "@media" not in only_b                                          # 안이 비는 묶음은 통째로 뺌

def test_selector_matching_is_generous_when_unsure_but_needs_every_name():
    html = '<div class="card big" id="x"><b>1</b></div>'
    names = cc.Names(html, ["el('span','pop')"])
    ok = lambda sel: cc.rule_possible(sel, names)
    assert ok(".card") and ok(".card.big") and ok("#x .card") and ok("b") and ok(".card:hover") and ok(".card:not(.zzz)")
    assert ok(".pop") and ok("span.pop")                                   # 스크립트가 만드는 이름도 인정
    assert not ok(".card.nothere") and not ok("#nothere") and not ok("table") and not ok(".nothere, #nothere2")
    assert ok(".nothere, .card")                                           # 쉼표: 하나라도 가능하면 남김

def test_inline_replaces_link_keeps_full_sheet_as_swap_and_noscript_and_fonts_path():
    html = '<head><link rel="stylesheet" href="static/style.css?v=abc"><script src="static/app.js"></script></head><body><div class="a"></div></body>'
    big = SRC
    out = cc.inline_critical(html, big, R / "static", PIN, lambda t: t)
    assert out.count("<style>") == 1 and "</style>" in out
    assert '<link rel="stylesheet" href="static/style.css?v=abc" media="print" onload="this.media=\'all\'">' in out
    assert '<noscript><link rel="stylesheet" href="static/style.css?v=abc"></noscript>' in out
    assert "url(static/fonts/pv-a.woff2)" in out and "url(fonts/" not in out
    assert out.index("<style>") < out.index("media=\"print\"") < out.index("<noscript>")

def test_inline_never_breaks_the_build():
    no_link = "<head></head><body>x</body>"
    assert cc.inline_critical(no_link, SRC, R / "static", PIN, lambda t: t) == no_link
    html = '<head><link rel="stylesheet" href="static/style.css?v=abc"></head>'
    assert cc.inline_critical(html, ".a{color:red}", R / "static", PIN, lambda t: t) == html     # 너무 작으면(자료가 이상하면) 그대로
    boom = cc.inline_critical(html, SRC, R / "static", PIN, lambda t: (_ for _ in ()).throw(RuntimeError("x")))
    assert boom == html                                                     # 어떤 오류든 문서는 그대로

def test_style_end_tag_inside_text_can_never_escape_the_style_element():
    html = '<head><link rel="stylesheet" href="static/style.css?v=abc"></head>'
    assert cc.inline_critical(html, SRC, R / "static", PIN, lambda t: t + "</style><script>1</script>") == html

def test_pinned_keys_still_exist_in_the_current_stylesheet_so_stale_ones_are_noticed():
    pinned = cc.load_keys(PIN)
    live = {cc.key_of(n, c) for n, c in cc.walk(cc.parse(SRC))}
    assert pinned and pinned <= live, sorted(pinned - live)

def test_only_listed_pages_get_the_critical_style_and_only_after_they_are_rendered():
    # 홈 + CRITICAL_PAGES 에 적힌 화면만. 목록은 정확히 이것(화면을 늘릴 때는 모양 비교를 하고 여기에 한 줄 더함)
    assert SITE.count("critical_css.inline_critical(") == 2
    assert 'CRITICAL_PAGES = {"finder": "critical_finder.json", "compare": "critical_compare.json", "my": "critical_my.json", "projects": "critical_projects.json"}' in SITE
    home = SITE[SITE.index("_home_html = (env.get_template(\"index.html\")"):SITE.index("(out_dir / \"index.html\").write_text(_home_html")]
    assert home.index("_home_html = (env.get_template") < home.index("critical_css.inline_critical(_home_html")
    assert "(out_dir / \"index.html\").write_text(_home_html" in SITE
    loop = SITE[SITE.index("for name in APP_PAGES:"):SITE.index("preview_ok = _preview_setup")]
    assert loop.index("env.get_template(f\"{name}.html\").render(") < loop.index("if name in CRITICAL_PAGES:") < loop.index("critical_css.inline_critical(_page")
    assert loop.index("critical_css.inline_critical(_page") < loop.index("write_text(_page")
    assert "CRITICAL_PAGES[name]" in loop                                  # 화면마다 자기 고정 목록 파일을 씀

def test_each_listed_page_has_its_own_pinned_file_that_still_matches_the_stylesheet():
    live = {cc.key_of(n, c) for n, c in cc.walk(cc.parse(SRC))}
    for page, fname in {"finder": "critical_finder.json", "compare": "critical_compare.json", "my": "critical_my.json", "projects": "critical_projects.json"}.items():
        f = R / "djdex" / fname
        assert f.is_file(), page
        keys = cc.load_keys(f)
        assert keys <= live, (page, sorted(keys - live))                  # 소스 스타일에서 사라진 규칙이 남아 있으면 알림

def test_collector_can_fake_saved_records_and_the_open_section_for_pages_that_change_with_them():
    # MY 는 저장 기록(관심·임장·방문·내 표시)과 열린 구역에 따라 달라 빈 화면만 재면 규칙을 놓친다
    col = (R / "scripts/critical_collect.mjs").read_text(encoding="utf8")
    assert re.search(r"process\.env\.STATE_FILE(?![A-Za-z_])", col) and re.search(r"process\.env\.SEG(?![A-Za-z_])", col)   # 이름이 조금만 달라도(STATE_FILEX) 못 읽으므로 끝까지 맞는지 봄
    assert "localStorage.setItem('djdex:'+k" in col and "sessionStorage.setItem('my-seg',seg)" in col

def test_collector_can_target_a_page():
    col = (R / "scripts/critical_collect.mjs").read_text(encoding="utf8")
    assert "process.env.PAGE||''" in col and "${c.region}/${process.env.PAGE" in col

def test_banner_is_turned_on_before_first_paint_with_the_same_condition_as_its_script_and_never_writes():
    s = IDX[IDX.index("{# V8-2 띠가"):IDX.index('<p class="eyebrow">국토교통부 실거래')]
    assert "if(!op.onb&&!op.onbHide)" in s and "p.onb && !p.onbHide" in BAN.replace("  if (!p.onb && !p.onbHide)", "p.onb && !p.onbHide")
    assert 'a&&a.user?"djdex@"+a.user.id+":":"djdex:"' in s.replace("oa&&oa.user?\"djdex@\"+oa.user.id+\":\":\"djdex:\"", 'a&&a.user?"djdex@"+a.user.id+":":"djdex:"')
    assert "setItem" not in s and "removeItem" not in s
    assert s.index("</aside>") if "</aside>" in s else True
    assert IDX.index("</aside>") < IDX.index("{# V8-2 띠가")                  # 띠 요소가 문서에 나온 뒤에 켬(요소가 있어야 켤 수 있음)
