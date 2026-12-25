"""V19-② 담기 반응: 실제로 담긴 순간에만 톡 튀고(실패·빼기·로그인 안내·100곳 초과는 반응 없음), 300ms·사이트 공통 곡선."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
APP, HC, MAP, CSS = rd("static/app.js"), rd("static/housecard.js"), rd("static/map.js"), rd("static/style.css")
BLK = CSS[CSS.index("/* V19 담기 반응"):]


def test_pop_helper_respects_reduced_motion_and_restarts_the_animation():
    h = APP[APP.index("DJ.popOnce = function"):APP.index("DJ.toggleFav = function")]
    assert "if (DJ.calm || !el) return;" in h
    assert 'el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");' in h


def test_every_fav_button_pops_only_when_it_was_really_added():
    assert "const was = DJ.isFav(c.s), now = DJ.toggleFav(c.s); paint();\n        if (now && !was) DJ.popOnce(b);" in APP      # 목록 카드 별
    assert "if (now && !was) DJ.popOnce(b);" in HC                                                                                 # 찾기 결과 별
    assert "if (now && !was) DJ.popOnce(b);" in MAP                                                                                # 지도 시트
    assert "if (added) DJ.popOnce(fav);" in APP                                                                                    # 단지 상세
    for src in (APP, HC, MAP):
        assert 'if (!DJ.calm) { b.classList.remove("pop")' not in src                                                              # 무조건 터지던 옛 코드 없음


def test_course_check_pops_only_after_the_state_is_confirmed():
    assert 'if (!was) setTimeout(() => { if (base.getAttribute("aria-pressed") === "true") btns.forEach(x => DJ.popOnce(x.querySelector(".apt-cta-plus"))); }, 70);' in APP


def test_css_300ms_site_curve_transform_only_and_reduced_motion_off():
    assert "@keyframes fav-pop { 0% { transform: scale(1); } 40% { transform: scale(1.22); } 100% { transform: scale(1); } }" in BLK
    assert ".icon-btn.pop, .gfav.pop, .btn[data-sh-fav].pop, .apt-cta-plus.pop { animation: fav-pop 300ms var(--ease-out); }" in BLK
    assert ".apt-cta-plus { display: inline-block; }" in BLK
    assert "@media (prefers-reduced-motion: reduce) { .icon-btn.pop, .gfav.pop, .btn[data-sh-fav].pop, .apt-cta-plus.pop { animation: none; } }" in BLK
    code = re.sub(r"/\*.*?\*/", "", BLK, flags=re.S)
    assert "--ease-spring" not in code and "420ms" not in code


def test_state_text_and_aria_updates_are_untouched():
    assert '`${c.n} 관심 단지에서 빼기` : `${c.n} 관심 단지에 담기`' in APP and '`${c.n} 관심 단지에서 빼기` : `${c.n} 관심 단지에 담기`' in HC
    assert 'b.textContent = on ? "후보에 담았어요 ✓" : "후보에 담기"' in MAP
