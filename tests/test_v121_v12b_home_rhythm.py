"""V12-B 홈(폰) 세로 간격 정리: 카드·띠 사이 간격이 18·22·20·12·28px 로 제각각이던 것을 24px(제목이 붙는 구역 앞)와 16px(띠·통계가 이어지는 곳) 두 가지로 모음."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
BLK = CSS[CSS.index("/* V12-B"):CSS.index("/* V13-A") if "/* V13-A" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖


def test_two_gap_sizes_only_24_for_titled_sections_and_16_for_strips():
    for rule in ('body[data-page="index"] .hcc-recent { margin-top: 24px; }',
                 'body[data-page="index"] .hc-home .hc-sec-h { margin-top: 24px; }',
                 'body[data-page="index"] .hero-main .ticker { margin-top: 16px; }',
                 'body[data-page="index"] .hero-main .roof-strip { margin-top: 16px; }',
                 'body[data-page="index"] .stat-strip { margin-top: 16px; }'):
        assert rule in BLK, rule
    assert set(re.findall(r"margin-top: (\d+)px", BLK)) == {"16", "24"}          # px 로 적은 간격은 두 가지뿐


def test_featured_block_has_no_extra_top_gap_of_its_own_so_the_title_gap_is_the_only_one():
    assert 'body[data-page="index"] .hc-home { margin-top: 0; }' in BLK
    assert 'body[data-page="index"] .hero-main { padding-bottom: 0; }' in BLK


def test_phone_only_and_nothing_else_changes():
    assert BLK.count("@media (max-width: 720px)") == 1 and BLK.rstrip().endswith("}")
    assert "!important" not in BLK and "padding:" not in re.sub(r"padding-bottom: 0;", "", BLK)    # 카드 안쪽 여백은 건드리지 않음
    assert CSS.count("/* V12-B") == 1 and not re.search(r"/\* V\d", BLK[10:])        # 이 블록 안에 다른 블록 표시 없음
    assert not re.findall(r"font-size: (\d+)px", BLK)                                                # 글자 크기도 그대로
