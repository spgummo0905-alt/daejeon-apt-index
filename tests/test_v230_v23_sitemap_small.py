"""V23 사이트맵에서 소규모·원룸형 단지만 뺌. 페이지 생성·링크·noindex 설정은 건드리지 않음."""
import pathlib

R = pathlib.Path(__file__).resolve().parent.parent
SITE = (R / "djdex/site.py").read_text(encoding="utf8")


def test_sitemap_skips_only_small_complexes():
    assert "[f\"apt/{r['slug']}.html\" for r in rows if not r[\"small\"]]," in SITE
    i = SITE.index("write_sitemap(out_dir, cfg.site.get")
    assert SITE[i:i + 700].count('for r in rows') == 1


def test_pages_and_noindex_rules_untouched():
    assert 'NOINDEX_PAGES = ("my", "projects", "compare", "finder", "cards", "course", "me", "admin", "share", "intro")' in SITE
    assert 'write_complexes(out_dir, [r for r in rows if r["small"]], factors, name="small.json")' in SITE
