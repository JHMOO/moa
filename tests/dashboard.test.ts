import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  bestCurrentStreak,
  bestMonth,
  bestRunInRange,
  dayTallies,
  logUntil,
  longestRun,
  perfectDayCount,
  periodDelta,
  previousSamePoint,
  rangeDays,
  routineDayFill,
  routineMonthSummary,
  weakestWeekday,
} from '../src/utils/dashboard';
import { toDateKey } from '../src/utils/date';
import { buildRoutineStartKeys, getPeriodStat } from '../src/utils/periods';
import { logOf, noon, routine } from './helpers';

test('기간 날짜 나열: 양 끝 포함, 오늘 뒤는 미래', () => {
  const days = rangeDays('2026-12-28', '2027-01-03', '2027-01-01');
  assert.equal(days.length, 7);
  assert.equal(days[0].dateKey, '2026-12-28');
  assert.equal(days[6].dateKey, '2027-01-03');
  assert.deepEqual(
    days.map((day) => day.isFuture),
    [false, false, false, false, false, true, true],
  );
});

test('완벽한 날·놓치기 쉬운 요일: 미래는 빼고, 놓친 수를 센다', () => {
  const a = routine({ id: 'a' });
  const b = routine({ id: 'b' });
  // 12/28(월) 둘 다, 12/29(화) a만, 12/30(수) 없음, 12/31(목) 둘 다
  const log = {
    ...logOf('a', ['2026-12-28', '2026-12-29', '2026-12-31']),
    ...logOf('b', ['2026-12-28', '2026-12-31']),
  };
  const starts = buildRoutineStartKeys([a, b], log);
  const tallies = dayTallies(
    log,
    [a, b],
    rangeDays('2026-12-28', '2027-01-03', '2026-12-31'),
    starts,
  );
  assert.equal(tallies.length, 4);
  assert.equal(perfectDayCount(tallies), 2);
  assert.deepEqual(weakestWeekday(tallies), { weekdayIndex: 2, ratio: 0, missed: 2 });
});

test('놓치기 쉬운 요일: 놓친 게 없으면 null', () => {
  const a = routine({ id: 'a' });
  const log = logOf('a', ['2026-12-28', '2026-12-29']);
  const tallies = dayTallies(
    log,
    [a],
    rangeDays('2026-12-28', '2026-12-29', '2026-12-29'),
    buildRoutineStartKeys([a], log),
  );
  assert.equal(weakestWeekday(tallies), null);
});

test('지금 가장 긴 연속 기록 루틴', () => {
  const a = routine({ id: 'a', title: 'A' });
  const b = routine({ id: 'b', title: 'B' });
  const log = {
    ...logOf('a', ['2026-12-30', '2026-12-31']),
    ...logOf('b', ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31']),
  };
  const best = bestCurrentStreak([a, b], log, noon('2026-12-31'));
  assert.equal(best?.routine.id, 'b');
  assert.deepEqual(best?.streak, { count: 4, unit: '일' });
  assert.equal(bestCurrentStreak([a], {}, noon('2026-12-31')), null);
});

test('기간 안 최고 연속: 쉬는 날은 건너뛰고, 시작 날부터 센다', () => {
  // 토(6)·일(0) 쉬는 루틴 — 금·월·화 연속
  const rest = routine({ id: 'r', restDays: [0, 6] });
  const log = logOf('r', ['2026-12-04', '2026-12-07', '2026-12-08', '2026-12-10']);
  assert.equal(longestRun(rest, log, '2026-12-01', '2026-12-31'), 3);
  const plain = routine({ id: 'p' });
  const log2 = logOf('p', ['2026-12-01', '2026-12-02', '2026-12-05']);
  const best = bestRunInRange(
    [rest, plain],
    { ...log, ...log2 },
    '2026-12-01',
    '2026-12-31',
    buildRoutineStartKeys([rest, plain], { ...log, ...log2 }),
  );
  assert.equal(best?.routine.id, 'r');
  assert.equal(best?.count, 3);
});

test('가장 잘한 달: 분모 없는 달은 건너뛴다', () => {
  const month = (m: number, ratio: number, denominator = 10) => ({
    month: m,
    ratio,
    completed: 0,
    denominator,
  });
  assert.equal(bestMonth([month(0, 0.5), month(1, 0.9), month(2, 1, 0)])?.month, 1);
  assert.equal(bestMonth([month(0, 0, 0)]), null);
});

test('지난 기간보다 %p 차이', () => {
  const r = routine({ id: 'a' });
  const today = noon('2026-12-31');
  const log = logOf('a', ['2026-12-21', '2026-12-28', '2026-12-29']);
  const starts = buildRoutineStartKeys([r], log);
  const now = getPeriodStat('week', [r], log, noon('2026-12-31'), today, starts);
  const prev = getPeriodStat('week', [r], log, noon('2026-12-24'), today, starts);
  // 이번 주 2/7 = 29%, 지난주 1/7 = 14% → +15
  assert.equal(periodDelta(now, prev), 15);
  const empty = getPeriodStat('week', [], log, today, today, starts);
  assert.equal(periodDelta(now, empty), null);
});

test('루틴 세부 물 높이·한 달 요약: 횟수 루틴은 부분으로 찬다', () => {
  const r = routine({ id: 'w', dailyTarget: 8, targetMode: 'atLeast' });
  const log = logOf('w', ['2026-12-01']);
  const counts = { '2026-12-01#w': 8, '2026-12-02#w': 4 };
  assert.equal(routineDayFill(r, log, counts, '2026-12-01'), 1);
  assert.equal(routineDayFill(r, log, counts, '2026-12-02'), 0.5);
  assert.equal(routineDayFill(routine({ id: 'w' }), log, counts, '2026-12-02'), 0);
  const summary = routineMonthSummary(
    r,
    log,
    counts,
    '2026-12-01',
    '2026-12-31',
    '2026-12-04',
    '2026-01-01',
  );
  assert.deepEqual(summary, { days: 4, done: 1, average: 3 });
  const plain = routineMonthSummary(
    routine({ id: 'w' }),
    log,
    undefined,
    '2026-12-01',
    '2026-12-31',
    '2026-12-04',
    '',
  );
  assert.equal(plain.average, null);
});

test('지난 기간 이맘때: 주는 7일 전, 달·해는 같은 날(말일 맞춤)', () => {
  const key = (date: Date) => toDateKey(date);
  assert.equal(key(previousSamePoint('week', noon('2027-01-02'))), '2026-12-26');
  assert.equal(key(previousSamePoint('month', noon('2027-03-31'))), '2027-02-28');
  assert.equal(key(previousSamePoint('month', noon('2027-01-02'))), '2026-12-02');
  assert.equal(key(previousSamePoint('year', noon('2028-02-29'))), '2027-02-28');
  const log = logOf('a', ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual(Object.keys(logUntil(log, '2026-12-02')).sort(), [
    '2026-12-01#a',
    '2026-12-02#a',
  ]);
});
