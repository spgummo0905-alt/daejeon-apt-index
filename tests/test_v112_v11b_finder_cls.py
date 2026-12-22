"""V11-B: 조건을 주소로 들고 온 사람(검색창·공유·지역 바꾸기 링크)의 찾기 화면 밀림 수정.
전에는 자료가 도착한 순간 '더 자세한 조건' 상자가 56px→1257px 로 한꺼번에 펼쳐져 아래 결과가 1260px 밀렸음(화면 밀림 0.9)."""
import pathlib

R = pathlib.Path(__file__).resolve().parent.parent
JS = (R / "static/finder.js").read_text(encoding="utf8")
LINE = "if (adv && !fromSearch && ADV.some(id => STEPS[idx(id)].on())) adv.open = true;"


def test_url_conditions_do_not_auto_open_the_advanced_box_but_saved_ones_still_do():
    assert JS.count(LINE) == 1
    i = JS.index(LINE)
    assert JS.rindex("const fromSearch = fromUrl();", 0, i) < i          # fromSearch 를 먼저 구한 뒤에 판단
    assert JS.index("changed();", i) > i                                   # 그려지기 전에 결정
    assert "if (adv && ADV.includes(step)) adv.open = true; render();" in JS or "if (adv && ADV.includes(step)) adv.open = true;" in JS   # 칩을 누르면 그 질문이 펼쳐지는 길은 그대로


def test_chip_path_and_closed_box_still_reach_the_question():
    assert "if (adv && ADV.includes(step)) adv.open = true;" in JS          # 결과 위 조건 칩 → 해당 질문 펼침
    assert "const advBox = q.closest(\"details\"); if (advBox) advBox.open = true;" in JS


def test_still_jumps_to_results_for_url_conditions():
    assert 'if (fromSearch) document.getElementById("results").scrollIntoView();' in JS
