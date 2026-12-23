"""V14-A S등급 금색 글자 대비(폰, 밝은 화면): 흰 카드 위 종합 지수 숫자(#d9b45a)가 1.98:1 이라 큰 글자 기준 3:1 에 못 미쳤음.
같은 금색 계열의 더 진한 #8f6a14(흰 바탕 4.95:1)로. 어두운 화면(7.17:1)·큰 화면·다른 등급은 그대로."""
import pathlib
import re
import sys

R = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(R))
from djdex import critical_css as cc

CSS = (R / "static/style.css").read_text(encoding="utf8")
BLK = CSS[CSS.index("/* V14-A"):CSS.index("/* V15-A") if "/* V15-A" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖


def lum(h):
    h = h.lstrip("#"); f = lambda c: c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = (f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return (la + 0.05) / (lb + 0.05)


def test_new_gold_passes_large_text_3_and_old_gold_did_not_on_white():
    assert ratio("#8f6a14", "#ffffff") >= 4.5          # 큰 글자(3:1)와 작은 글자(보석 13px, 4.5:1) 모두
    assert ratio("#d9b45a", "#ffffff") < 3             # 고치기 전 값이 기준 미달이었음
    assert ratio("#d9b45a", "#12302a") >= 7            # 어두운 카드의 원래 금색은 충분 → 어두운 화면은 건드리지 않음


def test_rule_applies_only_phone_light_apt_page_s_grade():
    assert "@media (max-width: 720px) and (prefers-color-scheme: light) {" in BLK
    assert 'body[data-page="apt"] .mc.g-S .mc-score strong { -webkit-text-fill-color: #8f6a14; color: #8f6a14; }' in BLK
    assert 'body[data-page="apt"] .mc.g-S .mc-gems { color: #8f6a14; }' in BLK
    assert BLK.count("#8f6a14") == 4          # 설명 글 1 + 숫자 2(채움·글자색) + 보석 1
    assert "g-A" not in BLK and "g-B" not in BLK and "dark" not in BLK.split("*/", 1)[1]    # 다른 등급·어두운 화면 규칙 없음
    assert "!important" not in BLK and "font-size" not in BLK


def test_rule_beats_the_existing_gold_rule_by_specificity_and_comes_later():
    old = '.mc.g-S .mc-score strong, .mcard.g-S .mcard-score, .gcard.g-S .gcard-score { background: none; -webkit-text-fill-color: #d9b45a; color: #d9b45a; }'
    assert old in CSS and CSS.index(old) < CSS.index("/* V14-A")                                # 원래 규칙은 그대로, 새 규칙이 뒤
    assert "body[data-page=\"apt\"] .mc.g-S .mc-score strong" in BLK                           # 앞에 body[data-page] 가 붙어 더 구체적


def test_dark_and_desktop_gold_unchanged():
    assert ".mc.g-S .mc-gems { color: #d9b45a; }" in CSS                                       # 원래 금색 보석 규칙 그대로
    assert "-webkit-text-fill-color: #d9b45a; color: #d9b45a;" in CSS


def test_rules_are_in_the_shared_first_screen_style_file():
    keys = cc.load_keys(R / "djdex/critical_apt.json")
    live = {cc.key_of(n, c) for n, c in cc.walk(cc.parse(CSS))}
    mine = [k for k in live if "prefers-color-scheme:light" in k.replace(" ", "") and "g-S" in k]
    assert len(mine) == 2 and all(k in keys for k in mine), mine
    assert keys <= live
    out = cc.shared_critical(CSS, R / "djdex/critical_apt.json", lambda s: s)
    assert out and "#8f6a14" in out


def test_block_is_last():
    assert CSS.count("/* V14-A") == 1 and CSS.rstrip().endswith("}") and not re.search(r"/\* V\d", BLK[10:])
