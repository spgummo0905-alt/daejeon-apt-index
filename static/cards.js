// 카드첩 화면: 오늘의 임장 후보 세 장, 임장 배지, 내 카드첩.
// 모두 이 기기의 브라우저에만 저장됩니다 (app.js 의 DJ.album·DJ.seen·DJ.checkBadges).
(function () {
  const { el } = DJ;
  const GRADES = ["S", "A", "B", "C", "D"];
  let D = null;

  DJ.data().then(d => {
    D = d;
    DJ.checkBadges(d);
    today(d);
    badges();
    album(d);
    document.addEventListener("dj:badges", badges);
  });

  // ---------- 오늘의 임장 후보 ----------
  // 내가 본 단지·관심 단지를 기준으로 고릅니다. 같은 날 같은 기기면 새로 고쳐도 같고, 지역마다 따로.
  // 1) 비교 후보: 기준 단지 1.5km 안, 84㎡ 값이 ±25% 안 (같은 동 먼저)
  // 2) 흐름 확인: 기준 단지가 있는 구에서 최근 신고가가 난 단지
  // 3) 가성비 후보: 기준 단지들 값(가운데) ±20% 안에서 입지 점수가 높은 단지
  // 기록이 없으면 지역 기준 단지(S·A), 최근 신고가, 입지에 비해 값이 낮은 단지로.
  const KIND = {
    cmp: { label: "비교 후보", icon: "compare" },
    hot: { label: "흐름 확인", icon: "fire" },
    val: { label: "입지 대비 가격", icon: "coin" },
    top: { label: "기준 단지", icon: "rank" },
    more: { label: "둘러보기", icon: "walk" },
  };
  function seeded(seed) {   // 날짜·기기마다 정해지는 난수 (같은 날 같은 기기면 같은 후보)
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => {
      h = (h + 0x6D2B79F5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const km = (a, b) => {   // 가까운 거리라 평면으로 근사
    const dy = (a.la - b.la) * 111, dx = (a.ln - b.ln) * 111 * Math.cos(a.la * Math.PI / 180);
    return Math.sqrt(dx * dx + dy * dy);
  };
  const money = m => m >= 10000 ? (m / 10000).toFixed(1).replace(/\.0$/, "") + "억 원" : (Math.round(m / 100) * 100).toLocaleString() + "만 원";
  function whyCmp(c, b) {
    const where = c.gu === b.gu && c.d === b.d ? `${DJ.josa(b.n, "과/와")} 같은 동` : `${b.n}에서 ${km(c, b).toFixed(1)}km`;
    const diff = c.p - b.p;
    const val = Math.abs(diff) < 1000 ? "84㎡ 기준 가격이 비슷합니다" : `84㎡ 기준 가격이 ${money(Math.abs(diff))} ${diff < 0 ? "낮습니다" : "높습니다"}`;
    return `${where} · ${val}. 차이가 어디서 오는지 비교해 보세요.`;
  }
  function pickToday(d, all, rand) {
    const album = DJ.album();
    const fresh = all.filter(c => !album[c.s]);
    const pool = fresh.length >= 3 ? fresh : all;   // 다 봤으면 본 단지에서 다시
    const base = [...new Set([...DJ.favs(), ...DJ.recent().map(r => r.s)])].map(s => d.bySlug[s]).filter(c => c && c.p);
    const out = [];
    const left = arr => arr.filter(c => !out.some(o => o.c === c));
    const one = arr => { const l = left(arr); return l.length ? l[Math.floor(rand() * l.length)] : null; };
    const has = k => out.some(o => o.k === k);
    if (base.length) {
      for (const b of base.slice(0, 6)) {
        if (!b.la) continue;
        const near = pool.filter(c => c !== b && c.p && c.la && km(c, b) <= 1.5 && Math.abs(c.p / b.p - 1) <= 0.25);
        const same = near.filter(c => c.gu === b.gu && c.d === b.d);
        const c = one(same.length ? same : near);
        if (c) { out.push({ c, k: "cmp", w: whyCmp(c, b) }); break; }
      }
      const gus = new Set(base.map(b => b.gu));
      const hot = pool.filter(c => c.h && gus.has(c.gu));
      const h = one(hot.length ? hot : pool.filter(c => c.h));
      if (h) out.push({ c: h, k: "hot", w: `${h.gu}에서 최근 신고가 거래가 나온 단지입니다. 현장에서 매물과 호가 분위기를 확인해 보세요.` });
      const ps = base.map(b => b.p).sort((x, y) => x - y), mid = ps[Math.floor(ps.length / 2)];
      const band = left(pool.filter(c => c.p && Math.abs(c.p / mid - 1) <= 0.2 && c.st && c.st[0] != null)).sort((x, y) => y.st[0] - x.st[0]);
      const v = one(band.slice(0, 5));
      if (v) out.push({ c: v, k: "val", w: `살펴본 단지들과 비슷한 가격대(${money(mid)} 안팎)이며 입지 점수는 ${v.st[0]}점입니다.` });
    }
    if (!has("cmp") && out.length < 3) {
      const t = one(pool.filter(c => c.g === "S")) || one(pool.filter(c => c.g === "A"));
      if (t) out.push({ c: t, k: "top", w: `${t.gu}의 상위 등급 단지입니다. 주변 단지를 비교할 때 기준으로 삼기 좋습니다.` });
    }
    if (!has("hot") && out.length < 3) {
      const h = one(pool.filter(c => c.h));
      if (h) out.push({ c: h, k: "hot", w: `${h.gu}에서 최근 신고가 거래가 나온 단지입니다. 현장에서 매물과 호가 분위기를 확인해 보세요.` });
    }
    if (!has("val") && out.length < 3) {
      const v = one(left(pool.filter(c => c.st && c.st[3] != null)).sort((x, y) => y.st[3] - x.st[3]).slice(0, 10));
      if (v) out.push({ c: v, k: "val", w: `입지 점수에 비해 가격이 낮은 편입니다 (입지 대비 가격 ${v.st[3]}점). 가격이 낮은 이유를 현장에서 확인해 보세요.` });
    }
    while (out.length < 3 && left(pool).length) {
      const c = one(pool);
      out.push({ c, k: "more", w: "아직 살펴보지 않은 단지입니다. 비교 범위를 넓혀 보세요." });
    }
    return out;
  }
  function today(d) {
    const sec = document.getElementById("today");
    const all = d.complexes.filter(c => GRADES.includes(c.g));
    if (all.length < 3) { sec.hidden = true; return; }
    const key = "picks-" + DJ.sido(all[0].s);   // 지역마다 따로 (같은 주소 아래 대전·세종·서울)
    const day = DJ.today();
    let st = DJ.load(key, null);
    const ok = st && st.d === day && Array.isArray(st.s) && st.s.length === 3 && st.s.every(s => d.bySlug[s]);
    if (!ok) {
      let seed = DJ.load("seed", null);
      if (!seed) { seed = String(Math.random()).slice(2, 10); DJ.save("seed", seed); }
      const picks = pickToday(d, all, seeded(day + seed + key));
      st = { d: day, s: picks.map(p => p.c.s), k: picks.map(p => p.k), w: picks.map(p => p.w), n: picks.map(() => null) };
      DJ.save(key, st);
    }
    const row = sec.querySelector("[data-today-row]"), done = sec.querySelector("[data-today-done]");
    const paint = () => { const al = DJ.album(); done.hidden = !st.s.every(x => al[x]); };   // 세 곳이 모두 카드첩에 있으면 '모두 확인'
    row.replaceChildren();
    st.s.forEach((s, i) => {
      const c = d.bySlug[s], kind = KIND[st.k[i]] || KIND.more;
      const col = el("div", "tc-col");
      const slot = el("div", "tc g-" + c.g);
      const front = el("div", "tc-front");
      const card = DJ.miniCard(c);
      const tag = el("span", "tc-tag");
      front.append(card);
      slot.append(front);
      // D12: 새 단지·신고가 같은 배지는 카드 위에 겹치지 않고, 설명 글 위 한 줄(오른쪽)에 모아 보임
      const badges = el("div", "tc-badges"); badges.append(tag); if (c.h) badges.append(el("span", "tc-tag high", "신고가"));
      const why = el("p", "tc-why");   // 뒤집지 않고 처음부터 단지와 고른 이유를 함께 보여 줌
      why.append(el("b", "", kind.label), document.createTextNode(" " + (st.w[i] || "")));
      const side = el("div", "tc-side"); side.append(badges, why);
      col.append(slot, side);
      row.append(col);
      const have = !!DJ.album()[s];   // 읽기만 함: 카드를 열어 단지 페이지가 열릴 때 카드첩에 모임(app.js 의 DJ.collect)
      tag.textContent = have ? "이미 살펴본 단지" : "새 단지";
      tag.classList.toggle("new", !have);
      card.link.addEventListener("click", () => {   // 후보를 눌러 열면 예전에 뒤집을 때와 같은 저장을 함(카드첩에 모으고, 열어 본 날 기록). 저장 방식은 그대로
        DJ.collect(c.s);
        DJ.markDay();
      });
    });
    paint();
  }

  // ---------- 임장 배지 (당근 활동 배지처럼 모으되, 배지마다 임장에 왜 필요한지) ----------
  const GROUP_CLS = { "둘러보기": "b1", "따져보기": "b2", "정리하기": "b3" };
  let selected = null;
  function badges() {
    const sec = document.getElementById("badges");
    if (!sec || !D) return;
    const got = DJ.earned(), st = DJ.badgeState(D);
    const prog = b => Math.min(b.goal, Math.max(0, b.n(st) || 0));
    sec.querySelector("[data-badge-n]").textContent = `${Object.keys(got).length} / ${DJ.BADGES.length}개`;
    if (!selected) {   // 처음엔 거의 다 된(진행이 가장 많이 된) 받지 않은 배지
      const todo = DJ.BADGES.filter(b => !got[b.id]).sort((x, y) => prog(y) / y.goal - prog(x) / x.goal);
      selected = (todo[0] || DJ.BADGES[0]).id;
    }
    const box = sec.querySelector("[data-badge-groups]");
    box.replaceChildren();
    [...new Set(DJ.BADGES.map(b => b.group))].forEach(g => {
      const wrap = el("div", "badge-group");
      wrap.append(el("h3", "", g));
      const ul = el("ul", "badge-grid");
      DJ.BADGES.filter(b => b.group === g).forEach(b => {
        const on = !!got[b.id], n = prog(b);
        const btn = el("button", "badge" + (on ? " on" : ""));
        btn.type = "button";
        btn.setAttribute("aria-pressed", selected === b.id ? "true" : "false");
        btn.setAttribute("aria-label", `${b.name}, ${on ? "받은 배지" : `${b.goal} 중 ${n}`}`);
        const medal = el("span", "badge-medal " + GROUP_CLS[g]);
        medal.append(DJ.icon(b.icon));
        btn.append(medal, el("span", "badge-name", b.name), el("span", "badge-n", on ? "받음" : `${n}/${b.goal}`));
        btn.addEventListener("click", () => { selected = b.id; badges(); });
        const li = el("li");
        li.append(btn);
        ul.append(li);
      });
      wrap.append(ul);
      box.append(wrap);
    });
    // 고른 배지 설명: 어떻게 받나요, 임장에 왜 필요할까요
    const b = DJ.BADGES.find(x => x.id === selected), on = !!got[b.id];
    const det = sec.querySelector("[data-badge-detail]");
    det.replaceChildren();
    const head = el("div", "bd-head");
    const medal = el("span", "badge-medal " + GROUP_CLS[b.group] + (on ? " on" : ""));
    medal.append(DJ.icon(b.icon));
    const t = el("div", "");
    t.append(el("b", "", b.name), el("span", "muted", on ? `${got[b.id].replace(/-/g, ".")} 받음` : `${prog(b)}/${b.goal} · 진행 중`));
    head.append(medal, t);
    const how = el("p", "bd-row"), why = el("p", "bd-row");
    how.append(el("span", "", "어떻게 받나요"), document.createTextNode(b.how));
    why.append(el("span", "", "임장에 왜 필요할까요"), document.createTextNode(b.why));
    det.append(head, how, why);
    if (b.go && !on) {
      const go = el("a", "btn", b.go[0] + " →");
      go.href = b.go[1];
      det.append(go);
    }
  }

  // ---------- 내 카드첩: 모은 수, 등급별, 모은 카드, 구(동)별 진행, 아직 못 모은 귀한 카드 하나 ----------
  // 시안(A 카드첩)의 카드: 맨 위 JIPGAM / 연도 · ✦ 등급 TIER → 항공 사진 → 이름 → 지역 · 집감 지수 → 아래 [다녀옴 도장 또는 GOLD/PLATINUM] [지수 큰 숫자].
  // 값(지수·등급·이름·지역)과 도장 조건(DJ.been)은 기존 그대로. 사진은 cover.js 가 .hc-photo 를 찾아 채움(못 받으면 칸의 집 그림이 보임)
  const METAL = { S: "GOLD", A: "PLATINUM" };
  function acCard(c) {
    const a = el("a", "ac-card g-" + c.g); a.href = DJ.href(c); a.dataset.slug = c.s; a.dataset.g = c.g;
    a.setAttribute("aria-label", `${c.n}, ${DJ.place(c)}, ${c.g === "-" ? "미산정" : c.g + "등급"}${c.i == null ? "" : " " + c.i + "점"}`);
    const top = el("span", "ac-top"); top.append(el("span", "", "JIPGAM / " + new Date().getFullYear()), el("span", "", "\u2726 " + c.g + " TIER"));
    const art = el("span", "ac-art"); art.setAttribute("aria-hidden", "true");
    art.insertAdjacentHTML("beforeend", '<svg class="ac-house" viewBox="0 0 64 48"><path d="M8 24 32 6l24 18M14 21v21h36V21M27 42V29h10v13"/></svg>');
    if (window.DJ_SAT && c.la && c.ln) { const ph = el("span", "hc-photo"); ph.dataset.s = c.s; ph.dataset.la = c.la; ph.dataset.ln = c.ln; ph.append(el("i", "hc-pin")); art.append(ph); }
    const bottom = el("span", "ac-bottom"), b = DJ.been && DJ.been(c);
    if (b) { const st = el("span", "ac-stamp", "다녀옴"); if (b.d) st.append(document.createElement("br"), b.d.slice(5).replace("-", ".")); bottom.append(st); a.classList.add("been"); }   // 시안처럼 두 줄(다녀옴 / 11.15)
    else bottom.append(el("span", "ac-metal", METAL[c.g] || ""));
    bottom.append(el("b", "", c.i == null ? "-" : String(c.i)));
    a.append(top, art, el("strong", "ac-name", c.n), el("span", "ac-meta", DJ.place(c) + " \u00b7 집감 지수"), bottom);
    return a;
  }
  let more = null, flt = "all";   // 걸러 보기: all · S~D · been(다녀옴)
  function album(d) {
    const sec = document.getElementById("album");
    if (!sec) return;
    const a = DJ.album();
    const all = d.complexes.filter(c => GRADES.includes(c.g));
    const got = all.filter(c => a[c.s]);
    const pct = all.length ? got.length / all.length : 0;
    sec.querySelector("[data-album-total]").textContent = `${got.length.toLocaleString()}장 수집`;
    const pc = sec.querySelector("[data-album-prog]"); if (pc) pc.textContent = `${got.length.toLocaleString()} / ${all.length.toLocaleString()}장`;   // 시안의 수집 현황 줄(같은 수)
    sec.querySelector("[data-album-bar]").style.width = (got.length ? Math.max(1.5, pct * 100) : 0) + "%";
    const gl = sec.querySelector("[data-album-grades]");
    gl.replaceChildren();
    GRADES.forEach(g => {
      const t = all.filter(c => c.g === g).length;
      if (!t) return;
      const n = got.filter(c => c.g === g).length;
      const li = el("li", n === t ? "full" : "");
      li.append(el("span", "grade g-" + g, g), el("span", "", `${n}/${t}`));
      li.setAttribute("aria-label", `${g}등급 ${t}장 중 ${n}장`);
      gl.append(li);
    });
    sec.querySelector("[data-album-empty]").hidden = got.length > 0;
    // 분홍 '인터넷이 불안정한가요?' 안내: 모은 카드가 없고 실제로 연결이 끊겨 있을 때만 보임(연결이 되는데도 늘 떠 있으면 고장처럼 읽힘). 연결이 바뀌면 바로 다시 판단
    const net = sec.querySelector("[data-album-empty-net]");
    if (net) {
      net.dataset.n = String(got.length);
      const showNet = () => { net.hidden = +net.dataset.n > 0 || navigator.onLine !== false; };
      showNet();
      if (!net.dataset.bound) { net.dataset.bound = "1"; addEventListener("online", showNet); addEventListener("offline", showNet); }
    }
    // 안내 띠 + 내 카드 모아보기: 모은 카드가 있을 때만. 타일은 실제로 모은 카드 중 등급마다 지수가 가장 높은 한 장(최대 3등급), 값은 기존 그대로
    const note = document.querySelector("[data-album-note]"); if (note) note.hidden = !got.length;   // 시안(D5): 안내 띠는 구역 바로 위(구역 밖)에 있음
    const best = sec.querySelector("[data-album-best]");
    if (best) {
      const bl = best.querySelector("[data-album-best-list]"); bl.replaceChildren();
      const tops = GRADES.map(g => got.filter(c => c.g === g).sort((x, y) => (y.i ?? -1) - (x.i ?? -1))[0]).filter(Boolean).slice(0, 3);
      tops.forEach(c => {
        const li = el("li"), a = el("a", "best-tile g-" + c.g); a.href = DJ.href(c);
        a.setAttribute("aria-label", `${c.g}등급 ${c.n} 카드 보기`);
        a.title = c.n;   // 타일 이름은 두 줄까지만 보이니 전체 이름은 길게 누르면 보이게
        a.append(el("span", "grade g-" + c.g, c.g), el("b", "", c.n)); li.append(a); bl.append(li);
      });
      best.hidden = !tops.length;
    }
    const beenN = got.filter(c => DJ.been(c)).length;   // 다녀온 곳 수 (현장 기록이 있는 카드)
    const bn = sec.querySelector("[data-album-been]");
    if (bn) { bn.hidden = !beenN; bn.textContent = beenN ? `그중 직접 다녀온 곳 ${beenN}곳 · 카드에 도장이 찍혀 있어요` : ""; }
    // 모은 카드: 최근에 모은 순. 처음엔 2장, 더 보기로 12장씩
    // 걸러 보기 칩: 등급별·다녀옴 개수는 모은 카드에서 바로 셈(수집 수와 항상 같음)
    const counts = { all: got.length, been: beenN };
    GRADES.forEach(g => { counts[g] = got.filter(c => c.g === g).length; });
    if (flt !== "all" && !counts[flt]) flt = "all";
    const fbox = sec.querySelector("[data-album-filter]");
    fbox.replaceChildren();
    fbox.hidden = !got.length;
    [["all", "전체"], ...GRADES.filter(g => counts[g]).map(g => [g, g + "등급"]), ...(beenN ? [["been", "다녀옴"]] : [])].forEach(([k, label]) => {
      const b = el("button", "chip" + (flt === k ? " on" : ""), label); b.setAttribute("aria-label", `${label} ${counts[k]}장`);   // 시안: 칩에는 글자만(개수는 읽어 주는 글에)
      b.type = "button"; b.setAttribute("aria-pressed", flt === k ? "true" : "false");
      b.addEventListener("click", () => { flt = k; album(d); });
      fbox.append(b);
    });
    const shownSet = got.filter(c => flt === "all" || (flt === "been" ? DJ.been(c) : c.g === flt));
    sec.querySelector("[data-album-shown]").textContent = got.length ? (flt === "all" ? "" : `${got.length.toLocaleString()}장 중 ${shownSet.length.toLocaleString()}장 보는 중`) : "";
    // D9: 최근에 모은 카드부터(모은 날짜가 늦은 순, 같은 날이면 나중에 담긴 순). 처음엔 두 장만 보이고 '더 보기'로 펼침
    const order = Object.keys(a);
    const sorted = shownSet.slice().sort((x, y) => String(a[y.s]).localeCompare(String(a[x.s])) || order.indexOf(y.s) - order.indexOf(x.s));
    const box = sec.querySelector("[data-album-cards]"), btn = sec.querySelector("[data-album-more]");
    box.replaceChildren();
    let shown = 0;
    const draw = k => {
      sorted.slice(shown, shown + k).forEach(c => box.append(acCard(c)));
      shown = Math.min(sorted.length, shown + k);
      btn.hidden = shown >= sorted.length;
      btn.replaceChildren(document.createTextNode("더 보기"));   // 남은 장수는 읽어 주는 글에만
      btn.setAttribute("aria-label", `카드 ${sorted.length - shown}장 더 보기`);
      btn.insertAdjacentHTML("beforeend", '<svg class="ic" aria-hidden="true"><use href="#i-chev-down"/></svg>');
    };
    draw(2);
    if (more) btn.removeEventListener("click", more);
    more = () => draw(12);
    btn.addEventListener("click", more);
    // 구(동)별: 모은 비율이 높은 곳부터. 한 동의 카드를 다 모으면 '다 모은 동'
    const areas = {};
    all.forEach(c => {
      const ar = areas[c.gu] || (areas[c.gu] = { n: 0, t: 0, dongs: {} });
      const dg = ar.dongs[c.d] || (ar.dongs[c.d] = { n: 0, t: 0 });
      ar.t++; dg.t++;
      if (a[c.s]) { ar.n++; dg.n++; }
    });
    const al = sec.querySelector("[data-album-areas]");
    al.replaceChildren();
    Object.entries(areas).sort((x, y) => y[1].n / y[1].t - x[1].n / x[1].t || x[0].localeCompare(y[0], "ko"))
      .forEach(([name, ar]) => {
        const li = el("li", ar.n === ar.t ? "full" : "");
        const bar = el("span", "album-bar sm"), fill = el("span", "");
        fill.style.width = (ar.n ? Math.max(3, ar.n / ar.t * 100) : 0) + "%";
        bar.append(fill);
        const full = Object.values(ar.dongs).filter(x => x.n === x.t && x.t).length;
        const multi = Object.keys(ar.dongs).length > 1;
        const note = ar.n === ar.t ? "다 모음" : multi && full ? `다 모은 동 ${full}곳` : "";
        li.append(el("span", "aa-name", name), bar, el("span", "aa-n", `${ar.n}/${ar.t}`));
        if (note) li.append(el("span", "aa-note", note));
        al.append(li);
      });
    // 아직 못 모은 카드 중 등급이 가장 높은 것 하나를 골라 열어 보기
    const next = sec.querySelector("[data-album-next]");
    next.replaceChildren();
    const left = all.filter(c => !a[c.s]);
    if (!left.length) { next.textContent = "이 지역 단지를 모두 살펴봤습니다."; next.hidden = false; return; }
    const g = GRADES.find(x => left.some(c => c.g === x));
    const pool = left.filter(c => c.g === g);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    next.append(el("span", "", `아직 살펴보지 않은 ${g}등급 ${pool.length.toLocaleString()}곳`));
    const go = el("a", "btn", "하나 열어 보기 →");
    go.href = DJ.href(pick);
    next.append(go);
    next.hidden = false;
  }
})();
