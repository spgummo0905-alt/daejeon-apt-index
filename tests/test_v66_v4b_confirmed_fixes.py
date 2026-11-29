"""V4-2 확인된 불편 정리: 카드첩 분홍 안내는 연결이 끊겼을 때만, 입력칸 자판 설정, 프로젝트 라벨, 지금 여기 표시, 고르기 버튼 선택 표시, 16px 입력칸."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
CARDS, CMP, CRS, PRJ, THM, MTH, CSS = rd("static/cards.js"), rd("templates/compare.html"), rd("templates/_course.html"), rd("templates/projects.html"), rd("templates/themes.html"), rd("templates/methodology.html"), rd("static/style.css")
B = CSS[CSS.index("/* V4-2 확인된 불편"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_cards_net_notice_shows_only_offline_with_zero_cards_and_follows_connection_changes():
    assert 'net.hidden = +net.dataset.n > 0 || navigator.onLine !== false;' in CARDS      # 카드가 있거나 연결이 되면 숨김
    assert 'addEventListener("online", showNet); addEventListener("offline", showNet);' in CARDS
    assert 'if (!net.dataset.bound)' in CARDS      # 앨범을 다시 그려도 듣는 곳이 겹쳐 쌓이지 않음

def test_inputs_keep_their_own_suggestions_and_show_search_key():
    assert 'id="pick" type="search" enterkeyhint="search" autocomplete="off"' in CMP
    assert 'type="search" enterkeyhint="search" autocomplete="off" placeholder="코스에 단지 더하기' in CRS and "data-cs-add" in CRS      # 스크립트 훅은 그대로

def test_projects_optional_label_says_plainly_it_can_be_skipped():
    assert '중요한 조건 <span class="muted">안 써도 돼요</span>' in PRJ and 'name="goal"' in PRJ

def test_you_are_here_marker_reuses_existing_scroll_spy_on_themes_and_methodology():
    assert '<nav class="theme-nav" data-spy aria-label="테마">' in THM and '<nav class="jump" data-spy aria-label="이 페이지 바로가기">' in MTH
    assert 'document.querySelectorAll("nav[data-spy]").forEach(scrollSpy);' in rd("static/app.js")      # 새 스크립트 없음

def test_css_phone_only_selected_state_and_16px_inputs_no_motion_no_small_text():
    assert "@media (max-width: 720px) {" in B
    assert ".seg-btn.active { background: var(--navy); color: var(--on-navy); box-shadow: none; }" in B
    assert 'body[data-page="themes"] .theme-pill.on { background: var(--navy); border-color: var(--navy); color: var(--on-navy); }' in B      # V3-8의 흰 칩 규칙(body:is(...) 선택자)보다 구체적이어야 이김
    assert ".cs-add input, .pf-add input, .pay-form input, .pay-form select { font-size: 16px; }" in B
    R2 = B[B.index("@media"):]
    assert "animation" not in R2 and "transition" not in R2 and "min-height" not in R2 and not re.search(r"font-size:\s*(?:[0-9]|1[0-5])px", R2)
