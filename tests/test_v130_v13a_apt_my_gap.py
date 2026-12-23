"""V13-A 폰에서 화면이 그려진 뒤 모양이 바뀌며 밀리던 두 곳.
① 단지 페이지: 위치 지도·거리 줄이 처음엔 펼쳐진 채 그려졌다가 1.8초 뒤 스크립트(cardgen.js)가 접으면서 아래가 330px 끌려 올라갔음(밀림 0.19~0.25).
② MY 관심 단지: 칸 높이를 3곳 기준(305px)으로 잡아 1곳이어도 카드가 세로로 늘어나 속이 비었고, 아래 계정 카드와 붙어 있었음."""
import json
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R))
from djdex import critical_css as cc

rd = lambda p: (R / p).read_text(encoding="utf8")
CSS, MY, APT, JS = rd("static/style.css"), rd("templates/my.html"), rd("templates/apt.html"), rd("static/cardgen.js")
BLK = CSS[CSS.index("/* V13-A"):CSS.index("/* V14-A") if "/* V14-A" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖
FOLD = 'html.js .pb:has([data-loc-toggle]) .mc:not(.loc-open) :is(.mc-lochead, .mc-art, .mc-locline, .mc-fac, .mc-fnote, .mc-key, .mc-strip) { display: none; }'


def test_apt_card_is_folded_from_the_first_paint_under_the_same_conditions_the_script_folds_it():
    assert FOLD in BLK
    assert "@media (max-width: 719px) {" in BLK[:BLK.index(FOLD)]                         # 폰만(스크립트의 접는 기준과 같음)
    assert "html.js" in FOLD and "[data-loc-toggle]" in FOLD and ":not(.loc-open)" in FOLD     # 스크립트 켜짐 + '입지 보기' 버튼 있음 + 열지 않았을 때만
    assert "if (locBtn) {" in JS and 'card.classList.add("loc-fold");' in JS                 # 스크립트가 접는 조건도 같은 것


def test_same_seven_rows_as_the_script_fold_and_never_price_or_grade():
    old = rd("static/style.css")
    assert ".mc.loc-fold:not(.loc-open) :is(.mc-lochead, .mc-art, .mc-locline, .mc-fac, .mc-fnote, .mc-key, .mc-strip) { display: none; }" in old
    rows = re.search(r":is\((.*?)\)", FOLD).group(1)
    for keep in ("mc-under", "mc-top", "mc-prices", "mc-price", "mc-est", "mc-foot", "mc-more-btn", "mc-facts"):
        assert keep not in rows, keep
    assert rows.count("mc-") == 7


def test_fold_rule_is_in_the_shared_first_screen_style_file_so_it_applies_before_the_full_sheet():
    keys = cc.load_keys(R / "djdex/critical_apt.json")
    live = {cc.key_of(n, c) for n, c in cc.walk(cc.parse(CSS))}
    mine = [k for k in live if "pb:has" in k.replace(" ", "")]
    assert len(mine) == 1 and mine[0] in keys, mine
    out = cc.shared_critical(CSS, R / "djdex/critical_apt.json", lambda s: s)
    assert out and ":has([data-loc-toggle])" in out.replace(" ", "")
    raw = rd("djdex/critical_apt.json")
    assert not raw.endswith("\n")                                                            # 기존 파일 끝 모양 유지
    assert keys <= live                                                                       # 오래된 키 없음


def test_my_reserves_height_for_only_the_saved_count_and_never_stretches_the_card():
    assert 'g.style.setProperty("--fav-n",Math.min(f.length,12))' in MY
    assert 'g.classList.add(Array.isArray(f)&&f.length?"fav-wait":"fav-wait0")' in MY
    assert "#favs.fav-wait { align-content: start; min-height: calc(var(--fav-n, 1) * 139px + (var(--fav-n, 1) - 1) * 12px); }" in BLK
    assert "@media (max-width: 340px) {\n  #favs.fav-wait { min-height: calc(var(--fav-n, 1) * 181px + (var(--fav-n, 1) - 1) * 12px); }" in BLK
    assert "#favs.fav-wait { min-height: 305px; }" in CSS and "#favs.fav-wait0 { min-height: 158px; }" in CSS   # 기본 규칙(큰 화면·기존 시험)은 그대로


def test_my_account_card_no_longer_touches_the_favorites_card():
    assert 'body[data-page="my"] #account { margin-top: 16px; }' in BLK


def test_scope_phone_only_no_important_no_font_changes_and_last_block():
    assert BLK.count("@media (max-width: 719px)") == 1 and BLK.count("@media (max-width: 340px)") == 1
    assert "!important" not in BLK and not re.findall(r"font-size", BLK) and "padding:" not in BLK
    assert CSS.count("/* V13-A") == 1 and not re.search(r"/\* V\d", BLK[10:]) and CSS.rstrip().endswith("}")
