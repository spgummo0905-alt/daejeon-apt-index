"""V9-5 단지 상세(apt) 첫 화면 핵심 스타일: 문서 1만 장 넘게가 파일 하나(static/critical-apt.css)를 같이 쓴다.
문서마다 넣으면 한 장이 압축 기준 23KB 늘어 사이트가 너무 커지므로 파일 하나로 만들고, 전체 스타일은 뒤늦게 받아 덧씌운다(최종 모양은 그대로)."""
import json, pathlib, re
from djdex import critical_css as cc

R = pathlib.Path(__file__).resolve().parent.parent
SITE = (R / "djdex/site.py").read_text(encoding="utf8")
SRC = (R / "static/style.css").read_text(encoding="utf8")
PIN = R / "djdex/critical_apt.json"
COL = (R / "scripts/critical_collect.mjs").read_text(encoding="utf8")
MIN = lambda s: s


def test_pinned_apt_keys_exist_in_the_current_stylesheet_so_stale_ones_are_noticed():
    keys = cc.load_keys(PIN)
    live = {cc.key_of(n, c) for n, c in cc.walk(cc.parse(SRC))}
    assert len(keys) > 500 and keys <= live, sorted(keys - live)[:5]


def test_shared_file_has_fonts_and_only_pinned_rules_and_is_small():
    text = cc.shared_critical(SRC, PIN, MIN)
    assert text and "@font-face" in text and "</style" not in text.lower()
    assert 20000 < len(text) < 160000            # 전체 스타일(약 580KB)의 일부만
    assert len(text) < len(SRC) * 0.3


def test_shared_file_is_none_when_the_list_is_missing_so_build_never_breaks(tmp_path):
    assert cc.shared_critical(SRC, tmp_path / "없음.json", MIN) is None
    tiny = tmp_path / "작음.json"; tiny.write_text(json.dumps({"keys": []}), encoding="utf8")
    assert cc.shared_critical(SRC, tiny, MIN) is None            # 너무 작으면 적용 안 함


def test_link_swap_keeps_full_sheet_as_delayed_and_noscript_and_changes_nothing_else():
    html = '<head><link rel="stylesheet" href="../static/style.css?v=abc123"><title>x</title></head>'
    out = cc.link_shared(html, "critical-apt.css", "ff00ff00")
    assert '<link rel="stylesheet" href="../static/critical-apt.css?v=ff00ff00">' in out          # 막히는 작은 파일
    assert '<link rel="stylesheet" href="../static/style.css?v=abc123" media="print" onload="this.media=\'all\'">' in out
    assert '<noscript><link rel="stylesheet" href="../static/style.css?v=abc123"></noscript>' in out
    assert out.endswith("<title>x</title></head>") and out.startswith("<head>")
    assert cc.link_shared("<head></head>", "critical-apt.css", "v") == "<head></head>"             # 링크가 없으면 그대로


def test_site_builds_one_shared_file_only_for_apt_pages_and_before_writing_them():
    assert SITE.count("critical_css.shared_critical(") == 1 and SITE.count("critical_css.link_shared(") == 1
    assert 'ROOT / "djdex" / "critical_apt.json"' in SITE
    a = SITE.index("_apt_crit = critical_css.shared_critical(")
    b = SITE.index("for c in rows:", a)
    w = SITE.index("write_text(html, encoding=\"utf-8\")", SITE.index("critical_css.link_shared("))
    assert a < b < SITE.index("critical_css.link_shared(") < w                      # 파일은 문서보다 먼저, 링크 바꾸기는 쓰기 직전
    assert "(out_dir / \"static\" / \"critical-apt.css\").write_text(_apt_crit" in SITE
    assert "hashlib.sha1(_apt_crit.encode" in SITE                                     # 내용이 바뀌면 주소(?v=)도 바뀜


def test_other_pages_do_not_get_it_silently():
    # 홈 + CRITICAL_PAGES(앱 화면)는 기존 방식 그대로(2곳), 단지 상세는 별도 함수로만
    assert SITE.count("critical_css.inline_critical(") == 2


def test_collector_can_take_many_addresses_for_pages_that_exist_in_thousands():
    assert "process.env.PAGE_LIST" in COL and "JSON.parse(process.env.PAGE_LIST)" in COL
    assert "c.path?`${SITE}/${c.path}`" in COL
    assert "process.env.PAGE||''" in COL                                              # 옛 방식(PAGE)도 그대로
