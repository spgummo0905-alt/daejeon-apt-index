"""V6-4 후보 카드 정리(폰): 순서 이동·빼기는 '⋯'를 눌러야 보임. 기능·저장은 그대로, 데스크톱은 변화 없음, 겹침 없음(영역 명시), 터치 44px."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
PJ = (R / "static/projects.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V6-4 후보 카드 정리"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]          # 뒤에 이어지는 다른 단계 블록은 읽지 않음
DESK = B[:B.index("@media (max-width: 720px)")]
PHONE = B[B.index("@media (max-width: 720px)"):]

def test_more_button_toggles_open_class_and_keeps_all_original_controls():
    seg = PJ[PJ.index('const more = el("button", "btn ghost sm pj-more-b", "⋯")'):PJ.index("wrap.append(more);")]
    assert 'wrap.classList.toggle("pj-tools-open")' in seg and 'setAttribute("aria-expanded"' in seg and "순서 바꾸기·빼기 열기" in seg
    for keep in ('const grab = el("button", "pj-mvb pj-grab", "≡")', '[["↑", -1, "위로"], ["↓", 1, "아래로"]]', 'const remove = el("button", "btn ghost sm pj-remove", "빼기")',
                 'mutate({ slugs: a })', 'mutate({ slugs: current.slugs.filter(x => x !== s) })', "dragReorder(e, wrap, idx, cards)"):
        assert keep in PJ, keep                                   # 순서 이동·빼기 코드는 한 줄도 안 바뀜(숨겼다 펼치기만)

def test_desktop_unchanged_only_hides_the_new_button():
    assert DESK.strip().splitlines()[-1].strip() == ".pj-more-b { display: none; }"
    assert "pj-mv" not in DESK and "pj-remove" not in DESK        # 데스크톱은 순서 이동·빼기를 그대로 보임

def test_phone_hides_tools_until_opened_and_shows_them_when_open():
    assert ".pj-candidate:not(.pj-tools-open) > .pj-mv, .pj-candidate:not(.pj-tools-open) > .pj-remove { display: none; }" in PHONE
    assert ".pj-candidate.pj-tools-open > .pj-mv { grid-area: mv;" in PHONE and ".pj-candidate.pj-tools-open > .pj-remove { grid-area: rm;" in PHONE

def test_no_overlap_every_item_has_its_own_grid_area_and_more_button_escapes_old_rule():
    assert '"chk main main" "chk state state" "pick pick pick" "btn btn more" "note note note" "mv mv mv" "rm rm rm"' in PHONE
    assert ".pj-candidate > .btn.pj-more-b { display: inline-flex; grid-area: more !important;" in PHONE     # 예전 '.btn:not(.pj-remove) → btn 영역' 규칙에 안 잡힘
    assert "grid-area: btn; justify-self: start; margin-top: 0 !important;" in PHONE

def test_tap_size_and_font_and_no_new_motion():
    more = [l for l in PHONE.split("\n") if "pj-more-b { display: inline-flex" in l][0]
    assert "min-width: 44px" in more and "min-height: 44px" in more and "width: 56px" in more          # ⋯ 버튼 자체의 터치 영역
    assert not re.search(r"font-size:\s*1[0-3]px|font-size:\s*\d(px)", B)
    assert not re.search(r"\d+ms|transition|animation", B)
    assert ".pj-candidate > .pj-note { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 14px; }" in PHONE     # 메모 한 줄(전체는 현장 체크 안에 그대로)

def test_selected_and_dragging_behaviour_untouched():
    assert ".pj-grab { cursor: grab; touch-action: none; }" in CSS and ".pj-dragging {" in CSS
