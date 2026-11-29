"""V3-11 반복 문장 합치기(폰 비교): '0 / 2곳 이상'을 화면에서 숨기고 '2곳 더 담으면…' 한 문장만. 글·스크립트는 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
JS = (R / "static/compare.js").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-11 반복 문장"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_duplicate_progress_line_hidden_phone_only_and_script_untouched():
    assert "@media (max-width: 720px) {" in B and 'body[data-page="compare"] .vs-prog { display: none; }' in B
    assert "`${cs.length} / 2곳 이상`" in JS and "곳 더 담으면 비교할 수 있어요" in JS      # 글·계산은 그대로
    assert 'body[data-page="compare"] .vs-need:empty { display: none; }' in B      # 안내가 없을 때만 빈 줄 접음

def test_remaining_sentence_not_hidden_and_text_min_14():
    assert ".vs-need { min-height: 0;" in B and "font-size: 16px" in B
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "animation" not in B
