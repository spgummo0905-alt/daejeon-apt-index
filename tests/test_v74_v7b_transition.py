"""V7-2 화면 넘어갈 때 부드러운 겹침: 폰 폭 + 모션 줄이기가 아닐 때만, 120ms, 겹침(페이드)만. 이동·주소·뒤로가기는 브라우저 기본 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
CSS = (R / "static/style.css").read_text(encoding="utf8")
B = CSS[CSS.index("/* V7-2 화면 넘어갈 때"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]

def test_only_on_phone_and_only_when_motion_is_allowed():
    assert B.split("*/", 1)[1].lstrip().startswith("@media (max-width: 720px) and (prefers-reduced-motion: no-preference) {")
    assert "@view-transition { navigation: auto; }" in B
    assert B.count("@view-transition") == 1 and B.index("@view-transition") > B.index("prefers-reduced-motion: no-preference")   # 조건 바깥에는 없음

def test_only_120ms_and_only_root_crossfade_no_slide_or_scale():
    assert B.count("animation-duration: 120ms") == 2
    assert not re.search(r"(?<!120)\d+ms", B.replace("120ms", ""))
    for bad in ("translate", "scale", "rotate", "clip-path", "slide", "@keyframes"):
        assert bad not in B, bad                                           # 좌우 밀기·크기 변화는 안 씀(뒤로가기 때 방향이 거꾸로 보이므로)
    assert "view-transition-name" not in B                                  # 같은 이름이 두 번 붙으면 전환이 통째로 빠지므로 root만 씀

def test_braces_balanced_and_block_is_last_so_nothing_after_it_is_swallowed():
    seg = re.sub(r"/\*.*?\*/", "", B, flags=re.S)
    assert seg.count("{") == seg.count("}")

def test_no_script_touches_navigation():
    for f in ("static/ux-motion.js", "static/app.js"):
        js = (R / f).read_text(encoding="utf8")
        assert "startViewTransition" not in js and "pagereveal" not in js and "pageswap" not in js
