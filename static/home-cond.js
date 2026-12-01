// 홈(폰) 내 조건 묶음: 찾기에서 정한 조건(저장된 설문)을 찾기·지도와 같은 계산(DJ.cond)으로 읽기만 해서 '내 조건 N곳'을 보여 줌.
// 조건이 없으면 예산 칩(찾기와 같은 'N억 이하' 규칙으로 센 단지 수). 새로 저장하는 값·새 계산 규칙은 없음.
(function () {
  "use strict";
  const DJ = window.DJ, box = document.querySelector("[data-hc-cond]");
  const skel = document.querySelector("[data-hc-skel]"), unskel = () => { if (skel) skel.remove(); };   // V7-4 자리 표시는 카드가 들어가는 순간(또는 못 들어가는 모든 경우) 치움
  if (!DJ || !box || !DJ.cond) { unskel(); return; }
  const { el } = DJ, ROOT = window.DJ_ROOT || "";
  const BUDGETS = [2, 3, 4, 5, 7, 10];
  const types = c => c.tp && c.tp.length ? c.tp : (c.p ? [[34, c.p, "84"]] : []);
  const region = document.body.dataset.region || "";
  const go = (cls, text, href) => { const a = el("a", cls, text); a.href = href; return a; };
  DJ.data().then(d => {
    const all = d.complexes; let cond = null;
    try { cond = DJ.cond(all, null); } catch (e) { cond = null; }
    if (!cond || !all.length) { unskel(); return; }
    const active = cond.active(), list = active ? all.filter(c => cond.pass(c)) : all;
    const sec = el("div", "hcc-head");
    sec.append(el("b", "", active ? `내 조건 · ${region}` : `${region} 단지`));
    if (active) sec.append(go("hcc-edit", "바꾸기", ROOT + "finder.html"));
    const num = el("p", "hcc-num"); num.append(el("span", "n", list.length.toLocaleString() + "곳"), el("span", "u", active ? "맞는 단지" : "단지"));
    box.textContent = ""; box.append(sec, num);
    if (active) {
      const chips = el("div", "hcc-chips");
      cond.tags().forEach(t => chips.append(el("span", "hcc-chip", t.t)));
      box.append(chips, go("hcc-go", `${list.length.toLocaleString()}곳 보기`, ROOT + "finder.html#results"));
    } else {
      const counts = BUDGETS.map(b => [b, all.reduce((n, c) => n + (types(c).some(t => t[1] <= b * 10000) ? 1 : 0), 0)]);
      const seen = new Set(), pills = el("div", "hcc-pills");
      counts.forEach(([b, n]) => { if (!n || seen.has(n)) return; seen.add(n);
        const a = go("hcc-pill", "", ROOT + "finder.html?budget=" + b + "#results"); a.append(el("b", "", b + "억 이하"), el("small", "", n.toLocaleString() + "곳")); pills.append(a); });
      box.append(pills, go("hcc-go", "조건 정하기", ROOT + "finder.html"));
    }
    const two = el("div", "hcc-two"); two.append(go("", "지도로 보기", ROOT + "map.html"), go("", "임장 코스", ROOT + "projects.html"));
    box.append(two); box.hidden = false; unskel();
    // 최근 거래 3줄 (조건이 있으면 그 조건에 맞는 단지만, 부족하면 있는 만큼만)
    const rec = list.filter(c => c.ld && c.lp).sort((a, b) => b.ld.localeCompare(a.ld)).slice(0, 3);
    if (!rec.length) return;
    const wrap = el("section", "hcc-recent"), h = el("div", "hcc-rh");
    h.append(el("b", "", active ? "내 조건 최근 거래" : "최근 거래 단지"));
    const g = el("div", "hcc-list");
    rec.forEach(c => { const a = el("a", "hcc-row"); a.href = DJ.href(c);
      const gr = el("span", "hcc-g hm-rgrade g-" + c.g, c.g), mid = el("span", "hcc-mid");
      mid.append(el("b", "", c.n), el("small", "", [c.gu + " " + (c.d || ""), c.y ? c.y + "년" : "", c.hh ? c.hh.toLocaleString() + "세대" : ""].filter(Boolean).join(" · ")));
      const rt = el("span", "hcc-rt"); rt.append(el("b", "", c.lp), el("small", "", c.ld.slice(5) + " 거래"));
      a.append(gr, mid, rt); g.append(a); });
    wrap.append(h, g); box.after(wrap);
  }).catch(unskel);
})();
