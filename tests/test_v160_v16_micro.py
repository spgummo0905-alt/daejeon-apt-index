"""V16 마이크로 인터랙션(움직임만 추가, 디자인·값은 그대로).
① 전체 단지 표 정렬: 행이 새 자리로 미끄러져 이동(FLIP). 화면 근처 최대 24줄만, transform·opacity 만, 움직임 줄이기면 없음.
② 홈 통계 줄 숫자: 화면에 들어올 때 한 번 0에서 올라감(기존 DJ.countUp). 최종 숫자는 처음부터 문서에 있음. 400ms."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
TJ, APP, IDX = rd("static/table.js"), rd("static/app.js"), rd("templates/index.html")
SORT = TJ[TJ.index("정렬하면 행이 새 자리로"):TJ.index("    try {\n      const nav = performance")]


def test_sort_snapshots_before_reordering_and_plays_after_the_rows_are_in_place():
    c = SORT[SORT.index('th.addEventListener("click"'):]
    assert c.index("const first = snapshotRows();") < c.index("rows.sort(") < c.index("rows.forEach(r => tbody.appendChild(r));") < c.index("reset();") < c.index("playRows(first);")
    assert "if (!first) return;" in SORT or "if (!first) return;" in TJ


def test_only_rows_near_the_screen_and_at_most_24_move_the_rest_are_placed_instantly():
    assert "const MOVE_MAX = 24" in SORT
    assert "const near = (top, bottom) => { const vh = window.innerHeight; return bottom > -vh * 0.25 && top < vh * 1.25; };" in SORT
    assert SORT.count("near(b.top, b.bottom)") == 2 and "if (++n >= MOVE_MAX) break;" in SORT
    assert "if (r.hidden) return;" in SORT and "if (r.hidden) continue;" in SORT         # 숨은(30줄 밖) 행은 건드리지 않음


def test_motion_is_transform_and_opacity_only_with_site_curve_and_allowed_durations():
    assert 'MOVE_EASE = "cubic-bezier(0.22, 1, 0.36, 1)"' in SORT
    assert '[{ transform: "translateY(" + dy + "px)" }, { transform: "none" }], { duration: 300, easing: MOVE_EASE }' in SORT
    assert '[{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: MOVE_EASE }' in SORT
    keyframes = re.findall(r"\[\{ (\w+):", SORT)
    assert set(keyframes) == {"transform", "opacity"}, keyframes
    for bad in ("height", "top:", "left:", "margin", "width", "style."):
        assert bad not in SORT.split("table.querySelectorAll")[0].split("MOVE_MAX")[1], bad     # 레이아웃을 건드리는 값 없음


def test_reduced_motion_and_missing_animate_support_do_nothing():
    assert "if (DJ.calm || !Element.prototype.animate) return null;" in SORT
    assert "playRows(first)" in SORT and "if (!first) return;" in SORT


def test_previous_animation_is_cancelled_so_fast_clicks_never_stack():
    assert "moving.forEach(a => a.cancel()); moving = [];" in SORT


def test_sorting_logic_and_keyboard_semantics_are_unchanged():
    assert "if (ka === null) return 1;   // 값 없는 단지는 항상 아래로" in TJ
    assert 'const desc = numeric ? !th.classList.contains("sorted-desc") : th.classList.contains("sorted-asc");' in TJ
    assert 'th.classList.add(desc ? "sorted-desc" : "sorted-asc");' in TJ
    assert "const PAGE = 30;" in TJ and "r.hidden = !ok || n > limit;" in TJ


def test_stat_strip_final_numbers_are_in_the_html_and_use_the_same_format():
    strip = IDX[IDX.index('<section class="stat-strip"'):IDX.index("</section>", IDX.index('<section class="stat-strip"'))]
    assert strip.count("data-count>") == 4
    assert '{{ "{:,}".format(meta.n_complexes) }}곳' in strip and '{{ "{:,}".format(meta.n_trades) }}건' in strip
    assert '{{ "{:,}".format(pulse.recent3) }}건' in strip and '{{ "{:,}".format(pulse.highs) }}곳' in strip


def test_count_up_runs_once_per_element_ends_on_original_text_and_respects_reduced_motion():
    cu = APP[APP.index("DJ.countUp = function"):APP.index("// 옆으로 넘기는 카드 줄")]
    assert "if (!m || DJ.calm) return;" in cu
    assert "else node.textContent = text;" in cu                                        # 끝나면 원래 글자(쉼표·단위 포함)로
    assert 'toLocaleString("ko-KR"' in cu and "minimumFractionDigits: dec" in cu           # 쉼표 표기 유지
    ov = APP[APP.index("DJ.onView = function"):APP.index("// \"+12.3%\"")]
    assert "io.unobserve(e.target); fn(e.target);" in ov                                 # 한 번 실행 뒤 관찰 해제 → 되돌아와도 반복 없음
    assert "if (DJ.calm || !(\"IntersectionObserver\" in window)) { list.forEach(fn); return; }" in ov


def test_stat_strip_count_is_400ms_and_other_counts_keep_their_speed():
    assert 'DJ.onView(document.querySelectorAll("[data-count]"), e => DJ.countUp(e, e.closest(".stat-strip") ? 400 : undefined));' in APP
    assert "const dur = ms || 700" in APP


def test_number_width_does_not_jump_while_counting():
    css = rd("static/style.css")
    assert ".ss .value { font-size: 26px; font-weight: 800; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }" in css
