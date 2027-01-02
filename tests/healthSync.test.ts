import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  DEFAULT_HEALTH_SYNC,
  formatAmount,
  healthAmountFor,
  healthSyncConflict,
  healthSyncNeedsRoutine,
  healthSyncSubtitle,
  legacyHealthWriteIds,
  mergeLegacyHealthWrite,
  normalizeAmountFields,
  normalizeHealthSync,
  syncTargetsFor,
  toggleSyncRoutine,
} from '../src/utils/healthSync';
import { routine } from './helpers';

test('예전 단위(unit)는 그대로 단위로 — 양이 없으면 양은 비운다', () => {
  assert.deepEqual(normalizeAmountFields({ unit: '잔' }), { unit: '잔' });
  assert.deepEqual(normalizeAmountFields({ unit: '  쪽 ' }), { unit: '쪽' });
  assert.deepEqual(normalizeAmountFields({}), {});
  assert.deepEqual(normalizeAmountFields({ unit: 'mL', amountPerAction: 500 }), {
    unit: 'mL',
    amountPerAction: 500,
  });
  assert.deepEqual(normalizeAmountFields({ unit: 'mL', amountPerAction: -3 }), { unit: 'mL' });
});

test('예전 healthWrite(물 N mL) → 한 번에 N mL (다른 단위는 지킨다)', () => {
  const legacy = { type: 'water', amountMl: 500 };
  assert.deepEqual(normalizeAmountFields({ healthWrite: legacy }), {
    unit: 'mL',
    amountPerAction: 500,
  });
  assert.deepEqual(normalizeAmountFields({ unit: 'mL', healthWrite: legacy }), {
    unit: 'mL',
    amountPerAction: 500,
  });
  assert.deepEqual(normalizeAmountFields({ unit: 'L', healthWrite: legacy }), {
    unit: 'L',
    amountPerAction: 0.5,
  });
  // 잔으로 그날 수치를 남기던 루틴 — 단위를 바꾸지 않는다
  assert.deepEqual(normalizeAmountFields({ unit: '잔', healthWrite: legacy }), { unit: '잔' });
  // 이미 양이 있으면 그대로
  assert.deepEqual(
    normalizeAmountFields({ unit: 'mL', amountPerAction: 300, healthWrite: legacy }),
    { unit: 'mL', amountPerAction: 300 },
  );
  assert.deepEqual(normalizeAmountFields({ healthWrite: { type: 'coffee', amountMl: 5 } }), {});
});

test('예전 healthWrite 루틴 → 설정 › 건강 앱 연동 › 물', () => {
  const ids = legacyHealthWriteIds([
    { id: 'a', healthWrite: { type: 'water', amountMl: 250 } },
    { id: 'b' },
    { id: 'c', healthWrite: { type: 'water', amountMl: 0 } },
    null,
  ]);
  assert.deepEqual(ids, ['a']);
  assert.deepEqual(legacyHealthWriteIds(undefined), []);
  const merged = mergeLegacyHealthWrite(DEFAULT_HEALTH_SYNC, ids);
  assert.deepEqual(merged.water, { enabled: true, routineIds: ['a'] });
  assert.deepEqual(merged.caffeine, DEFAULT_HEALTH_SYNC.caffeine);
  // 이미 연결된 루틴과 합친다 (겹치지 않게)
  assert.deepEqual(
    mergeLegacyHealthWrite(
      { ...DEFAULT_HEALTH_SYNC, water: { enabled: false, routineIds: ['a', 'z'] } },
      ['a'],
    ).water,
    { enabled: true, routineIds: ['a', 'z'] },
  );
  assert.equal(mergeLegacyHealthWrite(DEFAULT_HEALTH_SYNC, []), DEFAULT_HEALTH_SYNC);
});

