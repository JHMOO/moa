import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildRoutineStartKeys } from '../src/utils/periods';
import { dayRatios, maxStreakAcross, quarterSummaries, yearMonthBuckets } from '../src/utils/stats';
import { logOf, noon, routine } from './helpers';

test('가장 긴 연속 기록: 주간 목표 루틴은 주를 7일로 환산해 견준다', () => {
  const today = noon('2026-12-16');
  const daily = routine({ id: 'd', weeklyGoal: 7 });
  const weekly = routine({ id: 'w', weeklyGoal: 3 });
  const log = {
    ...logOf('d', ['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16']),
    ...logOf('w', [
      // 이번 주(12/14~) 3회 → 1주
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      // 지난주(12/7~13) 3회 → 2주
      '2026-12-07',
      '2026-12-08',
      '2026-12-09',
    ]),
  };
  assert.deepEqual(maxStreakAcross([daily], log, today), { count: 4, unit: '일' });
  assert.deepEqual(maxStreakAcross([daily, weekly], log, today), { count: 2, unit: '주' });
  assert.deepEqual(maxStreakAcross([], log, today), { count: 0, unit: '일' });
});

test('날짜별 달성률: 그날 시작한 루틴만 세고 미래는 0', () => {
  const r1 = routine({ id: 'r1' }); // 2026-01-01 생성
  const r2 = routine({ id: 'r2', createdAt: new Date(2026, 11, 10, 8).getTime() }); // 12/10 생성
  const log = logOf('r1', ['2026-12-08']);
  const startKeys = buildRoutineStartKeys([r1, r2], log);
  const ratios = dayRatios(
    log,
    [r1, r2],
    [
      { dateKey: '2026-12-08', isFuture: false },
      { dateKey: '2026-12-09', isFuture: false },
      { dateKey: '2026-12-10', isFuture: true },
    ],
    startKeys,
  );
  assert.deepEqual(ratios, [1, 0, 0]);
});

test('12개월 버킷과 분기 요약: 월간 집계를 그대로 더한다', () => {
  const today = noon('2026-12-16');
  const r = routine({ createdAt: new Date(2026, 10, 1, 8).getTime() }); // 11/1 생성
  const log = logOf('r1', ['2026-12-01', '2026-12-02']);
  const months = yearMonthBuckets([r], log, 2026, today);
  assert.equal(months.length, 12);
  assert.equal(months[0].denominator, 0); // 1월 — 만들기 전
  assert.equal(months[10].denominator, 30); // 11월 1~30일
  assert.equal(months[10].completed, 0);
  assert.equal(months[11].denominator, 31); // 12월 1~31일
  assert.equal(months[11].completed, 2);

  const quarters = quarterSummaries(months);
  assert.equal(quarters[0].denominator, 0);
  assert.equal(quarters[3].completed, 2);
  assert.equal(quarters[3].denominator, 61);
  assert.equal(Math.round(quarters[3].ratio * 100), 3);
});
