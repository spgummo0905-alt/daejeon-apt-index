"""V3-13 홈·MY 첫 시야 마무리(폰): 맞춤 설정 띠는 한 줄로(글·버튼·닫기·저장 그대로), MY 큰 제목은 화면에서만 숨기고 낭독·검색용으로 남김."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
IDX = (R / "templates/index.html").read_text(encoding="utf8")
MY = (R / "templates/my.html").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-13 홈·MY 첫 시야"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_banner_folded_to_one_line_phone_home_only_and_markup_script_kept():
    assert "@media (max-width: 720px) {" in B and B[B.index("@media"):].count('body[data-page="index"]') == 4      # 주석 뒤 규칙만 셈(띠 면, 아이콘, 설명 줄, 제목 글자)
    assert ".ob-bn-art, body[data-page=\"index\"] .ob-bn-t small { display: none; }" in B
    for k in ("3분만에 맞춤 설정 완료하기", "data-ob-resume", "data-ob-banner-x", "내게 맞는 아파트를 더 정확하게 찾아드려요."):
        assert k in IDX, k      # 글·이어하기·닫기는 코드에 그대로

def test_my_title_hidden_visually_but_kept_for_screen_readers_and_search():
    assert 'body[data-page="my"] .page-hero h1 { position: absolute; width: 1px; height: 1px;' in B and "clip: rect(0 0 0 0)" in B
    assert "<h1>" in MY and "display: none" not in B.split('body[data-page="my"] .page-hero h1')[1].split("}")[0]      # display:none 이 아니라 시각적으로만 숨김(낭독 유지)

def test_taps_44_kept_and_no_small_text_no_motion():
    assert "min-height" not in B and "width: 44px" not in B      # 이어하기·닫기 칸 크기는 E5 규칙 그대로
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "animation" not in B and "backdrop-filter" not in B
