import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  MAX_SAMPLES_PER_CHANGE,
  planHealthWrites as plan,
  popSample,
  popTypedSample,
  pruneSamples,
  pushSample,
  sampleKey,
} from '../src/utils/healthSamples';
import { DEFAULT_HEALTH_SYNC, type HealthSyncSettings } from '../src/utils/healthSync';
import { completionKey } from '../src/utils/week';
import { routine } from './helpers';

const DAY = '2027-01-02';
const water = routine({ id: 'w', unit: 'mL', amountPerAction: 250 });
const counted = routine({
  id: 'c',
  dailyTarget: 8,
  targetMode: 'atLeast',
  unit: 'mL',
  amountPerAction: 300,
});
const plain = routine({ id: 'p' });
const SYNC: HealthSyncSettings = {
  ...DEFAULT_HEALTH_SYNC,
  water: { enabled: true, routineIds: ['w', 'c', 'p'] },
};
type State = Parameters<typeof plan>[0];
const planHealthWrites = (prev: State, next: State, day: string) => plan(prev, next, day, SYNC);

test('한 번 체크 루틴: 켜면 1장 쓰고, 끄면 1장 지운다', () => {
  const before = { routines: [water, plain], completions: {} };
  const after = {
    routines: [water, plain],
    completions: { [completionKey(DAY, 'w')]: 1, [completionKey(DAY, 'p')]: 1 },
  };
  assert.deepEqual(planHealthWrites(before, after, DAY), [
    { routineId: 'w', dateKey: DAY, type: 'water', amount: 250, delta: 1 },
  ]);
  assert.deepEqual(planHealthWrites(after, before, DAY), [
    { routineId: 'w', dateKey: DAY, type: 'water', amount: 250, delta: -1 },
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

test('목표 전에도 누를 때마다 한 번 양 — 물 4회 · 500 mL', () => {
  const bottle = routine({
    id: 'b',
    dailyTarget: 4,
    targetMode: 'atLeast',
    unit: 'mL',
    amountPerAction: 500,
  });
  const key = completionKey(DAY, 'b');
  const sync = { ...DEFAULT_HEALTH_SYNC, water: { enabled: true, routineIds: ['b'] } };
  const at = (count: number) => ({ routines: [bottle], completions: {}, counts: { [key]: count } });
  assert.deepEqual(plan(at(0), at(1), DAY, sync), [
    { routineId: 'b', dateKey: DAY, type: 'water', amount: 500, delta: 1 },
  ]);
  // 꺼져 있거나 연결이 없으면 쓰지 않는다
  assert.deepEqual(plan(at(0), at(1), DAY, DEFAULT_HEALTH_SYNC), []);
  assert.deepEqual(
    plan(at(0), at(1), DAY, { ...sync, water: { enabled: false, routineIds: ['b'] } }),
    [],
  );
});

test('항목 단위로 바꾼다 — L 는 mL 로, 단위가 맞지 않으면 쓰지 않는다', () => {
  const liter = routine({ id: 'l', unit: 'L', amountPerAction: 0.5 });
  const cup = routine({ id: 'k', unit: '잔', amountPerAction: 1 });
  const coffee = routine({ id: 'f', unit: 'mg', amountPerAction: 150 });
  const calm = routine({ id: 'm', unit: '분', amountPerAction: 10 });
  const sync: HealthSyncSettings = {
    water: { enabled: true, routineIds: ['l', 'k'] },
    caffeine: { enabled: true, routineIds: ['f'] },
    mindful: { enabled: true, routineIds: ['m'] },
  };
  const routines = [liter, cup, coffee, calm];
  const done = Object.fromEntries(routines.map((item) => [completionKey(DAY, item.id), 1]));
  const plans = plan({ routines, completions: {} }, { routines, completions: done }, DAY, sync);
  assert.deepEqual(
    plans.map(({ routineId, type, amount }) => [routineId, type, amount]),
    [
      ['l', 'water', 500],
      ['f', 'caffeine', 150],
      ['m', 'mindful', 10],
    ],
  );
});

test('항목별 장부 키 — 물은 예전(v1.2.21) 키에 남은 것도 지운다', () => {
  let map = pushSample({}, completionKey(DAY, 'w'), 'old');
  map = pushSample(map, sampleKey(DAY, 'w', 'water'), 'new');
  const first = popTypedSample(map, DAY, 'w', 'water');
  assert.equal(first.uuid, 'new');
  const second = popTypedSample(first.map, DAY, 'w', 'water');
  assert.equal(second.uuid, 'old');
  assert.deepEqual(second.map, {});
  // 카페인은 예전 키를 보지 않는다
  assert.equal(popTypedSample(map, DAY, 'w', 'caffeine').uuid, undefined);
});
