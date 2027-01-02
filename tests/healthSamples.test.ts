import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_SAMPLES_PER_CHANGE,
  planHealthWrites,
  popSample,
  pruneSamples,
  pushSample,
} from '../src/utils/healthSamples';
import { completionKey } from '../src/utils/week';
import { routine } from './helpers';

const DAY = '2027-01-02';
const water = routine({ id: 'w', healthWrite: { type: 'water', amountMl: 250 } });
const counted = routine({
  id: 'c',
  dailyTarget: 8,
  targetMode: 'atLeast',
  healthWrite: { type: 'water', amountMl: 300 },
});
const plain = routine({ id: 'p' });

test('한 번 체크 루틴: 켜면 1장 쓰고, 끄면 1장 지운다', () => {
  const before = { routines: [water, plain], completions: {} };
  const after = {
    routines: [water, plain],
    completions: { [completionKey(DAY, 'w')]: 1, [completionKey(DAY, 'p')]: 1 },
  };
  assert.deepEqual(planHealthWrites(before, after, DAY), [
    { routineId: 'w', dateKey: DAY, amountMl: 250, delta: 1 },
  ]);
  assert.deepEqual(planHealthWrites(after, before, DAY), [
    { routineId: 'w', dateKey: DAY, amountMl: 250, delta: -1 },
  ]);
});

test('횟수 세기 루틴: 늘어난·줄어든 만큼', () => {
  const key = completionKey(DAY, 'c');
  const at = (count: number) => ({
    routines: [counted],
    completions: {},
    counts: count ? { [key]: count } : {},
  });
  assert.equal(planHealthWrites(at(2), at(3), DAY)[0].delta, 1);
  assert.equal(planHealthWrites(at(3), at(0), DAY)[0].delta, -3);
  assert.deepEqual(planHealthWrites(at(3), at(3), DAY), []);
  assert.equal(planHealthWrites(at(0), at(99), DAY)[0].delta, MAX_SAMPLES_PER_CHANGE);
});

test('다른 날짜의 변화는 보지 않는다 (지난 날 고치기는 건강 앱을 건드리지 않음)', () => {
  const before = { routines: [water], completions: {} };
  const after = { routines: [water], completions: { [completionKey('2027-01-01', 'w')]: 1 } };
  assert.deepEqual(planHealthWrites(before, after, DAY), []);
});

test('샘플 장부: 마지막에 쓴 것부터 꺼내고, 오늘·어제만 남긴다', () => {
  const key = completionKey(DAY, 'w');
  let map = pushSample({}, key, 'a');
  map = pushSample(map, key, 'b');
  const first = popSample(map, key);
  assert.equal(first.uuid, 'b');
  const second = popSample(first.map, key);
  assert.equal(second.uuid, 'a');
  assert.deepEqual(second.map, {});
  assert.equal(popSample(second.map, key).uuid, undefined);

  const old = pushSample(pushSample(map, '2026-12-30#w', 'x'), '2027-01-01#w', 'y');
  assert.deepEqual(Object.keys(pruneSamples(old, DAY, '2027-01-01')).sort(), ['2027-01-01#w', key]);
});

test('물 자동 완료도 켠 루틴은 쓰지 않는다 (같은 물을 두 번 세지 않게)', () => {
  const both = { ...water, health: { metric: 'water' as const, goal: 1500 } };
  const before = { routines: [both], completions: {} };
  const after = { routines: [both], completions: { [completionKey(DAY, 'w')]: 1 } };
  assert.deepEqual(planHealthWrites(before, after, DAY), []);
});
