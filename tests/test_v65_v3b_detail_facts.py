"""V3-2 상세 첫 화면(폰) 1회차: 사실 4칸(이미 있는 값만) + 가격 위계(실거래 크게, 추정 작게). 마크업·점수·저장은 그대로, 보이는 모양만."""
import pathlib
R = pathlib.Path(__file__).resolve().parent.parent
APT = (R / "templates/apt.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-2 상세 첫 화면"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_facts_use_only_existing_values_and_hide_when_missing():
    seg = APT[APT.index("V3-2 사실 4칸"):APT.index('<div class="mc-under">')]
    for k in ("f_sub", "c.hub_min_raw", "c.ki.hh", "c.build_year"):
        assert k in seg
    assert seg.count("{% if ") >= 5 and "round(" not in seg and "* " not in seg.replace("{# ", "")   # 새 계산 없음, 값 없으면 칸 숨김

def test_facts_hidden_on_desktop_and_shown_only_on_phone_detail():
    assert ".mc-facts { display: none; }" in B and "@media (max-width: 720px) {" in B
    assert 'body[data-page="apt"] .mc-facts { display: grid;' in B

def test_price_hierarchy_real_big_estimate_small_and_taps_untouched():
    assert 'body[data-page="apt"] .mc-under .mc-price b { font-size: 34px;' in B
    assert 'body[data-page="apt"] .mc-est b { font-size: 18px;' in B
    assert "[data-deals-toggle]" not in B and "pointer-events" not in B and "animation" not in B   # 실거래 펼침 버튼 동작은 그대로

def test_duplicate_badges_hidden_not_deleted_and_text_min_14():
    import re
    assert 'body[data-page="apt"] .mc-badges { display: none; }' in B and 'class="mc-badges"' in APT
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B)
