import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, toDateKey } from '../src/utils/date';
import { buildRoutineStartKeys } from '../src/utils/periods';
import { buildRecap, recapEntryYear, recapSlides, yearHasCompletions } from '../src/utils/recap';
import { logOf, noon, routine } from './helpers';

/** from 부터 n 일 날짜 키 */
function keys(from: string, n: number, step = 1): string[] {
  const start = noon(from);
  return Array.from({ length: n }, (_, i) => toDateKey(addDays(start, i * step)));
}

test('리캡: 기록이 없는 해는 null, 입구 판단도 false', () => {
  const a = routine({ id: 'a' });
  const log = logOf('a', ['2026-03-01']);
  const starts = buildRoutineStartKeys([a], log);
  assert.equal(buildRecap([a], log, 2025, noon('2027-01-02'), starts), null);
  assert.equal(yearHasCompletions(log, [a], 2025), false);
  assert.equal(yearHasCompletions(log, [a], 2026), true);
  // 지운 루틴의 기록은 세지 않는다
  assert.equal(yearHasCompletions(logOf('gone', ['2026-05-05']), [a], 2026), false);
});

test('리캡: 총 완료·꾸준왕·연속·완벽한 날', () => {
  const a = routine({ id: 'a', title: 'A' });
  const b = routine({ id: 'b', title: 'B' });
  // a: 1/1부터 100일 연속, b: 1/1부터 이틀에 한 번 50번
  const log = { ...logOf('a', keys('2026-01-01', 100)), ...logOf('b', keys('2026-01-01', 50, 2)) };
  const starts = buildRoutineStartKeys([a, b], log);
  const recap = buildRecap([a, b], log, 2026, noon('2027-01-02'), starts);
  assert.ok(recap);
  assert.equal(recap.totalCompleted, 150);
  assert.equal(recap.routineCount, 2);
  assert.equal(recap.dayCount, 365);
  assert.equal(recap.top?.routine.id, 'a');
  assert.equal(recap.top?.count, 100);
  assert.equal(recap.top?.days, 365);
  assert.equal(recap.top?.longestRun, 100);
  assert.equal(recap.bestRun?.routine.id, 'a');
  assert.equal(recap.bestRun?.count, 100);
  // 둘 다 한 날 = b 가 한 날 50일 (모두 a 의 100일 안)
  assert.equal(recap.perfectDays, 50);
  // 잔디: 53~54주 × 7일, 기록 있는 날은 active
  assert.ok(recap.grass.length >= 53);
  assert.ok(recap.grass.every((week) => week.length === 7));
  const jan1 = recap.grass.flat().find((cell) => cell.dateKey === '2026-01-01');
  assert.equal(jan1?.ratio, 1);
  assert.equal(jan1?.active, true);
  assert.deepEqual(recapSlides(recap), ['total', 'top', 'month', 'perfect', 'grass', 'summary']);
});

test('리캡: 가장 빛났던 달과 첫 달 → 마지막 달 변화', () => {
  const a = routine({ id: 'a' });
  // 1월 10일, 12월 31일 모두
  const log = logOf('a', [...keys('2026-01-01', 10), ...keys('2026-12-01', 31)]);
  const starts = buildRoutineStartKeys([a], log);
  const recap = buildRecap([a], log, 2026, noon('2027-01-02'), starts);
  assert.ok(recap);
  assert.equal(recap.bestMonth?.month, 11);
  assert.equal(recap.monthTrend?.first.month, 0);
  assert.equal(recap.monthTrend?.last.month, 11);
  assert.equal(recap.monthTrend?.delta, 100 - Math.round((10 / 31) * 100));
});

test('리캡: 한 달만 기록하면 달 변화는 숨긴다, 루틴은 만든 날부터 센다', () => {
  const a = routine({ id: 'a', createdAt: new Date(2026, 11, 1).getTime() });
  const log = logOf('a', keys('2026-12-01', 31));
  const starts = buildRoutineStartKeys([a], log);
  const recap = buildRecap([a], log, 2026, noon('2027-01-02'), starts);
  assert.ok(recap);
  assert.equal(recap.monthTrend, null);
  assert.equal(recap.top?.days, 31);
  assert.equal(recap.top?.ratio, 1);
  assert.equal(recap.ratio, 1);
  // 만들기 전 날은 잔디에서 빈 칸
  const june = recap.grass.flat().find((cell) => cell.dateKey === '2026-06-01');
  assert.equal(june?.active, false);
});

test('리캡: 며칠 안 된 루틴은 꾸준왕 후보에서 뺀다', () => {
  const old = routine({ id: 'old' });
  const fresh = routine({ id: 'fresh', createdAt: new Date(2026, 11, 29).getTime() });
  const log = {
    ...logOf('old', keys('2026-01-01', 200)),
    ...logOf('fresh', ['2026-12-29', '2026-12-30', '2026-12-31']),
  };
  const starts = buildRoutineStartKeys([old, fresh], log);
  const recap = buildRecap([old, fresh], log, 2026, noon('2027-01-02'), starts);
  assert.equal(recap?.top?.routine.id, 'old');
});

test('리캡 입구: 지난해를 보거나, 1월의 지금 화면이면 작년', () => {
  assert.equal(recapEntryYear(2025, false, noon('2026-06-01')), 2025);
  assert.equal(recapEntryYear(2026, true, noon('2026-06-01')), null);
  assert.equal(recapEntryYear(null, true, noon('2027-01-02')), 2026);
  assert.equal(recapEntryYear(null, false, noon('2027-01-02')), null);
  assert.equal(recapEntryYear(null, true, noon('2027-02-01')), null);
});
