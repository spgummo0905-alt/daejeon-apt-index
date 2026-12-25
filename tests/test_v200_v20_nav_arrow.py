"""V20 위쪽 메뉴 화살표 회전: 220ms·사이트 공통 곡선, 줄이기 설정이면 없음."""
import pathlib

R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
BLK = CSS[CSS.index("/* V20 위쪽 메뉴"):]


def test_arrow_rotation_is_220ms_with_site_curve_and_off_for_reduced_motion():
    assert ".tn-btn .ic { transition: transform 220ms cubic-bezier(.22, 1, .36, 1); }" in BLK
    assert "@media (prefers-reduced-motion: reduce) { .tn-btn .ic { transition: none; } }" in BLK
    assert '.tn-btn[aria-expanded="true"] .ic { transform: rotate(180deg); }' in CSS      # 회전 각도·상태 표시는 그대로


def test_block_is_last_and_unique():
    assert CSS.count("/* V20 위쪽 메뉴") == 1 and CSS.rstrip().endswith("}")
