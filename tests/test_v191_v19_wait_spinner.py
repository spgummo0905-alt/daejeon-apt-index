"""V19-⑤ 기다림 표시: 실제로 기다리는 동안만 작은 고리. 버튼 너비 고정(밀림 없음), 끝 표시는 기존 문구 그대로, 줄이기 설정이면 멈춤."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
FD, FL, CSS = rd("static/finder.js"), rd("static/field.js"), rd("static/style.css")
BLK = CSS[CSS.index("/* V19 기다림 표시"):CSS.index("/* V21 스티키 헤더")]   # 자기 블록까지만(뒤에 덧붙는 블록과 분리)


def test_search_button_is_busy_only_while_waiting_and_always_restored():
    assert 'search.style.width = search.offsetWidth + "px"; search.disabled = true; search.setAttribute("aria-busy", "true"); search.textContent = "검색 중";' in FD
    assert 'finally { if (id === request) { search.disabled = false; search.removeAttribute("aria-busy"); search.style.width = ""; search.textContent = "검색"; } }' in FD
    assert 'request++; search.disabled = false; search.removeAttribute("aria-busy"); search.style.width = ""; search.textContent = "검색";' in FD   # 입력을 고치면 즉시 원래대로


def test_results_and_error_messages_are_unchanged():
    assert '"검색 결과가 없어요. 지역명과 도로명 또는 건물명을 함께 입력해 보세요."' in FD
    assert '"주소 검색에 연결하지 못했어요. 다시 검색하거나 아래 주요 장소에서 골라 주세요."' in FD
    assert 'message.textContent = rows.length ? "주소를 확인하고 직장으로 쓸 장소를 선택해 주세요."' in FD


def test_sync_status_spinner_only_when_sending_and_never_on_error_or_done():
    assert 'saveEl.classList.toggle("busy", !!u && !bad && !ok);' in FL
    assert '{ t = "이 기기와 내 계정에 저장됐어요."; ok = true; }' in FL and 't = "계정에는 보내지 못했어요. 이 기기에는 저장돼 있어요."; bad = true;' in FL
    assert 'else if (pending || s === "busy") t = "이 기기에 저장됨 · 계정에 보내는 중…";' in FL


def test_css_rotation_only_with_site_curve_hidden_text_keeps_width_and_reduced_motion_stops_it():
    code = re.sub(r"/\*.*?\*/", "", BLK, flags=re.S)
    assert "@keyframes dj-spin { to { transform: rotate(360deg); } }" in code
    assert "animation: dj-spin 800ms cubic-bezier(.22, 1, .36, 1) infinite;" in code
    assert '.sv-work-search .btn[aria-busy="true"] { font-size: 0; }' in code
    assert "@media (prefers-reduced-motion: reduce) { .sv-work-search .btn[aria-busy=\"true\"]::before, .fm-save.busy::before { animation: none; } }" in code
    for bad in ("width: 0", "display: none", "visibility", "left:", "top:"):
        assert bad not in code


def test_block_is_last():
    assert CSS.count("/* V19 기다림 표시") == 1
