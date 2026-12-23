"""V11-C: 소개 화면 '카드 읽는 법' 형광펜 안내. 카드 한 장 위에서 등급→종합 지수→막대→순위·가격→전체 순으로 짚음.
눌러야 시작(자동 재생 없음), 언제든 건너뛰기, 설명 글은 처음부터 문서에 있고, 자리는 미리 잡혀 있어 밀리지 않는다."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
JS, HTML, CSS, SW = rd("static/card-guide.js"), rd("templates/intro.html"), rd("static/style.css"), rd("static/sw.js")
BLK = CSS[CSS.index("/* V11-C"):CSS.index("/* V12-A") if "/* V12-A" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖
LIST = HTML[HTML.index('class="it-ana-list"'):HTML.index("</ol>", HTML.index('class="it-ana-list"'))]
CG = HTML[HTML.index("data-cg role="):HTML.index("</div>\n      </div>\n      <ol")]


def test_four_explanations_stay_as_real_text_in_the_document_unchanged():
    d = re.findall(r"</i>[^<]*</b><span>([^<]*)", LIST)
    assert d == ["80점 이상은 S, 65점 이상은 A예요. 색으로 구분해요.",
                 "입지와 가격 흐름을 0~100으로 바꿔 평균한, 같은 지역의 단지끼리 비교한 상대 점수예요.",
                 "입지(교통·학군·생활), 장기·5년 수익률, 입지 대비 가격이에요.",
                 "지역 안 순위와 84㎡로 환산한 비교용 가격이에요. 실제 가격은 평형·층마다 달라요."]     # 원문 그대로(바꾸지 않음)
    assert "data-reveal" in LIST and "canvas" not in HTML[HTML.index("it-ana-grid"):HTML.index("it-dist")]


def test_guide_reads_its_sentences_from_that_list_and_adds_only_one_closing_line():
    assert 'li.querySelector("span").textContent.trim()' in JS and "list.length < 4" in JS
    assert 'data-cg-end="이렇게 읽으면 돼요."' in HTML
    ui = sorted(set(re.findall(r'"[^"\n]*[가-힣]{2,}[^"\n]*"', JS.split("(function () {")[1])))
    assert ui == ['"다 봤어요"', '"다음"', '"마무리"', '"이렇게 읽으면 돼요."', '"카드 읽는 법 다시 보기"', '"카드 읽는 법 보기"'], ui    # 단계 이름·버튼 글자뿐. 설명 문장은 목록(li)에서 읽어 옴
    assert JS.count("textContent =") >= 3


def test_card_parts_are_marked_and_markup_text_unchanged():
    for k in ("grade", "score", "stats", "foot"):
        assert f'data-ga="{k}"' in HTML, k
    assert HTML.count("ga-r") >= 5
    assert "{{ c2.index | score }}" in HTML and "{{ c2.rank }}위" in HTML and "{{ c2.price_ref | eok }}" in HTML      # 카드 값 그대로
    assert HTML.count('class="it-pin p') == 4        # 기존 번호 핀 그대로


def test_never_autoplays_only_a_button_starts_it():
    assert 'startBtn.addEventListener("click", open);' in JS
    assert JS.count("function open()") == 1 and len(re.findall(r"\bopen\b(?!\()", JS.replace("function open", ""))) == 1        # 정의 1 + 버튼 연결 1, 다른 곳에서 부르지 않음
    assert "open()" not in JS.replace("function open()", "")
    for bad in ("setInterval", "autoplay", "scrollTo(", "location."):
        assert bad not in JS, bad
    # 처음 본 뒤 자동으로 하는 일은 '제안했음' 기록뿐(안내를 시작하지 않음)
    seg = JS[JS.index("if (!read() && typeof IntersectionObserver"):]
    assert 'write("offered")' in seg and "open(" not in seg and "paint(" not in seg


def test_skip_is_always_available_and_returns_to_the_original_card():
    assert 'data-cg-skip>건너뛰기</button>' in HTML
    assert 'skipBtn.addEventListener("click", () => close(false));' in JS
    assert 'if (e.key === "Escape") { e.preventDefault(); close(false); }' in JS
    close = JS[JS.index("function close(finished)"):JS.index("const next = ")]
    for must in ('card.classList.remove("cg-on", "cg-all")', 'targets.forEach(t => t.classList.remove("ga-cur"))', "startBtn.focus("):
        assert must in close, must
    assert "if (finished) write(\"done\")" in close            # 건너뛰기는 '다 봤음'으로 기록하지 않음
    assert ".cg-btns .btn { min-height: 48px; }" in BLK and ".cg-start { min-height: 48px; width: 100%; }" in BLK and ".cg-skip { flex: 0 0 auto; padding: 0 18px; }" in BLK     # 터치 칸 48px


def test_once_seen_never_shown_again_automatically_but_can_replay_from_same_place():
    assert 'const KEY = "dj-cardguide"' in JS and "djdex" not in JS
    assert 'startBtn.textContent = s ? "카드 읽는 법 다시 보기" : "카드 읽는 법 보기"' in JS
    assert "root.classList.toggle(\"cg-first\", !s)" in JS and 'startBtn.classList.toggle("primary", !s)' in JS     # 처음에만 눈에 띄는 제안
    assert "const mem = { v: null }" in JS and JS.count("catch (e)") >= 2                                         # 저장소 실패에도 오류 없음


def test_card_click_during_guide_goes_to_next_step_not_to_complex_page():
    assert 'card.addEventListener("click", onCard, true)' in JS and 'card.removeEventListener("click", onCard, true)' in JS
    assert "e.preventDefault(); e.stopPropagation(); next();" in JS


def test_space_is_reserved_idle_and_running_share_the_same_grid_cell():
    assert ".cg > * { grid-area: 1 / 1; min-width: 0; }" in BLK
    assert '.cg[data-state="run"] .cg-idle, .cg:not([data-state="run"]) .cg-run { visibility: hidden; }' in BLK
    assert "min-height: var(--cg-th, 4.8em)" in BLK and "min-height: 29px" in BLK        # 글이 길어도·이름이 비어도 높이가 변하지 않음(글 칸 높이는 가장 긴 문장 기준으로 fit 이 잼)
    assert "data-cg-run hidden" not in HTML and "<div class=\"cg-run\" data-cg-run>" in HTML
    assert 'html:not(.js) .cg { display: none; }' in BLK                   # 스크립트가 없으면 안내 칸 자체를 숨김(빈 칸 방지)


def test_motion_transform_opacity_only_300ms_site_curve_and_calm_has_none():
    assert "transition: transform var(--t-slow) var(--ease-out), opacity var(--t-med) var(--ease-out)" in BLK
    assert "--t-slow: 300ms" in CSS and "--t-med: 220ms" in CSS and "--ease-out: cubic-bezier(.22, 1, .36, 1)" in CSS
    props = set(re.findall(r"transition: ([a-z-]+) ", BLK))
    assert props <= {"transform", "opacity", "background"}, props
    assert "@media (prefers-reduced-motion: reduce) { .cg-hl, .cg-on .ga-r, .cg-dots i { transition: none; } }" in BLK
    assert "keyframes" not in BLK and "animation" not in BLK
    assert 'if (first) hl.style.transition = "none"' in JS


def test_highlight_uses_the_lime_already_used_for_main_buttons_and_dims_the_rest():
    assert "rgba(198, 244, 50, .30)" in BLK                                 # 주 버튼·'내 기준' 강조에 이미 쓰는 #c6f432
    assert ".cg-on:not(.cg-all) .ga-r:not(.ga-cur) { opacity: .35; }" in BLK
    assert "pointer-events: none" in BLK[BLK.index(".cg-hl {"):BLK.index("}", BLK.index(".cg-hl {"))]


def test_accessibility_live_region_group_label_keyboard_and_focus_flow():
    assert 'role="group" aria-label="카드 읽는 법 안내"' in HTML
    assert 'data-cg-text aria-live="polite"' in HTML
    assert 'class="cg-n" data-cg-n aria-hidden="true"' in HTML and 'class="cg-dots" aria-hidden="true"' in HTML
    assert 'hl.setAttribute("aria-hidden", "true")' in JS
    assert "nextBtn.focus({ preventScroll: true })" in JS and "startBtn.setAttribute(\"aria-expanded\", \"true\")" in JS
    assert "<button type=\"button\" class=\"btn cg-start\"" in HTML and "<button type=\"button\" class=\"btn primary cg-next\"" in HTML
    assert JS.count("tabindex") == 0 and "div.addEventListener" not in JS            # 새 클릭 전용 div 없음, 버튼만


def test_reduced_motion_swaps_highlight_without_travel():
    assert "const calm = () =>" in JS and 'behavior: calm() ? "auto" : "smooth"' in JS


def test_progress_five_steps_with_text_counter():
    assert '<div class="cg-dots" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>' in HTML and 'data-cg-n aria-hidden="true"' in HTML
    assert "steps.push({ name: \"마무리\"" in JS and 'nextBtn.textContent = at === steps.length - 1 ? "다 봤어요" : "다음"' in JS
    assert '(at + 1) + " / " + steps.length' in JS


def test_wiring_precached_deferred_and_no_other_page_touched():
    assert '<script src="{{ root }}static/card-guide.js?v={{ v }}" defer></script>' in HTML
    assert '"static/card-guide.js?v=" + VERSION,' in SW
    assert CSS.rstrip().endswith("}") and CSS.count("/* V11-C") == 1 and "/* V" not in BLK[10:]
    assert "!important" not in BLK
    assert set(re.findall(r"font-size: (\d+)px", BLK)) <= {"14", "15", "17"}
    assert "touch" not in JS and "passive" not in JS
    for page in ("index.html", "compare.html", "finder.html", "apt.html", "my.html"):
        assert "card-guide" not in rd("templates/" + page), page


def test_copy_has_no_hype_and_uses_haeyo_tone():
    ui = re.findall(r'class="cg-lead">([^<]*)<', HTML)
    assert ui == ["카드 한 장 위에서 차례로 짚어 드려요. 어느 단계에서든 건너뛸 수 있어요."]
    for t in ui + ["이렇게 읽으면 돼요."]:
        for bad in ("지금 안 하면", "놓치", "마감", "서두", "한정", "추천", "!"):
            assert bad not in t


def test_buttons_are_centered_and_idle_layout_has_no_empty_band_under_the_button():
    assert ".cg .btn { justify-content: center; text-align: center; }" in BLK        # inline-flex 버튼은 text-align 만으로는 글이 왼쪽에 붙음
    assert ".cg-idle { display: flex; flex-direction: column; }" in BLK and ".cg-lead { margin: auto 0; padding-bottom: 12px;" in BLK


def test_text_height_is_measured_from_the_longest_sentence_without_touching_the_live_region():
    fit = JS[JS.index("function fit()"):JS.index('const hl = document.createElement("i")')]
    assert 'm.removeAttribute("aria-live")' in fit and 'm.setAttribute("aria-hidden", "true")' in fit      # 복사본으로 잼: 스크린리더가 읽지 않음
    assert "textEl.textContent" not in fit and "steps.forEach(s => { m.textContent = s.text; h = Math.max(h, m.scrollHeight); })" in fit
    assert 'root.style.setProperty("--cg-th", h + "px")' in fit and "m.remove();" in fit
    assert "document.fonts.ready.then(fit)" in JS and "requestAnimationFrame(fit)" in JS      # 글꼴이 늦게 와도·창 크기가 바뀌어도 다시 잼
