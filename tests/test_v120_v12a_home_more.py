"""V12-A 홈(폰) 정리: 접이식 큰 카드 다섯 개를 '더 둘러보기' 한 카드의 줄로 모으고, 카드 모양을 24px·같은 그림자로 맞춤.
구역·자료는 그대로이고 폰에서 닫힌 구역만 숨김. 큰 화면과 스크립트 없음은 그대로."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
IDX, CSS, HOME = rd("templates/index.html"), rd("static/style.css"), rd("static/home.js")
BLK = CSS[CSS.index("/* V12-A"):CSS.index("/* V12-B") if "/* V12-B" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖
HUB = IDX[IDX.index('<section class="mk-more"'):IDX.index("</section>", IDX.index('<section class="mk-more"'))]


def test_hub_rows_point_to_the_five_existing_sections_in_order_with_real_links():
    hrefs = re.findall(r'<a href="(#[a-z]+)">', HUB)
    assert hrefs == ["#list", "#heat", "#movein", "#world", "#value"]
    for h in hrefs:
        assert f'id="{h[1:]}"' in IDX                                           # 가리키는 구역이 실제로 있음
    assert HUB.count("<li>") == HUB.count("<a href=") == 5 and "role=" not in HUB   # 진짜 링크(a)와 목록(ul/li)
    assert 'aria-labelledby="mk-h"' in HUB and '<h2 id="mk-h">더 둘러보기</h2>' in HUB


def test_hub_summaries_come_from_page_data_not_typed_numbers():
    assert '{{ "{:,}".format(meta.n_complexes) }}곳 · 열 이름을 눌러 정렬해요' in HUB
    assert "board.hot[0]" in HUB and "'%+.1f%%' % _h.chg" in HUB and "{{ movein.head }}" in HUB
    assert "{{ value_list | length }}곳" in HUB and "{{ gu_stats | length }}개 {{ unit }}" in HUB
    assert not re.search(r"(?<![\w{%])\d{2,3},\d{3}", re.sub(r"\{\{.*?\}\}", "", HUB))   # 손으로 적은 큰 숫자 없음


def test_hub_rows_for_optional_sections_exist_only_when_the_section_exists():
    assert "{% if board %}" in HUB and "{% if movein %}" in HUB and "{% if value_list %}" in HUB
    assert IDX.count("{% if board %}\n<section id=\"heat\"") == 1 and IDX.count("{% if movein %}\n<section id=\"movein\"") == 1


def test_hub_has_no_judgement_or_hype_words():
    txt = re.sub(r"<[^>]+>|\{[{%].*?[}%]\}", " ", HUB)
    for bad in ("추천", "1위", "최고", "지금 안", "놓치", "마감", "!"):
        assert bad not in txt, bad
    assert "입지는 중간 이상, 가격은 중간 이하" in HUB          # 구역 이름 그대로의 사실 설명


def test_hub_shows_only_on_phone_with_script_and_hides_closed_sections_only_then():
    assert ".mk-more { display: none; }" in BLK
    assert "html.hm-hub .mk-more { display: block;" in BLK
    assert "html.hm-hub .hm-fold.hm-closed, html.hm-hub #list:not(.hm-open) { display: none; }" in BLK
    assert 'html.hm-hub body[data-page="index"] nav.jump { display: none; }' in BLK
    assert "@media (max-width: 719px) {\n  html.hm-hub .mk-more" in BLK        # 폰(719 이하)만. home.js 의 접기 기준과 같음
    assert 'matchMedia("(max-width: 719px)")' in HOME
    assert "hm-hub" in HOME and 'document.documentElement.classList.add("hm-hub")' in HOME   # 스크립트가 켜야만 구역이 숨음(없으면 그대로 보임)


def test_clicking_a_row_opens_that_section_and_closing_returns_to_the_card():
    seg = HOME[HOME.index("더 둘러보기 카드(폰)"):]
    assert 'hub.addEventListener("click"' in seg and "if (sec) setOpen(sec, true);" in seg
    assert 'new MutationObserver' in seg and 'attributeFilter: ["class"]' in seg
    assert 'if (was[id] && !now)' in seg and 'hub.scrollIntoView({ block: "start", behavior: DJ.calm ? "auto" : "smooth" })' in seg
    assert 'a.focus({ preventScroll: true })' in seg                         # 접으면 그 줄로 포커스가 돌아옴
    assert 'sec.id === "list" ? sec.classList.contains("hm-open") : !sec.classList.contains("hm-closed")' in seg   # 전체 단지는 기존 home-fold.js 의 열림 표시를 그대로 사용


def test_existing_entrances_still_open_sections():
    fold = rd("static/home-fold.js")
    assert 'location.hash === "#list"' in fold and "a[href=\"#list\"]" in fold             # 주소·#list 링크
    assert "fromHash(); addEventListener(\"hashchange\", fromHash);" in HOME               # #heat 등 주소로 오면 펼침
    assert "DJ.openList = openList;" in rd("static/table.js")                              # 지역 선택·동네 보기


def test_card_shapes_are_unified_to_the_shared_tokens():
    assert "var(--u-r, 24px)" in BLK and "box-shadow: var(--u-sh)" in BLK
    assert re.search(r'body\[data-page="index"\] \.ob-banner \{ border-radius: 16px; box-shadow: var\(--u-sh\); \}', BLK)
    assert 'body[data-page="index"] .roof-strip { border-radius: 16px; }' in BLK
    assert "--u-r: 24px" in CSS and "--u-sh:" in CSS                                       # 값의 원본(V10-D)
    assert "!important" not in BLK


def test_empty_featured_card_is_a_normal_white_card_with_a_clear_button():
    assert 'body[data-page="index"] .hc-empty { align-items: stretch;' in BLK and "border: 0;" in BLK
    assert "background: #14231e; color: #c6f432;" in BLK                                   # 사이트 주 버튼 색
    assert 'body[data-page="index"] .hc-empty a::after { content: "→"; }' in BLK
    assert "@media (max-width: 720px) and (prefers-color-scheme: dark)" in BLK and "background: #c6f432; color: #14231e;" in BLK
    assert 'data-hc-feat-empty><b>마음에 드는 집, 한 장으로 모아 보세요</b>' in IDX       # 글은 그대로


def test_touch_size_type_and_focus_are_kept():
    assert "min-height: 68px;" in BLK and "min-height: 48px; margin-top: 10px;" in BLK
    assert set(re.findall(r"font-size: (\d+)px", BLK)) <= {"14", "16", "19"}
    assert ".mk-more a:focus-visible { outline: 3px solid #2f6fe4;" in BLK
    assert "transition: background var(--t-fast) var(--ease-out)" in BLK and "keyframes" not in BLK and "animation" not in BLK


def test_block_is_last_and_no_other_page_gets_the_hub():
    assert CSS.rstrip().endswith("}") and CSS.count("/* V12-A") == 1 and "/* V" not in BLK[10:]   # 이 블록 안에 다른 블록 표시 없음
    for page in ("compare.html", "finder.html", "apt.html", "my.html", "intro.html"):
        assert "data-hm-more" not in rd("templates/" + page), page
