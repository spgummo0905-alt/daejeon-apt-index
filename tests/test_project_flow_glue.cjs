const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const ctx = { URLSearchParams }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(readFileSync(join(__dirname, '../static/project-flow.js'), 'utf8'), ctx);
const F0 = ctx.DJProjectFlow;
const F = { ...F0, saved: (...a) => Array.from(F0.saved(...a)) };   // 다른 실행 공간의 배열을 일반 배열로
const bySlug = { a: {}, b: {}, c: {}, d: {} };
test('visited: 날짜별 기록 또는 도장 중 하나만 있어도 다녀온 것, 후보에 없는 단지는 안 셈', () => {
  const logs = [{ slug: 'a' }, { slug: 'zzz' }];
  assert.deepEqual([...F.visited(['a', 'b', 'c'], logs, s => s === 'c')].sort(), ['a', 'c']);
  assert.equal(F.visited(['a', 'b'], [], () => false).size, 0);
  assert.equal(F.visited(['a'], null, null).size, 0);
});
test('saved: 관심+코스에서 이 프로젝트에 없고 자료에 있는 것만, 순서 유지·중복 없음', () => {
  assert.deepEqual(F.saved(['a', 'b', 'x'], ['b', 'c', 'a'], ['a'], bySlug), ['b', 'c']);
  assert.deepEqual(F.saved([], [], [], bySlug), []);
  assert.deepEqual(F.saved(['a'], ['a'], ['a'], bySlug), []);
  assert.deepEqual(F.saved(['a', 5, null], [], [], bySlug), ['a']);
});
test('nextUnvisited: 이 단지 뒤의 안 간 곳 → 없으면 앞쪽 안 간 곳 → 없으면 null', () => {
  const done = new Set(['a']);
  assert.equal(F.nextUnvisited(['a', 'b', 'c'], 'a', done), 'b');
  assert.equal(F.nextUnvisited(['a', 'b', 'c'], 'b', new Set(['a', 'b'])), 'c');
  assert.equal(F.nextUnvisited(['a', 'b', 'c'], 'c', new Set(['b', 'c'])), 'a');
  assert.equal(F.nextUnvisited(['a', 'b'], 'b', new Set(['a', 'b'])), null);
  assert.equal(F.nextUnvisited([], 'a', new Set()), null);
  assert.equal(F.nextUnvisited(['b', 'c'], 'a', new Set()), 'b');      // 코스에 없는 단지에서 끝냈으면 처음부터
});
test('저장 모양을 건드리지 않는 순수 계산: 입력 배열을 바꾸지 않음', () => {
  const favs = ['a', 'b'], course = ['c'], cur = ['d'];
  F.saved(favs, course, cur, bySlug); F.visited(cur, [{ slug: 'd' }], () => true);
  assert.deepEqual([favs, course, cur], [['a', 'b'], ['c'], ['d']]);
});
