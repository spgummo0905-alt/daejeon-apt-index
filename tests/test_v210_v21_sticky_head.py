"""V21-1 스티키 헤더(전체 단지 표): 표를 내려도 열 이름 행이 붙음. 정렬은 원본 머리글이 그대로 담당."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
TJ, CSS = (R / "static/table.js").read_text(encoding="utf8"), (R / "static/style.css").read_text(encoding="utf8")
FN = TJ[TJ.index("(function stickyHead()"):TJ.index('  if (table.hasAttribute("data-lazy")) {')]
BLK = CSS[CSS.index("/* V21 스티키 헤더"):CSS.index("/* V21 스태거드")]   # 자기 블록까지만


def test_clone_is_hidden_from_assistive_tech_and_clicks_forward_to_the_real_header():
    assert 'host.setAttribute("aria-hidden", "true")' in FN
    assert 'c.addEventListener("click", () => ths[i].click())' in FN          # 정렬은 원본 머리글이 처리(정렬 코드 복제 없음)
    assert "thead.cloneNode(true)" in FN and "c.className = ths[i].className" in FN   # 정렬 표시(▲▼)를 원본에서 그대로 비춤


def test_bar_only_shows_inside_the_table_and_follows_the_jump_bar():
    assert "hr.top < off && tr.bottom > off" in FN
    assert 'getComputedStyle(j).position === "sticky" ? j.offsetHeight : 0' in FN         # 위쪽 바로가기 줄이 붙어 있으면 그 아래
    assert 'bar.style.transform = "translateY(" + Math.min(0, Math.round(tr.bottom - off - bar.offsetHeight)) + "px)"' in FN   # 표 끝에서 밀려 올라감


def test_horizontal_scroll_and_frozen_name_column_are_mirrored():
    assert 'wrap.addEventListener("scroll", () => { if (on) slide(); }' in FN
    assert 'inner.style.transform = "translateX(" + (-sl) + "px)"' in FN
    assert 'c.dataset.frz = "1"' in FN and 'c.style.transform = "translateX(" + sl + "px)"' in FN


def test_columns_are_measured_from_the_real_header_so_widths_match():
    assert 'c.style.width = t.getBoundingClientRect().width + "px"' in FN and "new ResizeObserver(() => { if (on) sync(); }).observe(table)" in FN


def test_css_is_zero_height_host_with_opaque_token_background_and_no_layout_push():
    assert ".thc-host { position: sticky; top: 0; z-index: 4; height: 0; }" in BLK
    assert ".thc-bar { position: absolute;" in BLK and "background: var(--surface);" in BLK
    assert ".thc-table th { box-sizing: border-box; background: var(--surface);" in BLK
    assert not re.search(r"#[0-9a-fA-F]{3,6}\b", re.sub(r"/\*.*?\*/", "", BLK, flags=re.S))      # 새 색 없음(토큰만)
    assert "animation" not in BLK and "transition" not in BLK


def test_original_header_and_sort_logic_untouched():
    assert 'table.querySelectorAll("th[data-sort]").forEach((th, col) => {' in TJ
    assert CSS.count("/* V21 스티키 헤더") == 1
