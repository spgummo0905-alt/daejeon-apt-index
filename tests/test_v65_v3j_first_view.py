"""V3-10 첫 시야 위계(폰): 제목 아래 접이식 소개 박스가 반복되던 찾기·비교·임장·역세권은 화면에서만 숨김, MY는 박스 없는 한 줄. 글·기능은 코드에 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-10 첫 시야 위계"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
T = {n: (R / f"templates/{n}.html").read_text(encoding="utf8") for n in ("finder", "compare", "projects", "stations", "my")}

def test_intro_boxes_hidden_only_on_four_screens_phone_only_and_markup_kept():
    assert "@media (max-width: 720px) {" in B
    assert '[data-page="finder"],[data-page="compare"],[data-page="projects"],[data-page="stations"]) .page-hero .hero-note { display: none; }' in B
    assert B.count("display: none") == 1
    for n, t in T.items():
        assert 'class="hero-note"' in t, n      # 지우지 않고 숨김만

def test_my_keeps_the_save_notice_visible_as_a_plain_line():
    assert 'body[data-page="my"] .page-hero .hero-note { border: 0; background: none; border-radius: 0; }' in B
    assert "min-height: 44px" in B and "내 기록은 어디에 저장되나요?" in T["my"]

def test_no_small_text_no_motion():
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "animation" not in B and "backdrop-filter" not in B
