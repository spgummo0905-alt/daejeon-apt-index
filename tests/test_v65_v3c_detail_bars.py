"""V3-3 상세 점수 근거(폰): 펼치지 않아도 항목 막대가 보임. 버튼·마크업·스크립트·계산은 그대로, 보이는 모양만."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
APT = (R / "templates/apt.html").read_text(encoding="utf8")
JS = (R / "static/cardgen.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-3 상세 점수 근거"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_bars_always_visible_on_phone_overriding_global_hidden():
    assert "@media (max-width: 719px) {" in B
    assert 'body[data-page="apt"] .mc-more[hidden] { display: block !important;' in B      # 전역 [hidden] { display: none !important } 를 이겨야 보임
    assert 'body[data-page="apt"] .mc-more-btn { display: none; }' in B

def test_markup_script_and_all_stats_untouched():
    assert 'data-mc-more' in APT and 'id="mc-more"' in APT and "for key, label, desc in stats" in APT
    assert "data-mc-more" in JS and "전체 평가 펼치기" in JS      # 넓은 화면에서는 기존 펼침 그대로
    assert "종합 지수에 들어가는 항목" in APT and "참고 지표" in APT

def test_only_duplicates_hidden_and_text_min_14():
    assert "mc-ev { display: none; }" in B and ".ref" in B
    assert 'body[data-page="apt"] .mc-key { display: none; }' in B
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "animation" not in B
    assert "min-height: 44px" in B      # 막대 줄 누르는 칸
