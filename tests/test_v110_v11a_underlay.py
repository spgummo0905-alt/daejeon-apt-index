"""V11-A 언더레이(다음 제안 카드): 비교 결과·찾기 결과·현장 기록 저장 뒤의 본문 맨 끝에 깔려 있다가 스크롤로 드러남.
팝업이 아니고, 무시하고 떠나도 방해가 없고, 닫으면 같은 제안이 다시 안 뜨며, 실제 링크(a)이고, 저장·계산·주소는 건드리지 않는다."""
import pathlib
import re

R = pathlib.Path(__file__).resolve().parent.parent
rd = lambda p: (R / p).read_text(encoding="utf8")
UL, CMP, FD, FM = rd("static/underlay.js"), rd("static/compare.js"), rd("static/finder.js"), rd("static/field.js")
CSS, SW = rd("static/style.css"), rd("static/sw.js")
CMPH, FDH, APT = rd("templates/compare.html"), rd("templates/finder.html"), rd("templates/apt.html")
BLK = CSS[CSS.index("/* V11-A"):CSS.index("/* V11-C") if "/* V11-C" in CSS else len(CSS)]   # 뒤에 붙는 새 블록은 이 시험 범위 밖


def test_part_is_plain_links_not_click_only_and_not_a_popup():
    assert 'mk("a", "btn ul-a"' in UL and "a.href = l.href" in UL
    for bad in ("role=\"dialog\"", "aria-modal", "showModal", "position: fixed", "position:fixed", "z-index"):
        assert bad not in UL and bad not in BLK, bad
    assert "position" not in BLK.replace("transition", "").replace("opacity", "") or "position: fixed" not in BLK
    assert 'host.setAttribute("aria-label", "다음 제안")' in UL           # 스크린리더에 '다음 제안' 맥락
    assert 'mk("h3", "ul-t"' in UL                                            # 제목 구조


def test_ignoring_it_costs_nothing_no_forced_close_no_scroll_lock():
    for bad in ("preventDefault", "overflow", "focus()", "scrollTo", "scrollIntoView", "setTimeout", "setInterval", "beforeunload"):
        assert bad not in UL, bad
    # 닫기(괜찮아요)는 있지만 눌러야만 사라지는 구조가 아님: 링크를 누르거나 그냥 떠나도 끝
    assert '"괜찮아요"' in UL and 'mark(o.id, "go")' in UL and 'mark(o.id, "x")' in UL


def test_closed_or_acted_stays_closed_on_this_device_and_survives_storage_failure():
    assert 'const KEY = "dj-underlay"' in UL
    assert "const closed = id => !!(mem[id] || read()[id])" in UL
    assert "if (document.documentElement.classList.contains(\"pj-embed\") || closed(o.id)) { hide(host); return false; }" in UL
    assert UL.count("catch (e)") >= 2        # 저장소를 못 써도 오류 없이 이번 화면에서만 기억
    assert 'const mark = (id, how) => { mem[id] = how; try {' in UL      # 저장소 앞에 메모리 기억을 먼저 함(저장소 실패에도 이번 화면에선 다시 안 뜸)
    assert "djdex" not in UL                 # 계정 저장·동기화 대상이 아님(로그인과 무관)


def test_reveal_is_opacity_transform_only_300ms_site_curve_and_calm_shows_at_once():
    assert re.search(r"\.underlay \{[^}]*transition: opacity var\(--t-slow\) var\(--ease-out\), transform var\(--t-slow\) var\(--ease-out\)", BLK)
    assert "--t-slow: 300ms" in CSS and "--ease-out: cubic-bezier(.22, 1, .36, 1)" in CSS
    hid = re.search(r"\.underlay:not\(\.in\):not\(:focus-within\) \{([^}]*)\}", BLK).group(1)
    assert set(re.findall(r"([a-z-]+):", hid)) == {"opacity", "transform"}
    assert "@media (prefers-reduced-motion: reduce) { .underlay { transition: none; } .underlay:not(.in):not(:focus-within) { opacity: 1; transform: none; } }" in BLK
    assert "matchMedia(\"(prefers-reduced-motion: reduce)\")" in UL and "host.classList.add(\"in\")" in UL
    assert 'if (calm() || typeof IntersectionObserver !== "function") { host.classList.add("in"); return; }' in UL
    for bad in ("height", "margin", "top:", "display"):
        assert bad not in hid
    assert "keyframes" not in BLK and "animation" not in BLK


