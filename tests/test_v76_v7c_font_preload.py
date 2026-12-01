"""V7-3 글꼴 미리받기(<link rel=preload>)를 두지 않음: 140KB 글꼴이 화면을 그리는 스타일 파일과 같은 시간에 받아져 첫 글자가 늦어졌음.
글꼴 자체(font-face, font-display: swap)와 스타일 파일의 화면 막기는 그대로."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
BASE = (R / "templates/base.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
HEAD = re.sub(r"\{#.*?#\}", "", BASE, flags=re.S)         # 설명 주석은 빼고 실제 태그만

def test_no_font_preload_tag_in_head():
    assert not re.search(r'<link[^>]*rel="preload"[^>]*as="font"', HEAD)
    assert "pv-a.woff2" not in HEAD and "pv-b.woff2" not in HEAD

def test_fonts_still_load_through_font_face_with_swap():
    faces = re.findall(r"@font-face\{[^}]*\}", CSS[:CSS.index("}", CSS.index("pv-a.woff2")) + 1])
    assert len(faces) == 2 and all("font-display:swap" in f for f in faces)
    assert "fonts/pv-a.woff2" in CSS and "fonts/pv-b.woff2" in CSS

def test_stylesheet_is_still_a_normal_blocking_link_before_scripts():
    i = HEAD.index('<link rel="stylesheet" href="{{ root }}static/style.css')
    assert "async" not in HEAD[i:HEAD.index(">", i)] and "media=" not in HEAD[i:HEAD.index(">", i)]
