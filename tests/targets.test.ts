import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  countLabel,
  doneIntensity,
  isRestDay,
  isTargetFailed,
  isTargetMet,
  normalizeRestDays,
  resolveCompletions,
} from '../src/utils/targets';
import { completionKey } from '../src/utils/week';
import { routine } from './helpers';

const atLeast = routine({ dailyTarget: 3, targetMode: 'atLeast' });
const atMost = routine({ id: 'coffee', dailyTarget: 1, targetMode: 'atMost' });

test('이상 목표: N회 이상이면 달성, 넘길수록 진해진다', () => {
  assert.equal(isTargetMet(atLeast, 2), false);
  assert.equal(isTargetMet(atLeast, 3), true);
  assert.equal(doneIntensity(atLeast, 3), 0.6);
  assert.equal(doneIntensity(atLeast, 5), 1);
  assert.equal(countLabel(atLeast, 2), '2/3회');
});

test('이하 목표: 0회도 달성, N회 넘기면 실패', () => {
  assert.equal(isTargetMet(atMost, 0), true);
  assert.equal(isTargetMet(atMost, 2), false);
  assert.equal(countLabel(atMost, 1), '1/1회 이하');
  assert.equal(countLabel(atMost, 2), '2/1회 초과');
  assert.equal(isTargetFailed(atMost, 2, '2026-12-09', '2026-12-09'), true);
});

test('이상 목표 실패는 지난 날에 시도만 하고 못 채운 날', () => {
  assert.equal(isTargetFailed(atLeast, 1, '2026-12-08', '2026-12-09'), true);
  assert.equal(isTargetFailed(atLeast, 1, '2026-12-09', '2026-12-09'), false);
  assert.equal(isTargetFailed(atLeast, 0, '2026-12-08', '2026-12-09'), false);
});

test('쉬는 날 정리와 판정 (0=일)', () => {
  assert.deepEqual(normalizeRestDays([6, 0, 0, 9, 1.5]), [0, 6]);
  assert.equal(normalizeRestDays([0, 1, 2, 3, 4, 5, 6]), undefined);
  assert.equal(isRestDay(routine({ restDays: [0] }), '2026-12-06'), true);
  assert.equal(isRestDay(routine({ restDays: [0] }), '2026-12-07'), false);
});

test('resolveCompletions: 이하 루틴은 만든 날부터 오늘까지 N회 이하인 날을 채운다', () => {
  const r = { ...atMost, createdAt: new Date(2026, 11, 7, 9).getTime() };
  const counts = { [completionKey('2026-12-08', 'coffee')]: 2 };
  const stale = { [completionKey('2026-12-01', 'coffee')]: 1 as const };
  const log = resolveCompletions([r], stale, counts, '2026-12-09');
  assert.deepEqual(Object.keys(log).sort(), [
    completionKey('2026-12-07', 'coffee'),
    completionKey('2026-12-09', 'coffee'),
  ]);
});

test('resolveCompletions: 이하 루틴이 없으면 로그를 그대로 돌려준다', () => {
  const log = { [completionKey('2026-12-09', 'r1')]: 1 as const };
  assert.equal(resolveCompletions([atLeast], log, {}, '2026-12-09'), log);
});
