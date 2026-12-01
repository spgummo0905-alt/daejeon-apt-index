"""V7-5 비교 화면의 내 표시: 프로젝트 안에서 열었을 때만, 다녀온 곳과 이미 표시한 곳만, 목록·현장 완료 카드와 같은 기록(pick:<프로젝트>).
저장 확인 뒤에만 채움, 앱은 판단하지 않음(우열 낱말 없음), 비교 표 계산·공유는 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CJ = (R / "static/compare.js").read_text(encoding="utf8")
HT = (R / "templates/compare.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-5 비교 화면의 내 표시"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
SEG = CJ[CJ.index("function picksPanel(cs) {"):CJ.index("  function render(d) {")]

def test_scripts_load_before_compare_js_in_dependency_order():
    order = [HT.index("static/" + f) for f in ("project-store.js", "visit-log.js", "project-picks.js", "project-flow.js", "compare.js")]
    assert order == sorted(order)

def test_panel_only_inside_a_project_and_only_for_its_visited_or_already_marked_candidates():
    assert "window.DJWorkspaceEmbed && window.DJWorkspaceEmbed.projectId" in SEG and "if (!pid || !P" in SEG
    assert "pr.slugs.includes(c.s)" in SEG                                       # 그 프로젝트의 후보만
    assert "DJProjectFlow.visited(" in SEG                                       # 다녀옴 판단은 하나의 기준(V6-1)
    assert "went.has(c.s) || P.get(pid, c.s)" in SEG and "if (!rows.length) return null;" in SEG

def test_saves_to_same_record_and_fills_only_after_save_confirmed_and_can_clear():
    c = SEG[SEG.index('b.addEventListener("click"'):]
    assert c.index("if (!P.set(pid, c.s, next))") < c.index("paint(true)")
    assert "저장하지 못했어요. 다시 눌러 주세요." in c and 'P.get(pid, c.s) === st ? "" : st' in c

def test_table_header_shows_mark_as_text_and_table_math_untouched():
    assert 'el("small", "cmp-mark"' in CJ and "DJProjectPicks.LABEL[" in CJ
    assert 'picksPanel(cs) || ""' in CJ
    assert 'const counted = (name, better) => better && name !== "84㎡ 기준 가격"' in CJ       # 항목별 세기 규칙 그대로
    assert "verdict.hidden = true;" in CJ                                         # 우열 문장은 계속 숨김

def test_no_judgement_words_and_no_extra_storage_in_panel():
    for bad in ("추천", "탈락", "유력", "우수", "좋아요", "건너뛰기", "나중에"):
        assert bad not in SEG, bad
    assert "localStorage" not in SEG and "DJ.save" not in SEG                    # 저장은 DJProjectPicks.set 한 곳으로만

def test_css_size_font_no_motion_and_empty_hidden():
    assert "min-height: 52px" in B and ".cmp-pick-m:empty { display: none; }" in B and ".cmp-mark:empty { display: none; }" in B
    assert not re.search(r"font-size:\s*1[0-3]px", B) and not re.search(r"\d+ms|transition|animation", B)
    assert "grid-template-columns: repeat(3, minmax(0, 1fr))" in B and "border: 1.5px solid color-mix(in srgb, var(--text) 30%, transparent)" in B
