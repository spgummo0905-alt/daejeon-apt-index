const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const source = name => readFileSync(join(__dirname, '../static', name), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));
function storage(init = {}) { const s = {}; Object.defineProperties(s, { getItem: { value(k) { return Object.hasOwn(this, k) ? this[k] : null; } }, setItem: { configurable: true, value(k, v) { this[k] = String(v); } }, removeItem: { value(k) { delete this[k]; } }, key: { value(i) { return Object.keys(this)[i] ?? null; } }, length: { get() { return Object.keys(this).length; } } }); for (const [k, v] of Object.entries(init)) s.setItem(k, JSON.stringify(v)); return s; }
function setup(init = {}, failSave = false) {
  const ls = storage({ 'djdex-records-v2': true, ...init });
  const ctx = vm.createContext({ localStorage: ls, sessionStorage: storage(), URLSearchParams, addEventListener() {}, document: {}, location: {}, setTimeout, clearTimeout });
  ctx.window = ctx; vm.runInContext(source('records.js'), ctx);
  const R = ctx.DJRecords;
  ctx.DJ = { records: R, load: (k, f) => R.get(k, f), save: (k, v) => failSave ? false : R.put(k, v) };
  vm.runInContext(source('project-picks.js'), ctx);
  return { P: ctx.DJProjectPicks, R, ls };
}
test('표시를 남기고 읽고 풀 수 있고, 풀어도 흔적(s:"")이 남아 옛 표시가 되살아나지 않음', () => {
  const { P, R } = setup();
  assert.equal(P.get('p1', 'a'), '');
  assert.equal(P.set('p1', 'a', 'like'), true); assert.equal(P.get('p1', 'a'), 'like');
  assert.equal(P.set('p1', 'a', ''), true); assert.equal(P.get('p1', 'a'), '');
  assert.equal(plain(R.get('pick:p1')).marks.a.s, '');                 // 푼 시각이 남음
});
test('한 번도 안 누른 단지를 풀기해도 기록을 만들지 않음 / 잘못된 입력은 거절', () => {
  const { P, R } = setup();
  assert.equal(P.set('p1', 'a', ''), true); assert.equal(R.get('pick:p1', null), null);
  assert.equal(P.set('P1!', 'a', 'like'), false); assert.equal(P.set('p1', 'a', 'best'), false); assert.equal(P.set('p1', '../x', 'like'), false);
});
test('저장이 실패하면 false(화면은 채우지 않음)', () => {
  const { P } = setup({}, true);
  assert.equal(P.set('p1', 'a', 'like'), false); assert.equal(P.get('p1', 'a'), '');
});
test('옛 기록만 있으면 표시 없음, 망가진 기록은 무시', () => {
  const { P } = setup({ 'djdex:pick:p1': { version: 9, id: 'p1', marks: {} }, 'djdex:pick:p2': { version: 1, id: 'p2', marks: { a: { s: 'best', t: 5 } } } });
  assert.equal(P.get('p1', 'a'), ''); assert.equal(P.get('p2', 'a'), ''); assert.deepEqual(plain(P.marks('p2')), {});
});
test('요약: 있는 것만, 0은 쓰지 않음, 후보에 없는 단지는 안 셈', () => {
  const { P } = setup(); P.set('p1', 'a', 'like'); P.set('p1', 'b', 'fold'); P.set('p1', 'z', 'more');
  assert.equal(P.summary(P.grouped('p1', ['a', 'b', 'c'])), '마음에 든 곳 1 · 접어 둔 곳 1');
  assert.equal(P.summary(P.grouped('p1', ['c'])), '');
});
test('mergePicks: 단지마다 더 늦은 쪽이 이김, 순서 무관·두 번 합쳐도 같음, 푼 것도 이김', () => {
  const { R } = setup();
  const a = { version: 1, id: 'p1', marks: { x: { s: 'like', t: 100 }, y: { s: 'more', t: 300 } } };
  const b = { version: 1, id: 'p1', marks: { x: { s: 'fold', t: 200 }, z: { s: 'like', t: 50 }, y: { s: '', t: 400 } } };
  const m = plain(R.mergePicks(a, b));
  assert.deepEqual(m.marks, { x: { s: 'fold', t: 200 }, y: { s: '', t: 400 }, z: { s: 'like', t: 50 } });
  assert.deepEqual(plain(R.mergePicks(b, a)), m); assert.deepEqual(plain(R.mergePicks(m, a)), m); assert.deepEqual(plain(R.mergePicks(m, m)), m);
});
test('두 폰이 서로 다른 집을 눌러도 둘 다 남음(통째로 덮어쓰기가 아님)', () => {
  const { R } = setup();
  const phone1 = { version: 1, id: 'p1', marks: { a: { s: 'like', t: 1000 } } }, phone2 = { version: 1, id: 'p1', marks: { b: { s: 'like', t: 2000 } } };
  assert.deepEqual(Object.keys(plain(R.mergePicks(phone1, phone2)).marks).sort(), ['a', 'b']);
});
test('시각이 같으면 글자로 정해 어느 쪽에서 합쳐도 같은 결과', () => {
  const { R } = setup();
  const a = { version: 1, id: 'p', marks: { x: { s: 'like', t: 5 } } }, b = { version: 1, id: 'p', marks: { x: { s: 'more', t: 5 } } };
  assert.deepEqual(plain(R.mergePicks(a, b)), plain(R.mergePicks(b, a)));
});
test('입력을 바꾸지 않고, 이상한 입력에도 죽지 않음', () => {
  const { R } = setup(); const a = { version: 1, id: 'p', marks: { x: { s: 'like', t: 5 } } }; const before = JSON.stringify(a);
  R.mergePicks(a, null); R.mergePicks(null, a); R.mergePicks(undefined, 5); assert.equal(JSON.stringify(a), before);
  assert.deepEqual(plain(R.mergePicks(null, null)).marks, {});
});
