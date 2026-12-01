"""V7-9 비교·MY 첫 화면 밀림 줄이기: 주소에 단지가 2곳 이상이면 비교 준비 모양과 결과 자리를 미리 잡고(자료가 안 와도 8초 뒤 거둠),
MY는 저장된 기록이 하나도 없으면 숫자 세 칸을 처음부터 접어 둠. 저장 형식·계산은 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CT = (R / "templates/compare.html").read_text(encoding="utf8")
MT = (R / "templates/my.html").read_text(encoding="utf8")
CJ = (R / "static/compare.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-9 비교"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]
CS = CT[CT.index("{# V7-9"):CT.index('<section class="page-hero lean">')]
MS = MT[MT.index("{# V7-9"):MT.index("{# 내 카드첩(C4)")]

def test_compare_precomputes_picked_count_exactly_like_compare_js_and_marks_ready_only_for_two_or_more():
    # compare.js 와 같은 파싱(s 또는 a,b / 중복 제거 / 최대 4곳)
    assert 'q.get("s")||[q.get("a"),q.get("b")].filter(Boolean).join(",")' in CS
    assert "r.indexOf(s)===i" in CS and ".slice(0,4)" in CS
    assert "u.length>=2" in CS and 'classList.add("cmp-ready")' in CS and 'classList.add("cmp-wait")' in CS
    assert 'const rawPicked = (params.get("s") || [params.get("a"), params.get("b")].filter(Boolean).join(",")).split(",").filter(Boolean);' in CJ and "const MAX = 4" in CJ

def test_compare_wait_is_removed_on_first_render_and_by_timeout_so_it_cannot_stick():
    assert "setTimeout(function(){document.documentElement.classList.remove(\"cmp-wait\")},8000)" in CS
    seg = CJ[CJ.index("  function render(d) {"):]
    assert seg.index('classList.remove("cmp-wait")') < seg.index("nextStep(cs)")

def test_compare_placeholder_css_is_phone_only_and_hides_the_wrong_hint_but_keeps_the_space():
    assert "@media (max-width: 719px)" in B
    assert ".cmp-wait .vs-result { min-height: 130vh; }" in B
    assert ".cmp-wait .vs-result > p.muted { visibility: hidden; }" in B
    assert not re.search(r"display:\s*none|transition|animation|\d+ms|font-size", B)

def test_my_collapses_empty_stats_before_first_paint_only_when_nothing_is_saved():
    assert "data-my-stats" in MS and 'classList.add("none")' in MS
    assert 'p+"favs"' in MS and "Array.isArray(f)&&f.length>0" in MS            # 관심 단지가 있으면 접지 않음
    assert "/^(course|visit:|visitlog:)/" in MS                                  # 임장 코스·방문 기록이 있어도 접지 않음
    assert 'JSON.parse(localStorage.getItem("djdex-auth")||"null")' in MS       # 로그인 정보를 앱과 같은 키로 읽음
    assert 'a&&a.user?"djdex@"+a.user.id+":":"djdex:"' in MS                    # 계정별 저장 구역을 같은 방식으로 읽음
    assert "my-stats.none { display: none; }" in CSS                              # 접는 규칙은 기존 것을 그대로 사용

def test_my_script_reads_only_and_never_writes_storage():
    assert "setItem" not in MS and "removeItem" not in MS
    assert "setItem" not in CS and "removeItem" not in CS
