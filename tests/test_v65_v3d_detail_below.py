"""V3-4 상세 카드 아래(폰): 중복 가격판 윗부분 숨김, 파스텔 타일을 한 가지 면으로, 중복 아이콘 숨김, 아이콘 줄 글자 14px. 마크업·버튼 동작은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
APT = (R / "templates/apt.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-4 상세 카드 아래"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_duplicate_price_board_hidden_not_deleted_and_area_note_kept_in_card():
    assert 'body[data-page="apt"] .pb-prices, body[data-page="apt"] .pb-note { display: none; }' in B
    assert 'class="pb-prices"' in APT and "mc-pnote" in APT and "pb-cells" in APT     # 지운 게 아니라 숨김, 면적 기준 설명은 카드 안에 남음

def test_tiles_calm_single_surface_and_actions_keep_working():
    assert "#eaf6f0" not in B and "#fbede6" not in B
    for k in ("data-loc-toggle", "data-compare-here", "data-field", "data-share-sheet", "data-fav"):
        assert k in APT
    assert 'body[data-page="apt"] .apt-actions [data-compare-here], body[data-page="apt"] .apt-actions [data-loc-here] { display: none; }' in B
    assert "data-sun-here" not in B and "data-field" not in B      # 일조·현장 체크는 숨기지 않음

def test_small_text_min_14_and_phone_only():
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B)
    assert "@media (max-width: 719px) {" in B and "animation" not in B