def test_keyboard_focus_reveals_it_so_tab_users_never_hit_an_invisible_card():
    assert ".underlay:not(.in):not(:focus-within) { opacity: 0; transform: translateY(12px); }" in BLK    # 숨김 규칙 자체가 포커스를 예외로 둠
    assert BLK.count(":not(:focus-within)") == 2          # 숨김 1 + 움직임 줄이기 보임 1


def test_no_layout_shift_card_lives_in_flow_and_is_not_added_after_first_paint_above_content():
    assert not re.search(r"\.underlay \{[^}]*position: (fixed|absolute|sticky)", BLK)
    assert "const ul = el(\"aside\", \"underlay\"); ul.hidden = true;" in CMP        # 결과 맨 끝(마지막 자식)
    assert re.search(r'"\), cards, endNext, ul\);', CMP)
    assert 'class="underlay" data-underlay="fd" hidden' in FDH
    assert FDH.index('id="finder-more"') < FDH.index('data-underlay="fd"') < FDH.index('class="muted small sv-foot"')
    assert "body .vs-result > .underlay { order: 11; }" in BLK          # 폰의 순서 규칙(점수 카드 order 10)보다 뒤


def test_one_underlay_per_screen_and_one_per_spot():
    assert CMP.count("cmpUnderlay(cs, d, ul)") == 1 and CMP.count("function cmpUnderlay") == 1
    assert FD.count("fdUnderlay();") == 1 and FD.count("function fdUnderlay") == 1
    assert FM.count("const under = el(\"aside\", \"underlay\")") == 1
    assert "id: \"cmp\"" in CMP and "id: \"fd\"" in FD and "id: \"fm\"" in FM


# ── 비교 ──
def test_compare_copy_link_and_conditions():
    assert "이 단지들, 주말 임장 순서로 모아둘까요?" in CMP
    assert 'course.html?c=" + withLoc.map(c => encodeURIComponent(c.s)).join(",") + "&m=walk"' in CMP     # 열어 보기만 함(담기는 코스 화면에서 사용자가)
    assert "withLoc.length < 2 || withLoc.every(c => inCourse.has(c.s))" in CMP                        # 이미 다 담겼으면 안 보임
    assert "DJ.addToCourse" not in CMP[CMP.index("function cmpUnderlay"):CMP.index("// 비교 다음 단계")]  # 누르기 전엔 아무것도 저장 안 함
    assert 'src="static/underlay.js?v={{ v }}"></script><script src="static/compare.js' in CMPH      # 순서


# ── 찾기 ──
def test_finder_keeps_conditions_changes_only_region_and_reads_only():
    seg = FD[FD.index("function fdUnderlay"):FD.index("// 결과가 없을 때")]
    assert "Object.assign({}, S, { gus: [], stn: 0 })" in seg            # 구·역까지 거리는 지역마다 뜻이 달라 뺌
    assert "DJ.condQuery(" in seg and 'finder.html?" + q + "#results"' in seg
    for bad in ("DJ.save", "localStorage", "history.", "S.step", "S.sort", "S.budget =", "S.py =", "S.gus ="):
        assert bad not in seg, bad                                       # 저장된 설문·현재 조건을 고치지 않음(복사본으로 주소만 만듦)
    assert "list.length && DJ.condQuery" in seg                          # 결과가 있을 때만
    assert "다른 지역도 볼까요?" in seg and "비슷한 가격대" in seg and "g.name + \"에서 보기\"" in seg
    assert "rg.slice(0, 3)" in seg
    assert 'DJUnderlay.hide(document.querySelector("[data-underlay=fd]"))' in FD      # 조건을 다 풀면 숨김
    assert 'id="ul-regions" type="application/json">{{ ul_rg | tojson }}' in FDH
    assert "g.name != region and g.url" in FDH                           # 지금 보는 지역은 뺌


