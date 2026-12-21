"""V7-6 이 집으로 정했어요: 마음에 든 곳 카드 안 작은 글자 줄만, 큰 버튼에는 안 올림, 저장 확인 뒤에만 도장, 꼬리 규칙은 표시가 있을 때만, 이유·판단 말 없음."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
PJ = (R / "static/projects.js").read_text(encoding="utf8")
FL = (R / "static/project-flow.js").read_text(encoding="utf8")
HT = (R / "templates/projects.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-6 이 집으로 정했어요"):CSS.index("/* V11-A") if "/* V11-A" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖

def test_decide_button_only_in_card_under_like_and_saves_before_stamp():
    s = PJ[PJ.index("const decideRow = el("):PJ.index("row.append(lab, btns, note, decideRow)")]
    assert 'cur !== "like" && d !== slug' in s                                  # 마음에 든 곳(또는 이미 정한 곳)에서만 보임
    assert s.index("if (!DJProjectPicks.decide(current.id, slug))") < s.index("render();")   # 저장 확인 뒤에만 도장
    assert "저장하지 못했어요. 다시 눌러 주세요." in s
    assert "이유" not in s and "왜" not in s                                     # 이유를 묻지 않음

def test_top_line_only_when_decided_and_can_be_undone():
    s = PJ[PJ.index("const dec = find(\"[data-pj-decided]\")"):PJ.index("const line = find(\"[data-pj-line]\")")]
    assert "dec.hidden = !c || current.archived" in s
    assert 'DJProjectPicks.decide(current.id, "")' in s and "바꾸기" in s
    assert "data-pj-decided hidden" in HT                                        # 처음엔 숨김

def test_tail_rules_exact_and_only_when_marks_exist():
    seg = FL[FL.index("V7-6 꼬리 규칙"):FL.index('return { id: "organize"')]
    assert "like >= 2" in seg and "마음에 든 ${like}곳 나란히 보기" in seg
    assert "like === 1" in seg and "한 장으로 정리하기" in seg
    assert "more >= 2" in seg and "더 볼 ${more}곳 나란히 보기" in seg
    assert "fold === order.length" in seg and "후보 더 찾기" in seg
    assert seg.index("like >= 2") < seg.index("like === 1") < seg.index("more >= 2")
    # 표시가 없으면 마지막 줄(정리하기) 그대로
    assert FL.count('id: "organize", label: `다녀온 ${went}곳 정리하기`') == 1

def test_compare_tail_buttons_open_only_marked_places_and_no_new_pressure_words():
    assert 'pickAndOpen("compare", "like")' in PJ and 'pickAndOpen("compare", "more")' in PJ
    assert "DJProjectPicks.get(current.id, s) === only" in PJ
    for bad in ("아직", "남은", "서두", "마감", "놓치", "추천", "탈락"):
        assert bad not in FL[FL.index("V7-6 꼬리 규칙"):FL.index('return { id: "organize"')], bad

def test_css_sizes_no_motion_and_stamp_is_text_not_color_only():
    for sel in (".pj-decide-b", ".pj-decided-b"):                              # 두 버튼 모두 각각 44px 이상
        rule = re.search(re.escape(sel) + r" \{[^}]*\}", B).group(0)
        assert re.search(r"min-height:\s*44px", rule), sel
    assert re.search(r"\.pj-stamp \{[^}]*min-height:\s*32px", B)
    assert not re.search(r"font-size:\s*1[0-3]px", B) and not re.search(r"\d+ms|transition|animation|confetti", B)
    assert "border: 2px solid var(--navy)" in B                                  # 도장은 글자 + 테두리(색만으로 구분 안 함)
