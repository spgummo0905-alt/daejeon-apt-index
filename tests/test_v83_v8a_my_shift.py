"""V8-1 MY 화면 밀림: 보이지 않을 칸을 첫 그림 전에 가림, 관심 단지가 있으면 '다음 행동' 띠 자리를 미리 잡음, 관심이 없을 때 빈 안내 카드 높이를 실제 값으로 잡음.
모두 저장 값을 읽기만 하고 쓰지 않으며, my.js 가 뜨면 정확한 값으로 넘겨받고 8초 안전장치로 풀림."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
MT = (R / "templates/my.html").read_text(encoding="utf8")
MJ = (R / "static/my.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V8-1 MY 세 칸 탭"):]
PRE = MT[MT.index("{# V8-1 세 칸 탭"):MT.index("{# 숫자 세 칸")] if "{# 숫자 세 칸" in MT else MT[MT.index("{# V8-1 세 칸 탭"):MT.index("{# V8-1 저장된")]
NXT = MT[MT.index("{# V8-1 저장된"):MT.index("{# 내 카드첩(C4)")]

def test_hidden_tabs_are_hidden_before_first_paint_and_hash_links_are_left_to_my_js():
    assert "if(!location.hash)" in PRE                                          # 주소에 #칸 이 있으면 my.js 가 처리
    assert 'sessionStorage.getItem("my-seg")' in PRE and 'g!=="visit"&&g!=="more"' in PRE   # 저장된 칸, 아니면 관심 칸
    assert 'setAttribute("data-mg-pre",g)' in PRE
    assert 'setTimeout(function(){mgH.removeAttribute("data-mg-pre")},8000)' in PRE   # 스크립트가 안 떠도 풀림
    # 이 스크립트의 var 는 문서 전체에서 공유됨(일반 script 라서). 아래 스크립트가 같은 이름 h 를 다른 값(참/거짓)으로 덮어쓰면 8초 뒤 h.removeAttribute 가 터지므로 이름을 따로 씀
    assert "var h=" not in PRE and "var mgH=document.documentElement" in PRE

def test_my_js_takes_over_on_first_show_and_uses_same_key_and_group_names():
    seg = MJ[MJ.index("  function show(g) {"):MJ.index("DJ.myShow = show;")]
    assert 'removeAttribute("data-mg-pre")' in seg and seg.index("removeAttribute") < seg.index("classList.toggle(\"mg-off\"")
    assert 'const KEY = "my-seg", GROUPS = ["favs", "visit", "more"];' in MJ

def test_pre_hide_css_matches_mg_off_look_for_all_three_groups_and_only_hides():
    for g in ("favs", "visit", "more"):
        assert f'html[data-mg-pre="{g}"] [data-mg]:not([data-mg="{g}"])' in B
    assert "{ display: none !important; }" in B
    assert ".mg-off { display: none !important; }" in CSS
    assert not re.search(r"font-size|min-height|transition|animation|\d+ms", B.split("V8-1 관심 단지가")[0])

def test_next_row_slot_reserved_only_when_favs_saved_and_released_by_my_js_and_timeout():
    assert 'Array.isArray(f2)&&f2.length' in NXT and 'classList.add("my-next-wait")' in NXT
    assert 'JSON.parse(localStorage.getItem("djdex-auth")||"null")' in NXT          # 계정별 저장 구역을 앱과 같은 방식으로
    assert 'a2&&a2.user?"djdex@"+a2.user.id+":":"djdex:"' in NXT
    assert 'setTimeout(function(){h2.classList.remove("my-next-wait")},8000)' in NXT
    assert 'document.documentElement.classList.remove("my-next-wait")' in MJ
    assert MJ.index('classList.remove("my-next-wait")') < MJ.index("if (nx) {")

def test_slot_css_beats_global_hidden_rule_and_is_phone_only_and_invisible():
    assert ".my-next-wait .my-next[hidden] { display: block !important; visibility: hidden; min-height: 72px; }" in B
    assert "[hidden] { display: none !important" in CSS or "[hidden]{display:none!important" in CSS.replace(" ", "")   # 전체 규칙이 !important 라서 같은 !important 필요
    assert "@media (max-width: 719px)" in B.split("V8-1 관심 단지가 저장")[1]

def test_empty_state_slot_uses_measured_heights_and_old_base_rule_is_kept():
    assert "@media (max-width: 719px) { #favs.fav-wait0 { min-height: 268px; } }" in B
    assert "@media (max-width: 340px) { #favs.fav-wait0 { min-height: 293px; } }" in B
    assert "#favs.fav-wait0 { min-height: 158px; }" in CSS                            # 기존 시험이 지키는 기본 규칙은 그대로

def test_nothing_is_written_to_storage():
    for s in (PRE, NXT):
        assert "setItem" not in s.replace('sessionStorage.setItem("dj-intro"', "") and "removeItem" not in s
