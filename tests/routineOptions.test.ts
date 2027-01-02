import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  amountHelper,
  goalFootnote,
  clampWeeklyGoal,
  dailyTargetOf,
  dropsOf,
  maxWeeklyGoal,
  parseAmount,
  repeatModeOf,
  repeatSummary,
  restDaysLabel,
  showsTargetMode,
  stepAmount,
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

test('물방울 ↔ 하루 목표: 1개 + 이상 = 한 번 체크, 1개 + 이하 = 하루 1회 이하', () => {
  assert.equal(dropsOf(null), 1);
  assert.equal(dropsOf(4), 4);
  assert.equal(dropsOf(99), 20);
  assert.equal(dailyTargetOf(1, 'atLeast'), null);
  assert.equal(dailyTargetOf(1, 'atMost'), 1);
  assert.equal(dailyTargetOf(4, 'atLeast'), 4);
  assert.equal(dailyTargetOf(0, 'atLeast'), null);
  assert.equal(showsTargetMode(1, 'atLeast'), false);
  assert.equal(showsTargetMode(1, 'atMost'), true);
  assert.equal(showsTargetMode(2, 'atLeast'), true);
});

test('한 번에 양: 단위별 −/+ 간격과 직접 입력', () => {
  assert.equal(stepAmount(null, 'mL', 1), 250);
  assert.equal(stepAmount(null, 'mL', -1), null);
  assert.equal(stepAmount(500, 'mL', 1), 550);
  assert.equal(stepAmount(50, 'mL', -1), null);
  assert.equal(stepAmount(1, '잔', 1), 2);
  assert.equal(stepAmount(10, '분', -1), 9);
  assert.equal(stepAmount(10, '분', 1), 15);
  assert.equal(stepAmount(1, 'km', 1), 1.5);
  assert.equal(parseAmount('1,500', 'mL'), 1500);
  assert.equal(parseAmount('0', 'mL'), null);
  assert.equal(parseAmount('abc', 'mL'), null);
  assert.equal(parseAmount('', 'mL'), null);
});

test('한 번에 도움말: 목표를 채우면 얼마', () => {
  assert.equal(amountHelper(4, 'atLeast', 500, 'mL'), '4회 채우면 2,000 mL');
  assert.equal(amountHelper(null, 'atLeast', 500, 'mL'), '한 번 체크하면 500 mL');
  assert.equal(amountHelper(2, 'atMost', 150, 'mg'), '하루 2회까지 300 mg');
  assert.equal(amountHelper(3, 'atLeast', 1, '잔'), '3회 채우면 3잔');
  assert.equal(amountHelper(4, 'atLeast', null, 'mL'), null);
  assert.equal(amountHelper(4, 'atLeast', 500, ''), null);
});

test('goalFootnote — 목표 카드 아래 한 줄', () => {
  assert.equal(goalFootnote(4, 'atLeast', 500, 'mL'), '4번 체크하면 오늘 완료 · 하루 2,000 mL');
  assert.equal(goalFootnote(4, 'atLeast', null, 'mL'), '4번 체크하면 오늘 완료');
  assert.equal(goalFootnote(4, 'atLeast', 500, ''), '4번 체크하면 오늘 완료');
  assert.equal(goalFootnote(null, 'atLeast', 1, '잔'), '한 번 체크하면 오늘 완료 · 하루 1잔');
  assert.equal(goalFootnote(null, 'atLeast', null, ''), '한 번 체크하면 오늘 완료');
  assert.equal(goalFootnote(2, 'atMost', 150, 'mg'), '하루 2번까지 · 최대 300 mg');
  assert.equal(goalFootnote(1, 'atMost', null, ''), '하루 1번까지만 체크해요');
});
