import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatStreak, getRoutineStreak } from '../src/utils/streak';
import { logOf, noon, routine } from './helpers';

test('매일 루틴: 오늘 아직 안 했어도 어제까지 이어지면 살아 있다', () => {
  const log = logOf('r1', ['2026-12-06', '2026-12-07', '2026-12-08']);
  assert.deepEqual(getRoutineStreak(routine(), log, noon('2026-12-09')), { count: 3, unit: '일' });
});

test('매일 루틴: 오늘 하면 오늘까지 센다, 하루 빠지면 끊긴다', () => {
  const log = logOf('r1', ['2026-12-05', '2026-12-07', '2026-12-08', '2026-12-09']);
  assert.equal(getRoutineStreak(routine(), log, noon('2026-12-09')).count, 3);
});

test('쉬는 날은 건너뛰고 이어진다', () => {
  // 2026-12-06 일요일(0)을 쉬는 날로
  const r = routine({ restDays: [0] });
  const log = logOf('r1', ['2026-12-04', '2026-12-05', '2026-12-07', '2026-12-08']);
  assert.equal(getRoutineStreak(r, log, noon('2026-12-08')).count, 4);
});

test('주 n회 루틴: 목표를 채운 주를 연속으로 센다 (이번 주는 채웠을 때만)', () => {
  const r = routine({ weeklyGoal: 2 });
  // 지난 두 주(11/23주, 11/30주)는 2회씩, 이번 주(12/7주)는 1회
  const log = logOf('r1', ['2026-11-24', '2026-11-26', '2026-12-01', '2026-12-03', '2026-12-08']);
  assert.deepEqual(getRoutineStreak(r, log, noon('2026-12-09')), { count: 2, unit: '주' });
  const more = { ...log, ...logOf('r1', ['2026-12-09']) };
  assert.equal(getRoutineStreak(r, more, noon('2026-12-09')).count, 3);
});

test('formatStreak는 2 미만이면 숨긴다', () => {
  assert.equal(formatStreak({ count: 1, unit: '일' }), null);
  assert.equal(formatStreak({ count: 29, unit: '일' }), '🔥 29일');
  assert.equal(formatStreak({ count: 12, unit: '주' }), '🔥 12주');
});
