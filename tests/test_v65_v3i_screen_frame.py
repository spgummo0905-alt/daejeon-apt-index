"""V3-9 화면 틀 통일(폰): 제목 24px 800 하나, 소제목 18px, 이름표 위 작은 글 숨김, 같은 말을 되풀이하는 소개 문단만 숨김. 글은 지우지 않음."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-9 화면 틀 통일"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
T = {n: (R / f"templates/{n}.html").read_text(encoding="utf8") for n in ("finder", "rank", "compare", "my", "projects", "themes", "stations", "cards")}

def test_eight_screens_share_one_title_size_and_subtitle_size_phone_only():
    assert "@media (max-width: 720px) {" in B
    for page in ("finder", "rank", "compare", "my", "projects", "themes", "stations", "cards"):
        assert f'[data-page="{page}"]' in B, page
    assert "font-size: 24px; line-height: 1.25; font-weight: 800;" in B and "font-size: 18px; font-weight: 700;" in B

def test_text_hidden_not_deleted_and_basis_sentences_kept():
    for n, t in T.items():
        assert "<h1" in t, n
    assert "국토교통부 실거래 데이터로" in T["rank"] and "학교와 학원가" in T["themes"]      # 소개 문단은 코드에 그대로
    assert '[data-page="rank"],[data-page="themes"],[data-page="stations"]) .page-hero .lead { display: none; }' in B
    assert ".panel-head .muted" in B and "display: none" in B and B.count("display: none") == 2   # 이름표 위 글·소개 문단만 숨김, 근거 문구(muted)는 숨기지 않음

def test_no_small_text_no_motion():
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "animation" not in B and "backdrop-filter" not in B
