"""V9-2 비교(폰): '임장 코스 만들기' 하단 고정 띠를 풀어 단지 카드 위 흐름 안으로 + 표 설명 뒤에 같은 버튼을 한 번 더.
전에는 고정 띠(72px)와 둥근 메뉴가 표를 약 160px 덮었음. 버튼 크기(56px 이상)·글자·동작은 그대로, 데스크톱은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
JS = (R / "static/compare.js").read_text(encoding="utf8")
SEG = CSS[CSS.index("/* V9-2"):CSS.index("/* V10-D")] if "/* V10-D" in CSS else CSS[CSS.index("/* V9-2"):]   # 뒤에 붙는 새 블록(V10-D 이후)은 이 시험 범위 밖
PHONE = SEG[SEG.index("@media (max-width: 719px)"):SEG.index("@media (min-width: 720px)")]
DESK = SEG[SEG.index("@media (min-width: 720px)"):]

def test_top_strip_is_no_longer_fixed_on_phones_and_comes_after_everything_else_that_sets_it():
    assert re.search(r"body\.cmp-ready \.next-step \{ position: static;", PHONE)
    assert "left: auto; right: auto; bottom: auto" in PHONE and "pointer-events: auto" in PHONE   # 옛 고정 규칙이 남긴 pointer-events:none 도 풀어야 눌림
    old = CSS[:CSS.index("/* V9-2")]
    assert old.rindex("body.cmp-ready .next-step { position: fixed") < CSS.index("/* V9-2")       # 같은 무게라 나중에 오는 이 블록이 이김
    assert old.rindex("body.cmp-ready .next-step { bottom: var(--dock-bottom); }") < CSS.index("/* V9-2") if "body.cmp-ready .next-step { bottom: var(--dock-bottom); }" in old else True

def test_button_keeps_its_size_and_is_not_made_smaller_or_hidden():
    assert "min-height: 56px" in PHONE
    assert not re.search(r"min-height:\s*(?:[1-4]\d|5[0-5])px", PHONE)            # 56 미만으로 줄이지 않음
    assert "display: none" not in PHONE and "visibility" not in PHONE

def test_second_button_sits_after_the_table_note_and_is_phone_only():
    assert "body.cmp-ready .vs-result > .cmp-next-end { order: 5;" in PHONE
    assert SEG.count("@media (min-width: 720px) { .cmp-next-end { display: none; } }") == 1   # 한 줄 그대로, 한 번만
    assert DESK.strip() == "@media (min-width: 720px) { .cmp-next-end { display: none; } }"        # 이 블록의 끝까지 이것뿐(다른 화면 규칙을 끼워 넣지 않음)
    # 같은 order 5 인 표 설명(p.center.small, V9-1)보다 DOM 에서 뒤에 와야 설명 → 버튼 순서가 됨
    a = JS.index("scrollHint, wrap, moreBtn, el(\"p\", \"muted center small\"")
    assert JS.index("cards, endNext, ul);", a) > a   # V11-A: 맨 끝에 다음 제안 칸(ul)이 붙음. 표 설명 → 버튼 순서는 그대로

def test_both_buttons_come_from_one_function_so_they_do_the_same_thing():
    assert JS.count("function courseButton(cs) {") == 1
    assert JS.count("courseButton(cs)") >= 3                                       # 정의 1 + 사용 2(맨 위 줄, 표 뒤)
    start = JS.index("function courseButton(cs) {")
    body = JS[start:JS.index("\n  }\n", start)]                                     # 함수 본문만(바로 아래 주석·다음 함수는 제외)
    assert "DJ.addToCourse(withLoc.map(c => c.s))" in body and "withLoc.length < 2" in body
    assert "임장 코스 만들기" in body and body.count("DJ.addToCourse(") == 1
    # 동작(저장 호출·알림 문구)은 이 한 곳에만 있음: 맨 위 줄 만드는 nextStep 안에는 복사본이 없음
    nstart = JS.index("function nextStep(cs) {")
    nxt = JS[nstart:JS.index("\n  }\n", nstart)]
    assert "addToCourse" not in nxt and "courseButton(cs)" in nxt
    assert 'el("button"' not in nxt and "btn primary" not in nxt                  # 버튼을 따로 만드는 복사본도 없음
    assert JS.count("DJ.addToCourse(") == 1                                         # 파일 전체에서도 호출은 한 번

def test_only_a_ready_comparison_gets_the_end_button_and_it_is_empty_when_no_location():
    assert 'el("div", "cmp-next-end"), endBtn = courseButton(cs);' in JS
    assert "if (endBtn) endNext.append(endBtn);" in JS                              # 위치 없는 단지만이면 빈 칸(보이는 것 없음)

def test_toast_and_recent_button_return_to_the_normal_phone_positions():
    assert "body.cmp-ready .toast-zone { bottom: calc(76px + env(safe-area-inset-bottom)); }" in PHONE
    assert "body.cmp-ready .rcd { bottom: calc(80px + env(safe-area-inset-bottom)); }" in PHONE
    assert "body.cmp-ready { padding-bottom: 96px; }" in PHONE and "body.cmp-ready .vs-result { padding-bottom: 0; }" in PHONE

def test_no_motion_or_new_colors_added():
    assert not re.search(r"transition|animation|\d+ms|#[0-9a-fA-F]{3,6}\b", SEG)
