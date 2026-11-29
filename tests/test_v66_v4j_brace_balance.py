"""CSS 중괄호 균형(V3 이후 구간): 파일 끝이 0으로 닫히고, V3·V4 블록이 항상 최상위(깊이 0)에서 시작해야 함.
충돌을 풀다 닫는 괄호 하나가 사라지면 뒤 블록이 앞 미디어 블록 안으로 들어가 '어두운 설정에서만' 적용되던 사고를 막음."""
import pathlib, re
CSS = (pathlib.Path(__file__).resolve().parent.parent / "static/style.css").read_text(encoding="utf8")

def _strip(x):
    x = re.sub(r"/\*.*?\*/", "", x, flags=re.S)
    x = re.sub(r'"(?:\\.|[^"\\\n])*"', '""', x)
    return re.sub(r"'(?:\\.|[^'\\\n])*'", "''", x)

BASE = CSS.index("/* V3-1 ")

def _depth_before(pos):
    seg = _strip(CSS[BASE:pos])
    return seg.count("{") - seg.count("}")

def test_v3_and_later_part_closes_to_zero():
    assert _depth_before(len(CSS)) == 0

def test_every_v3_v4_block_starts_at_top_level():
    marks = [m for m in re.finditer(r"/\* (V[34]-\d+) ", CSS) if m.start() >= BASE]
    assert len(marks) >= 19
    for m in marks:
        assert _depth_before(m.start()) == 0, m.group(1)
