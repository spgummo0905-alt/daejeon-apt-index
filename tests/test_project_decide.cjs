const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const source = name => readFileSync(join(__dirname, '../static', name), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));
function storage(init = {}) { const s = {}; Object.defineProperties(s, { getItem: { value(k) { return Object.hasOwn(this, k) ? this[k] : null; } }, setItem: { configurable: true, value(k, v) { this[k] = String(v); } }, removeItem: { value(k) { delete this[k]; } }, key: { value(i) { return Object.keys(this)[i] ?? null; } }, length: { get() { return Object.keys(this).length; } } }); Object.assign(s, init); return s; }
function setup(failSave = false) {
  const ls = storage({ 'djdex-records-v2': true });
  const ctx = vm.createContext({ localStorage: ls, sessionStorage: storage(), URLSearchParams, addEventListener() {}, document: {}, location: {}, setTimeout, clearTimeout });
  ctx.window = ctx; vm.runInContext(source('records.js'), ctx);
  const R = ctx.DJRecords; ctx.DJ = { records: R, load: (k, f) => R.get(k, f), save: (k, v) => failSave ? false : R.put(k, v) };
  vm.runInContext(source('project-picks.js'), ctx);
  return { P: ctx.DJProjectPicks, R };
}
test('마음에 든 곳만 정할 수 있고, 정한 집은 프로젝트마다 한 곳', () => {
  const { P } = setup();
  assert.equal(P.decide('p1', 'a'), false);                                 // 표시 없는 곳은 못 정함
  P.set('p1', 'a', 'more'); assert.equal(P.decide('p1', 'a'), false);       // 더 볼래요도 못 정함
  P.set('p1', 'a', 'like'); P.set('p1', 'b', 'like');
  assert.equal(P.decide('p1', 'a'), true); assert.equal(P.decided('p1'), 'a');
  assert.equal(P.decide('p1', 'b'), true); assert.equal(P.decided('p1'), 'b');   // 한 곳만: 다른 곳을 정하면 옮겨 감
  assert.ok(P.decidedAt('p1') > 0);
});
test('푼 뒤에도 시각이 남고, 정한 적 없는데 풀면 기록을 만들지 않음', () => {
  const { P, R } = setup();
  assert.equal(P.decide('p1', ''), true); assert.equal(R.get('pick:p1', null), null);
  P.set('p1', 'a', 'like'); P.decide('p1', 'a'); P.decide('p1', '');
  assert.equal(P.decided('p1'), ''); assert.equal(plain(R.get('pick:p1')).decided.s, ''); assert.ok(plain(R.get('pick:p1')).decided.t > 0);
});
test('정한 집의 표시를 마음에 들어요에서 바꾸면 정한 것도 풀리고, 다른 집 표시를 바꿔도 정한 집은 그대로', () => {
  const { P } = setup();
  P.set('p1', 'a', 'like'); P.set('p1', 'b', 'like'); P.decide('p1', 'a');
  P.set('p1', 'b', 'fold'); assert.equal(P.decided('p1'), 'a');
  P.set('p1', 'a', 'more'); assert.equal(P.decided('p1'), '');
  P.set('p1', 'a', 'like'); assert.equal(P.decided('p1'), '');               // 다시 마음에 들어요로 돌려도 저절로 정해지지 않음
});
test('저장이 실패하면 false, 잘못된 입력은 거절', () => {
  const { P } = setup(true);
  assert.equal(P.decide('P1!', 'a'), false); assert.equal(P.decide('p1', '../x'), false);
  const ok = setup(); ok.P.set('p1', 'a', 'like');
  const bad = setup(true); assert.equal(bad.P.set('p1', 'a', 'like'), false);
});
test('옛 기록(정한 집 칸 없음)도 그대로 읽히고 표시는 안 깨짐', () => {
  const { P, R } = setup();
  R.put('pick:p1', { version: 1, id: 'p1', marks: { a: { s: 'like', t: 5 } } });
  assert.equal(P.get('p1', 'a'), 'like'); assert.equal(P.decided('p1'), '');
  assert.equal(P.valid({ version: 1, id: 'p1', marks: {}, decided: { s: 'a', t: 0 } }), false);   // 시각 없는 결정은 거절
  assert.equal(P.valid({ version: 1, id: 'p1', marks: {}, decided: 'a' }), false);
});
test('두 폰 합치기: 더 늦게 바꾼 쪽이 이기고, 푼 것도 이기며, 칸이 없는 쪽은 상대를 따름, 표시 합치기는 그대로', () => {
  const { R } = setup(); const m = R.mergePicks;
  const A = { version: 1, id: 'p1', marks: { a: { s: 'like', t: 1 } }, decided: { s: 'a', t: 10 } };
  const B = { version: 1, id: 'p1', marks: { b: { s: 'like', t: 2 } }, decided: { s: 'b', t: 20 } };
  assert.equal(plain(m(A, B)).decided.s, 'b'); assert.equal(plain(m(B, A)).decided.s, 'b');   // 순서 무관
  assert.deepEqual(Object.keys(plain(m(A, B)).marks).sort(), ['a', 'b']);
  const U = { ...B, decided: { s: '', t: 30 } }; assert.equal(plain(m(A, U)).decided.s, ''); assert.equal(plain(m(U, A)).decided.t, 30);   // 나중에 푼 것이 이김
  const N = { version: 1, id: 'p1', marks: { c: { s: 'fold', t: 3 } } };
  assert.equal(plain(m(A, N)).decided.s, 'a'); assert.equal(plain(m(N, A)).decided.s, 'a'); assert.equal('decided' in plain(m(N, N)), false);
  assert.equal(plain(m(A, A)).decided.t, 10);
});