# ── 현장 기록 저장 뒤 ──
def test_field_underlay_only_after_confirmed_save_and_never_duplicates_next_step():
    assert "done.hidden = false; nextStep(); underNext();" in FM          # 저장이 확인된 뒤 켠 순간(showDone)에만
    assert FM.index("const showDone") < FM.index("underNext();")
    seg = FM[FM.index("const under = el"):FM.index("done.append(doneIc")]
    assert "DJProjectFlow.nextUnvisited(order, slug, went)) { U.hide(under); return; }" in seg      # 큰 버튼이 다음 단지를 말하면 또 제안하지 않음
    assert "DJ.favs().filter(s => s !== slug && d.bySlug[s] && !went.has(s))" in seg                # 사실(관심·안 가 봄)로만, 앱이 고르지 않음
    assert "if (!left.length) { U.hide(under); return; }" in seg
    assert "이미 저장됐어요" in seg and "left.slice(0, 3)" in seg
    assert "DJ.visit(" not in seg.replace("DJ.visit(c.s)", "")            # 기록을 고치지 않음(읽기만)
    for bad in ("DJ.save", "saveVisit", "persist(", "keep("):
        assert bad not in seg, bad
    assert "s.append(t, saveEl, been, done, under, stamp, again, dated, note);" in FM
    assert APT.index("static/underlay.js") < APT.index("static/field.js")


def test_copy_is_haeyo_tone_without_hype_urgency_or_judgement():
    seg = CMP[CMP.index("function cmpUnderlay"):CMP.index("// 비교 다음 단계")] + FD[FD.index("function fdUnderlay"):FD.index("// 결과가 없을 때")] + FM[FM.index("const under = el"):FM.index("done.append(doneIc")]
    seg0 = seg
    seg = re.sub(r"\$\{[^}]*\}", "N", seg)   # 템플릿 자리 표시(${…})는 값으로 보고 문구만 읽음
    copy = re.findall(r'"([^"]*[가-힣][^"]*)"|`([^`]*[가-힣][^`]*)`', seg)
    texts = [t for t in (a or b for a, b in copy) if not re.search(r"[(){};=]|textContent|title:|sub:", t)]   # 코드 조각이 아니라 화면에 보이는 문구만
    assert len(texts) >= 8, texts
    for t in texts:
        for bad in ("지금 안 하면", "놓치", "마감", "서두", "한정", "추천", "탈락", "최고", "꼭 ", "!"):
            assert bad not in t, (bad, t)
    for want in ("주말 임장 순서로 모아둘까요?", "다른 지역도 볼까요?"):
        assert any(want in t for t in texts), want
    assert "title: `아직 안 가 본 관심 단지가 ${left.length}곳 있어요`" in seg0 and "sub: \"다음에 둘러볼 곳을 이어서 볼 수 있어요. 이 기록은 이미 저장됐어요.\"" in seg0   # 현장 문구 원문
    for bad in ("지금 안 하면", "놓치", "마감", "서두", "한정", "추천", "탈락", "최고"):
        assert bad not in seg0, bad
    assert all(re.search(r"(요\?|요\.|요|체크|보기|아요|어요|세요)$", t.strip()) or "임장 순서 보기" in t or "현장 체크" in t or "에서 보기" in t or "괜찮" in t for t in texts if len(t) > 6), texts


# ── 배선 ──
def test_service_worker_precaches_it_and_no_other_static_change():
    assert '"static/underlay.js?v=" + VERSION,' in SW
    assert SW.index("static/field.js?v=") < SW.index("static/underlay.js?v=")


def test_block_is_last_phone_and_desktop_safe_tokens_only():
    assert CSS.rstrip().endswith("}") and CSS.count("/* V11-A") == 1 and "/* V" not in BLK[10:]   # 이 블록 안에 다른 블록 표시 없음
    for tok in ("var(--r-lg)", "var(--surface)", "var(--shadow)", "var(--muted)"):
        assert tok in BLK, tok
    assert "!important" not in BLK
    sizes = set(re.findall(r"font-size: (\d+)px", BLK))
    assert sizes <= {"14", "17"}, sizes
    assert re.search(r"\.underlay \.ul-a \{ min-height: 48px; \}", BLK) and re.search(r"\.underlay \.ul-x \{[^}]*min-height: 44px", BLK)   # 터치 칸
