import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getPeriodRange, getPeriodStat } from '../src/utils/periods';
import { logOf, noon, routine } from './helpers';

test('기간 경계: 주(월~일), 월, 연', () => {
  const today = noon('2026-12-09');
  const week = getPeriodRange('week', today);
  assert.equal(week.startKey, '2026-12-07');
  assert.equal(week.lastKey, '2026-12-13');
  assert.equal(week.elapsedDays, 3);
  const month = getPeriodRange('month', today);
  assert.equal(month.startKey, '2026-12-01');
  assert.equal(month.lastKey, '2026-12-31');
  assert.equal(month.elapsedDays, 9);
  const year = getPeriodRange('year', today);
  assert.equal(year.startKey, '2026-01-01');
  assert.equal(year.lastKey, '2026-12-31');
});

test('월간 분모는 지나간 날 수, 만든 날 이전은 빼고 센다', () => {
  const today = noon('2026-12-09');
  const r = routine({ createdAt: new Date(2026, 11, 5, 8).getTime() });
  const log = logOf('r1', ['2026-12-05', '2026-12-06', '2026-12-09']);
  const stat = getPeriodStat('month', [r], log, today).routines[0];
  assert.equal(stat.denominator, 5); // 12/5 ~ 12/9
  assert.equal(stat.count, 3);
  assert.equal(stat.startKey, '2026-12-05');
});

test('주간 분모: 쉬는 날을 빼고 목표를 줄인다 (매일 + 주말 쉼 → 5회)', () => {
  const r = routine({ restDays: [0, 6] });
  const stat = getPeriodStat('week', [r], {}, noon('2026-12-09')).routines[0];
  assert.equal(stat.denominator, 5);
});

test('주간 분모: 이번 주 중간에 만들면 남은 날만큼만 목표로 삼는다', () => {
  const r = routine({ createdAt: new Date(2026, 11, 11, 8).getTime() }); // 금요일
  const stat = getPeriodStat('week', [r], {}, noon('2026-12-11')).routines[0];
  assert.equal(stat.denominator, 3); // 금·토·일
});

test('만든 날보다 먼저 체크한 기록이 있으면 그날부터 센다', () => {
  const r = routine({ createdAt: new Date(2026, 11, 8, 8).getTime() });
  const log = logOf('r1', ['2026-12-03']);
  const stat = getPeriodStat('month', [r], log, noon('2026-12-09')).routines[0];
  assert.equal(stat.startKey, '2026-12-03');
  assert.equal(stat.denominator, 7);
});
