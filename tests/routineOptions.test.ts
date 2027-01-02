import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  clampWaterMl,
  clampWeeklyGoal,
  maxWeeklyGoal,
  moreSummary,
  normalizeHealthWrite,
  repeatModeOf,
  repeatSummary,
  restDaysLabel,
  shouldExpandMore,
  targetSummary,
  toggleRestDay,
  weeklyGoalForMode,
} from '../src/utils/routineOptions';

test('반복 요약: 매일 · 주 N회 · 쉬는 요일을 함께 보여 준다', () => {
  assert.equal(repeatSummary(7, []), '매일');
  assert.equal(repeatSummary(3, []), '주 3회');
  assert.equal(repeatSummary(3, [0]), '주 3회 · 일 쉼');
  assert.equal(repeatSummary(7, [0, 6]), '매일 · 토·일 쉼');
  // 월요일부터 순서대로
  assert.equal(restDaysLabel([0, 1, 3]), '월·수·일');
});

test('반복 방식: 7이면 매일, 1~6이면 주 N회', () => {
  assert.equal(repeatModeOf(7), 'daily');
  assert.equal(repeatModeOf(6), 'weekly');
  assert.equal(repeatModeOf(1), 'weekly');
});

test('주 N회 최댓값은 쉬는 날을 뺀 날 수, 6을 넘지 않는다', () => {
  assert.equal(maxWeeklyGoal([]), 6);
  assert.equal(maxWeeklyGoal([0]), 6);
  assert.equal(maxWeeklyGoal([0, 6]), 5);
  assert.equal(maxWeeklyGoal([0, 1, 2, 3, 4, 5]), 1);
  assert.equal(clampWeeklyGoal(7, [0, 6]), 7); // 매일은 그대로
  assert.equal(clampWeeklyGoal(6, [0, 6]), 5);
  assert.equal(clampWeeklyGoal(0, []), 1);
});

test('반복 방식 바꾸기: 주 N회는 3회부터, 매일은 7', () => {
  assert.equal(weeklyGoalForMode('weekly', 7, []), 3);
  assert.equal(weeklyGoalForMode('weekly', 7, [0, 1, 2, 3, 4]), 2);
  assert.equal(weeklyGoalForMode('weekly', 4, []), 4);
  assert.equal(weeklyGoalForMode('daily', 3, [0]), 7);
});

test('쉬는 요일 토글: 주 N회와 함께 쓰고, N은 남은 날 수로 줄어든다', () => {
  assert.deepEqual(toggleRestDay([], 0, 3), { restDays: [0], weeklyGoal: 3 });
  assert.deepEqual(toggleRestDay([0], 0, 3), { restDays: [], weeklyGoal: 3 });
  assert.deepEqual(toggleRestDay([0, 1, 2, 3], 4, 5), { restDays: [0, 1, 2, 3, 4], weeklyGoal: 2 });
  // 매일은 쉬는 날을 늘려도 7 (매일 · 쉬는 날)
  assert.deepEqual(toggleRestDay([6], 0, 7), { restDays: [0, 6], weeklyGoal: 7 });
  // 일주일 전부는 쉴 수 없다
  assert.deepEqual(toggleRestDay([0, 1, 2, 3, 4, 5], 6, 1).restDays, [0, 1, 2, 3, 4, 5]);
});

test('목표 요약: 한 번 체크 · N회 이상 · N회 이하', () => {
  assert.equal(targetSummary(null, 'atLeast'), '한 번 체크');
  assert.equal(targetSummary(8, 'atLeast'), '8회 이상');
  assert.equal(targetSummary(1, 'atMost'), '1회 이하');
});

test('더 보기 요약과 처음 펼침', () => {
  assert.equal(moreSummary({ healthUsable: true }), '건강 앱 · 수치 기록');
  assert.equal(moreSummary({ healthUsable: false }), '수치 기록');
  assert.equal(
    moreSummary({
      healthUsable: true,
      healthLabel: '걸음',
      unit: '잔',
      healthWrite: { type: 'water', amountMl: 300 },
    }),
    '걸음 자동 완료 · 물 300mL 기록 · 단위 잔',
  );
  // 건강 앱을 못 쓰는 설치에서는 건강 항목을 보여 주지 않는다
  assert.equal(moreSummary({ healthUsable: false, healthLabel: '물', unit: '잔' }), '단위 잔');
  assert.equal(shouldExpandMore({}), false);
  assert.equal(shouldExpandMore({ unit: '쪽' }), true);
  assert.equal(shouldExpandMore({ health: { metric: 'steps', goal: 6000 } }), true);
});

test('물 기록 설정 검사', () => {
  assert.deepEqual(normalizeHealthWrite({ type: 'water', amountMl: 250 }), {
    type: 'water',
    amountMl: 250,
  });
  assert.equal(normalizeHealthWrite({ type: 'coffee', amountMl: 250 }), undefined);
  assert.equal(normalizeHealthWrite({ type: 'water', amountMl: -1 }), undefined);
  assert.equal(normalizeHealthWrite(null), undefined);
  assert.equal(clampWaterMl(10), 50);
  assert.equal(clampWaterMl(99999), 2000);
  assert.equal(clampWaterMl(333), 330);
});