test('저장된 건강 앱 연동 설정 검사', () => {
  assert.deepEqual(normalizeHealthSync(undefined), DEFAULT_HEALTH_SYNC);
  assert.deepEqual(
    normalizeHealthSync({ water: { enabled: true, routineIds: ['a', 'a', 3, ''] }, caffeine: 'x' }),
    { ...DEFAULT_HEALTH_SYNC, water: { enabled: true, routineIds: ['a'] } },
  );
  assert.deepEqual(toggleSyncRoutine({ enabled: true, routineIds: ['a'] }, 'b').routineIds, [
    'a',
    'b',
  ]);
  assert.deepEqual(toggleSyncRoutine({ enabled: true, routineIds: ['a'] }, 'a').routineIds, []);
});

test('양 바꾸기 · 같은 것으로 자동 완료하면 못 고른다', () => {
  assert.equal(healthAmountFor('water', { unit: 'mL', amountPerAction: 500 }), 500);
  assert.equal(healthAmountFor('water', { unit: 'L', amountPerAction: 1.5 }), 1500);
  assert.equal(healthAmountFor('water', { unit: '잔', amountPerAction: 2 }), null);
  assert.equal(healthAmountFor('water', { unit: 'mL' }), null);
  assert.equal(healthAmountFor('caffeine', { unit: 'mg', amountPerAction: 150 }), 150);
  assert.equal(healthAmountFor('mindful', { unit: '분', amountPerAction: 10 }), 10);

  const auto = routine({
    id: 'w',
    unit: 'mL',
    amountPerAction: 500,
    health: { metric: 'water', goal: 1500 },
  });
  assert.notEqual(healthSyncConflict('water', auto), null);
  assert.equal(healthSyncConflict('caffeine', auto), null);
  const sync = { ...DEFAULT_HEALTH_SYNC, water: { enabled: true, routineIds: ['w'] } };
  assert.deepEqual(syncTargetsFor(sync, auto), []);
});

test('설정 목록 한 줄 요약', () => {
  const bottle = routine({ id: 'w', title: '물 2L 마시기', unit: 'mL', amountPerAction: 500 });
  const cup = routine({ id: 'k', title: '차 마시기', unit: '잔', amountPerAction: 1 });
  assert.equal(
    healthSyncSubtitle('water', { enabled: true, routineIds: ['w'] }, [bottle]),
    '물 2L 마시기 · 한 번에 500 mL',
  );
  assert.equal(
    healthSyncSubtitle('water', { enabled: false, routineIds: [] }, [bottle]),
    '연결할 루틴 고르기',
  );
  // 켰는데 루틴을 안 고르고 닫았거나, 연결한 루틴을 다 지웠으면 — 주의 안내
  assert.equal(
    healthSyncSubtitle('water', { enabled: true, routineIds: [] }, [bottle]),
    '루틴을 연결해 주세요',
  );
  assert.equal(
    healthSyncSubtitle('water', { enabled: true, routineIds: ['gone'] }, [bottle]),
    '루틴을 연결해 주세요',
  );
  assert.equal(healthSyncNeedsRoutine({ enabled: true, routineIds: [] }, [bottle]), true);
  assert.equal(healthSyncNeedsRoutine({ enabled: true, routineIds: ['gone'] }, [bottle]), true);
  assert.equal(healthSyncNeedsRoutine({ enabled: false, routineIds: [] }, [bottle]), false);
  assert.equal(healthSyncNeedsRoutine({ enabled: true, routineIds: ['w'] }, [bottle]), false);
  assert.equal(
    healthSyncSubtitle('water', { enabled: true, routineIds: ['k'] }, [cup]),
    '차 마시기 · 한 번에 양 정하기',
  );
  assert.equal(
    healthSyncSubtitle('water', { enabled: true, routineIds: ['w', 'gone'] }, [bottle]),
    '물 2L 마시기 · 한 번에 500 mL',
  );
  assert.equal(formatAmount(2000, 'mL'), '2,000 mL');
  assert.equal(formatAmount(2, '잔'), '2잔');
  assert.equal(formatAmount(1.5, 'km'), '1.5 km');
});
