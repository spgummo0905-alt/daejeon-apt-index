"""V6-5 현장 완료 카드의 내 표시(프로젝트 안에서만) + 완료 때 안내가 둘 뜨던 것 정리 + 접어 둔 카드의 되돌리기 길.
앱은 판단하지 않고, 안 눌러도 아무 일 없음(건너뛰기·나중에 버튼 없음), 저장 확인 뒤에만 채움, 같은 기록(pick:<프로젝트>)에 저장."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
F = (R / "static/field.js").read_text(encoding="utf8")
PJ = (R / "static/projects.js").read_text(encoding="utf8")
APT = (R / "templates/apt.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V6-5 현장 완료 카드"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]          # 뒤에 이어지는 다른 단계 블록은 읽지 않음
SEG = F[F.index("// V6-5 내 표시 세 버튼"):F.index("const showDone = () => {")]

def test_done_card_shows_pick_row_only_inside_a_project_that_contains_this_complex():
    assert "const pid = window.DJWorkspaceEmbed?.projectId, P = window.DJProjectPicks;" in SEG and "if (!pid || !P) return null;" in SEG
    assert "pr.slugs.includes(slug)" in SEG and "row.hidden = !inProject()" in SEG                 # 어느 프로젝트의 표시인지 모르면 안 보임
    assert "if (picks) picks.show();" in F[F.index("const showDone = () => {"):]

def test_saves_to_same_record_and_fills_only_after_save_confirmed():
    c = SEG[SEG.index('b.addEventListener("click"'):]
    assert "P.set(pid, slug, next)" in c and c.index("if (!P.set(") < c.index("paint(true)")
    assert "저장하지 못했어요. 다시 눌러 주세요." in c
    assert 'P.get(pid, slug) === st ? "" : st' in c                                                # 다시 누르면 풀림

def test_no_skip_or_later_button_and_no_judgement_words():
    for bad in ("건너뛰기", "나중에", "추천", "탈락", "유력", "우수", "좋아요"):
        assert bad not in SEG, bad
    assert 'const lab = el("span", "fm-pick-t", "내 표시")'.replace("const ", "") in SEG or "fm-pick-t" in SEG

def test_done_card_order_big_button_first_then_picks_then_small_cards_button():
    assert "done.append(doneIc, doneT, doneS, doneL, doneGo);\n    if (picks) done.append(picks.row);\n    done.append(doneCards);" in F

def test_no_second_announcement_when_done_card_is_showing():
    seg = F[F.index("function nextAfterVisit() {"):F.index("// 5. 메모와")]
    assert seg.index('document.querySelector(".fm-done:not([hidden])")) return;') < seg.index("DJ.data()")
    assert "if (!was) nextAfterVisit();" in F                                                      # 호출 자체는 남김(기존 약속)

def test_field_page_loads_picks_helper_before_flow_and_service_worker_caches_it():
    assert APT.index("static/project-picks.js") < APT.index("static/project-flow.js")
    assert "static/project-picks.js" in (R / "static/sw.js").read_text(encoding="utf8")

def test_folded_card_keeps_button_row_even_if_visited_flag_is_cleared():
    assert "if (went1 || DJProjectPicks.get(current.id, s)) wrap.append(pickRow(s, c.n));" in PJ     # 접어 둔 뒤 '다녀왔어요'를 꺼도 되돌릴 길

def test_css_size_font_motion_and_hidden():
    assert "min-height: 52px" in B and ".fm-pick[hidden] { display: none; }" in B
    assert not re.search(r"font-size:\s*1[0-3]px", B) and not re.search(r"\d+ms|transition|animation", B)
    assert "grid-template-columns: repeat(3, minmax(0, 1fr))" in B and ".fm-pick-btn.on::before" in B
    assert "border: 1.5px solid color-mix(in srgb, var(--text) 30%, transparent)" in B                # 테두리가 사진에서 보이게(연하면 버튼으로 안 읽힘)
