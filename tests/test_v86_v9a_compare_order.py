"""V9-1 비교(폰): 단지 카드 바로 아래에 비교표. 전에는 표가 위에서 1606px 아래(첫 화면 밖)에서 시작했음.
내용은 빼지 않고 순서만 바꿈. 시각 순서만 바뀌고 DOM 순서는 그대로(키보드·화면 읽기 순서는 그대로 두는 대신, 시각 순서가 이 시험의 순서와 같아야 함)."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
SEG = CSS[CSS.index("/* V9-1"):]
_nx = SEG.find("\n/* ", 5)                          # 다음 블록(V9-2 등)은 이 시험의 범위가 아님
if _nx > 0:
    SEG = SEG[:_nx]
MEDIA = SEG[SEG.index("@media"):]
WANT = [".cmp-deck", ".cmp-scroll", ".cmp-wrap", ".cmp-more", "p.center.small", ".cmp-diff", ".cmp-pick", ".cmp-field", ".cmp-fit", ".cmp-cards"]

def orders():
    out = {}
    for sel, n in re.findall(r"body\.cmp-ready \.vs-result > ([^\s{]+) \{ order: (-?\d+); \}", MEDIA):
        out[sel] = int(n)
    return out

def test_table_comes_right_after_the_cards_and_the_rest_after_the_table():
    o = orders()
    assert [s for s in WANT if s not in o] == [], "빠진 요소"
    seq = [o[s] for s in WANT]
    assert seq == sorted(seq) and len(set(seq)) == len(seq), seq          # 카드 → 밀기 안내 → 표 → 더 보기 → 설명 → 차이 → 내 표시 → 현장 확인 → 내 조건 → 단지별 카드
    assert o[".cmp-wrap"] < o[".cmp-diff"] < o[".cmp-field"]                # 표가 '먼저 볼 차이'·'현장 확인'보다 앞

def test_dropped_notice_stays_at_the_very_top_and_nothing_else_is_negative():
    o = orders()
    assert o.get(".cmp-dropped") == -3
    assert all(v > 0 for k, v in o.items() if k != ".cmp-dropped")

def test_only_phones_with_two_or_more_picked_and_nothing_is_hidden():
    assert MEDIA.startswith("@media (max-width: 719px) {")                   # 데스크톱(720~)은 그대로
    assert "body.cmp-ready" in MEDIA and "display: none" not in MEDIA and "visibility" not in MEDIA   # 순서만 바꾸고 숨기지 않음(내용 그대로)

def test_block_is_last_so_it_wins_over_the_older_order_rules_at_the_same_specificity():
    last_old = max(m.start() for m in re.finditer(r"vs-result > \.cmp-(?:deck|diff) \{ order", CSS[:CSS.index("/* V9-1")]))
    assert CSS.index("/* V9-1") > last_old                                   # 같은 무게라 나중에 오는 것이 이김(작은 폰의 옛 규칙도 이 순서가 이어받음)

def test_every_element_in_the_order_list_is_really_built_by_compare_js():
    js = (R / "static/compare.js").read_text(encoding="utf8")
    for cls in ("cmp-deck", "cmp-scroll", "cmp-diff", "cmp-field", "cmp-fit", "cmp-pick"):
        assert cls in js, cls
    assert "out.append(deckOf(cs), diffsOf(cs), fieldOf(cs)" in js           # 만드는 순서(DOM)는 그대로 — 바뀌면 이 시험도 다시 봐야 함
