"""V6-3 내 표시: 다녀온 후보 카드에만 글자 버튼 세 개. 저장 확인 뒤에만 채워짐, 접어 둔 곳은 사라지지 않음, 판단 낱말 없음, 기존 저장 형식 불변."""
import pathlib, re
R = pathlib.Path(__file__).resolve().parent.parent
PJ = (R / "static/projects.js").read_text(encoding="utf8")
PK = (R / "static/project-picks.js").read_text(encoding="utf8")
HTML = (R / "templates/projects.html").read_text(encoding="utf8")
CSS = (R / "static/style.css").read_text(encoding="utf8")
SW = (R / "static/sw.js").read_text(encoding="utf8")
STORE = (R / "static/project-store.js").read_text(encoding="utf8")
SYNC = (R / "static/sync.js").read_text(encoding="utf8")
B = CSS[CSS.index("/* V6-3 내 표시"):]
_n = B.find("\n/* ", 5)
if _n > 0:
    B = B[:_n]          # 뒤에 이어지는 다른 단계 블록은 읽지 않음

def test_buttons_only_on_visited_cards_and_wording_is_plain_and_not_judging():
    assert "if (went1 || DJProjectPicks.get(current.id, s)) wrap.append(pickRow(s, c.n));" in PJ     # 다녀온 곳 + 이미 표시를 남긴 곳(되돌릴 길). 표시 없는 안 가 본 곳은 그대로
    assert 'LABEL = { like: "마음에 들어요", more: "더 볼래요", fold: "접어 둘게요" }' in PK
    text = PK + PJ[PJ.index("function pickRow("):PJ.index("const wrap_ =")] + HTML[HTML.index("data-pj-pick-hint"):HTML.index("data-pj-pick-hint") + 160]
    assert not re.search(r"탈락|유력|보류|추천|최고|꼭 |결정하세요|미정", text)

def test_fill_only_after_confirmed_save_and_failure_message_and_toggle_off():
    seg = PJ[PJ.index("function pickRow("):PJ.index("const wrap_ =")]
    assert 'const next = DJProjectPicks.get(current.id, slug) === st ? "" : st;' in seg            # 같은 버튼 다시 누르면 풀림
    assert seg.index("if (!DJProjectPicks.set(") < seg.index("paint(true);")                         # 저장 확인 뒤에만
    assert "저장하지 못했어요. 다시 눌러 주세요." in seg and "return; }" in seg
    assert "aria-pressed" in seg and "setAttribute(\"aria-label\"" in seg

def test_folded_card_stays_visible_dimmed_with_text_and_restore_path():
    assert "접어 뒀어요 · 기록과 사진은 그대로 있어요. 다시 누르면 돌아와요." in PJ
    assert ".pj-is-fold { opacity: .72; background: var(--chip); }" in B
    assert "display: none" not in B.replace(".pj-pick-n:empty { display: none; }", "").replace(".pj-pick-hint[hidden] { display: none; }", "")   # 접어 둔 후보를 숨기는 규칙 없음
    assert '.pj-pick-btn.on::before { content: "✓"; position: absolute;' in B and "word-break: keep-all" in B      # ✓는 글자 흐름 밖(높이가 안 변함)                                       # 색 말고 글자(✓)로도 구분

def test_first_hint_only_when_visited_and_no_mark_ever_and_hidden_after_first_mark():
    assert "hint.hidden = !(ws.size && !DJProjectPicks.any() && !current.archived);" in PJ
    assert 'const hint = find("[data-pj-pick-hint]"); if (hint) hint.hidden = true;' in PJ
    assert "마음 가는 대로 눌러 두세요. 언제든 바꿀 수 있어요." in HTML

def test_summary_only_counts_and_added_to_candidates_fold():
    assert 'put("cands", n ? `${n}곳 · 다녀온 ${went}곳${pk ? " · " + pk : ""}` : "아직 담은 후보가 없어요");' in PJ
    assert "마음에 든 곳 ${g.like.length}" in PK and "접어 둔 곳 ${g.fold.length}" in PK and "더 볼 곳 ${g.more.length}" in PK

def test_size_font_motion_rules():
    assert "min-height: 52px" in B and "font-size: 14px" in B
    assert not re.search(r"font-size:\s*1[01]px|font-size:\s*\d(px)", B)
    assert set(re.findall(r"\d+ms", B)) == {"120ms"}
    assert "@media (prefers-reduced-motion: reduce) { .pj-pick-btn { transition: none; } }" in B

def test_script_loaded_before_projects_js_and_cached_offline():
    assert HTML.index("static/project-picks.js") < HTML.index("static/projects.js")
    assert '"static/project-picks.js?v=" + VERSION' in SW

def test_existing_storage_shapes_untouched_and_picks_are_a_separate_record():
    assert 'const KNOWN = new Set(["version", "id", "name", "goal", "region", "slugs", "archived", "created", "updated", "planned"]);' in STORE
    assert 'PREFIX = "pick:"' in PK and "DJ.save(PREFIX + pid" in PK
    assert "slugs:" not in PK and "DJProjects" not in PK and "project:" not in PK        # 후보 목록·프로젝트 기록을 쓰지 않음(받은 목록을 읽어 세기만)
    assert 'joiner = k => JOIN[k] || (k.startsWith("visit:") ? [isObj, R.mergeVisit] : k.startsWith("pick:") ? [isObj, R.mergePicks] : null)' in SYNC
    assert 'startsWith(DJ.records.key("pick:"))' in PJ                                              # 다른 기기에서 바뀐 표시도 화면에 반영
