"""V3-7 아이폰 결 확대(폰): 상세·찾기·순위·비교·MY·임장·지도·테마·역세권. 회색빛 바탕, 테두리 없는 흰 면, 회색 채운 입력칸·칩. 기능·마크업·색 규칙은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V3-7 아이폰 결 확대"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_nine_screens_share_the_grey_ground_phone_only_cards_excluded():
    assert "@media (max-width: 720px) {" in B and "{ background: #F1EFE8; }" in B
    for page in ("apt", "finder", "rank", "compare", "my", "projects", "map", "themes", "stations"):
        assert f'[data-page="{page}"]' in B, page
    assert '[data-page="cards"]' not in B and '[data-page="index"]' not in B       # 카드첩은 따로, 홈은 V3-6

def test_surfaces_borderless_inputs_and_chips_filled_selected_keeps_accent():
    assert "border: 0; box-shadow: none; background: #fff; border-radius: 22px;" in B
    assert "background: rgba(120,116,100,.12); border: 0; box-shadow: none; border-radius: 14px;" in B
    sel = [l for l in B.splitlines() if "aria-pressed=\"true\"" in l and ".chip.active" in l]
    assert len(sel) == 1 and "{ background: var(--accent); color: var(--on-accent); }" in sel[0]      # 선택된 칩은 진초록 채움

def test_no_function_markup_or_small_text_change_and_no_glass_on_flat_surfaces():
    assert not re.search(r"font-size:\s*(?:[0-9]|1[0-3])px", B) and "backdrop-filter" not in B and "animation" not in B and "display: none" not in B
