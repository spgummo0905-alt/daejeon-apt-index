"""V17 힉의 법칙: 선택지는 지우지 않고 위계만 조정(링크·열·데이터는 문서에 그대로)."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
IDX, CSS, HOME = rd("templates/index.html"), rd("static/style.css"), rd("static/home.js")
BLK = CSS[CSS.index("/* V17 힉의 법칙"):CSS.index("/* V18 지도 요약")]   # 자기 블록까지만(뒤에 덧붙는 블록과 분리)
HUB = IDX[IDX.index('<section class="mk-more"'):IDX.index("</section>", IDX.index('<section class="mk-more"'))]


def test_more_hub_keeps_all_five_real_links_and_folds_three_into_details():
    assert HUB.count("<a href=") == 5 and HUB.count("<li>") == 5
    top, extra = HUB.split('<details class="mk-extra">')
    assert top.count("<a href=") == 2 and 'href="#list"' in top and 'href="#heat"' in top      # 자주 쓰는 두 줄만 먼저
    assert extra.count("<a href=") == 3 and 'href="#movein"' in extra and 'href="#world"' in extra and 'href="#value"' in extra
    assert "<summary><b>더 많은 분석 {{ _xn }}가지 보기</b></summary>" in extra and "</details>" in extra
    assert "{% set _xn = 1 + (1 if movein else 0) + (1 if value_list else 0) %}" in HUB


def test_folded_summary_is_prominent_and_at_least_56px_with_focus_ring():
    assert "html.hm-hub .mk-extra > summary { list-style: none; display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 56px;" in BLK
    assert "color: var(--accent); font-size: 16px; font-weight: 800;" in BLK
    assert "html.hm-hub .mk-extra > summary:focus-visible { outline: 3px solid #2f6fe4;" in BLK
    assert "@media (prefers-reduced-motion: reduce) { html.hm-hub .mk-extra > summary::after { transition: none; } }" in BLK


def test_focus_return_opens_the_fold_first():
    assert 'const d = a.closest("details"); if (d) d.open = true; a.focus({ preventScroll: true });' in HOME


def test_home_gates_only_find_is_a_filled_button_others_are_lowered_not_removed():
    assert IDX.count('class="gate-btn"') == 3 and IDX.count('class="gate ') + IDX.count('class="gate"') >= 2
    assert ".gate-main .gate-btn { justify-content: center; min-height: 52px;" in BLK and "background: var(--accent); color: var(--on-accent); font-weight: 800; }" in BLK
    assert ".gate:not(.gate-main) > p:not(.gate-k) { display: none; }" in BLK and ".gate:not(.gate-main) .gate-btn { min-height: 44px;" in BLK
    assert "var(--accent)" in BLK and not re.search(r"#[0-9a-fA-F]{6}", BLK.split("/* ②")[0])        # 새 색 없이 토큰만


def test_resume_banner_button_is_outlined_on_home_only_with_dark_pair():
    assert 'body[data-page="index"] .ob-bn-go { background: transparent; color: #0f3d33; box-shadow: inset 0 0 0 2px #133f36; font-weight: 700; }' in BLK
    assert 'body[data-page="index"] .ob-bn-go { background: transparent; color: #d7f1e6; box-shadow: inset 0 0 0 2px #59e3ad; }' in BLK


def test_table_key_columns_are_emphasised_and_every_column_stays_sortable():
    heads = re.findall(r"<th data-sort[^>]*>", IDX[IDX.index('id="complex-table"'):])
    assert len(heads) == 8 and 'for n in years' in IDX             # 고정 8열 + 수익률 열(반복문, 폰·큰 화면 모두 9열)이 전부 정렬 가능으로 남음
    assert 'class="th-key sorted-desc">지수</th>' in IDX and 'class="th-key">{{ ref_area }}㎡ 기준 가격</th>' in IDX
    assert IDX.count("th-key") == 2
    assert "#complex-table th[data-sort]:not(.th-key) { font-weight: 500; }" in BLK and "#complex-table th.th-key { font-weight: 800; }" in BLK
    assert 'content: " ↕" / ""' in BLK                              # 장식 표시는 스크린리더가 읽지 않게
    assert "th[data-sort] { cursor: pointer; user-select: none; }" in CSS


def test_apt_compare_tile_is_lowered_on_phone_and_stays_a_real_link():
    assert 'body[data-page="apt"] .apt-tile-cmp { background: transparent; box-shadow: none; color: var(--text-2); font-weight: 500; }' in BLK
    apt = rd("templates/apt.html")
    assert re.search(r'<a class="apt-tile apt-tile-cmp" href="\{\{ root \}\}compare\.html\?a=', apt)
    assert "min-height: 56px" in CSS[CSS.index('body[data-page="apt"] .apt-tile-loc, body[data-page="apt"] .apt-tile-cmp'):][:520]


def test_block_is_last_and_adds_no_deletions():
    assert CSS.count("/* V17 힉의 법칙") == 1
    hides = re.findall(r"([^{}]+)\{[^{}]*display: none", re.sub(r"/\*.*?\*/", "", BLK, flags=re.S))
    assert [h.strip() for h in hides] == [".gate:not(.gate-main) > p:not(.gate-k)", ".gate:not(.gate-main) h2 br", "html.hm-hub .mk-extra > summary::-webkit-details-marker"]   # 숨김은 낮춘 입구의 설명 줄·줄바꿈, 접기 기본 화살표뿐
    assert "visibility: hidden" not in BLK
