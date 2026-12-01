"""V7-4 느린 망에서 늦게 채워지는 칸의 자리를 미리 잡음(폰만): 홈 내 조건 카드(363+255px), 찾기 빠른 찾기(790px).
데이터가 안 와도 자리 표시가 남지 않게 모든 길에서 치움. 움직임·반짝임 없음, 저장·계산 불변."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
IDX = (R / "templates/index.html").read_text(encoding="utf8")
JS = (R / "static/home-cond.js").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-4 느린 망에서"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_home_has_aria_hidden_placeholder_right_after_the_cond_box():
    assert re.search(r'<section class="hc-cond" data-hc-cond[^>]*hidden></section>\s*\n\s*<div class="hc-skel" data-hc-skel aria-hidden="true"></div>', IDX)

def test_placeholder_is_removed_on_every_path_so_it_never_stays_if_data_fails():
    assert "const skel = document.querySelector(\"[data-hc-skel]\"), unskel = () => { if (skel) skel.remove(); };" in JS
    assert "if (!DJ || !box || !DJ.cond) { unskel(); return; }" in JS            # 필요한 도구가 없을 때
    assert "if (!cond || !all.length) { unskel(); return; }" in JS               # 조건 계산 실패·단지 0
    assert "box.append(two); box.hidden = false; unskel();" in JS                # 카드가 들어가는 순간
    assert "}).catch(unskel);" in JS                                             # 데이터를 못 받았을 때

def test_css_only_on_phone_and_only_two_blocks_and_one_finder_rule():
    assert ".hc-skel { display: none; }" in B
    phone = B[B.index("@media (max-width: 720px) {"):]
    assert 'body[data-page="index"] .hc-skel { display: block; margin-top: 14px; }' in phone
    assert "height: 363px" in phone and "height: 255px" in phone
    assert 'body[data-page="finder"] .sv-quick:empty { min-height: 790px; }' in phone      # 채워지면 :empty 가 풀려 자리표시도 사라짐

def test_no_motion_or_small_text_in_block():
    assert not re.search(r"animation|transition|@keyframes|shimmer|\d+ms", B)
    assert not re.search(r"font-size", B)

def test_home_cond_still_reads_only_no_new_storage():
    assert "DJ.save" not in JS and "localStorage" not in JS and "sessionStorage" not in JS
