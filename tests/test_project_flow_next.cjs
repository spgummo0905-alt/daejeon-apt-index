const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ctx = { URLSearchParams }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(join(__dirname, '../static/project-flow.js'), 'utf8'), ctx);
const F = ctx.DJProjectFlow;
const names = { a: '가람', b: '나래', c: '푸른' };
const base = { n: 3, went: 0, saved: 0, order: ['a', 'b', 'c'], done: new Set(), names, planned: '', today: '2026-12-05' };
const step = o => F.nextStep({ ...base, ...o });
test('후보 0곳: 담아 둔 곳이 있으면 가져오기, 없으면 찾으러 가기', () => {
  assert.equal(step({ n: 0, saved: 3, order: [] }).label, '담아 둔 3곳 가져오기');
  assert.equal(step({ n: 0, saved: 0, order: [] }).id, 'find');
});
test('후보 1곳: 한 곳 더 담기', () => assert.equal(step({ n: 1 }).label, '한 곳 더 담기'));
test('아직 안 갔고 예정일이 오늘이 아니면 순서 정하기, 오늘이면 첫 현장 체크', () => {
  assert.equal(step({}).id, 'order');
  const s = step({ planned: '2026-12-05' });
  assert.deepEqual([s.id, s.slug, s.label], ['field', 'a', '1번 가람 현장 체크 시작']);
  assert.equal(step({ planned: '2026-12-09' }).id, 'order');
});
test('다녀온 곳이 있고 안 간 곳이 남으면 다음 단지 현장 체크(번호는 후보 순서)', () => {
  const s = step({ went: 1, done: new Set(['a']) });
  assert.deepEqual([s.id, s.slug, s.label], ['field', 'b', '2번 나래 현장 체크 시작']);
  assert.equal(step({ went: 1, done: new Set(['b']) }).slug, 'a');
});
test('모두 다녀왔으면 다녀온 N곳 정리하기', () => {
  const s = step({ went: 3, done: new Set(['a', 'b', 'c']) });
  assert.deepEqual([s.id, s.label], ['organize', '다녀온 3곳 정리하기']);
});
test('판단·추천 낱말이 없고 모든 경우에 글자와 안내가 있음', () => {
  const cases = [{ n: 0, order: [] }, { n: 0, saved: 2, order: [] }, { n: 1 }, {}, { planned: '2026-12-05' }, { went: 1, done: new Set(['a']) }, { went: 3, done: new Set(['a', 'b', 'c']) }];
  for (const c of cases) { const s = step(c); assert.ok(s.label && s.msg, JSON.stringify(c)); assert.ok(!/추천|좋은|나쁜|유리|최고|꼭/.test(s.label + s.msg)); }
});
test('현황 한 줄: 있는 값만, 예정일 없으면 칸 없음', () => {
  const nice = d => '12월 5일';
  assert.equal(F.statusLine(4, 2, '2026-12-05', nice), '후보 4곳 · 다녀온 2곳 · 12월 5일 예정');
  assert.equal(F.statusLine(4, 0, '', nice), '후보 4곳 · 다녀온 0곳');
});
test('입력을 바꾸지 않음', () => {
  const o = { ...base, done: new Set(['a']), order: ['a', 'b'] }; const before = JSON.stringify([...o.order]);
  F.nextStep(o); assert.equal(JSON.stringify([...o.order]), before);
});
