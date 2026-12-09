import assert from 'node:assert/strict';
import { test } from 'node:test';

import { addDays, fromDateKey, startOfWeek, toDateKey, weekdayIndex } from '../src/utils/date';

test('toDateKey/fromDateKey는 로컬 날짜로 왕복한다', () => {
  for (const key of ['2026-01-01', '2026-02-28', '2028-02-29', '2026-12-31']) {
    assert.equal(toDateKey(fromDateKey(key)), key);
  }
});

test('자정 직전·직후도 로컬 날짜 기준이다 (UTC로 밀리지 않음)', () => {
  assert.equal(toDateKey(new Date(2026, 11, 9, 0, 0, 1)), '2026-12-09');
  assert.equal(toDateKey(new Date(2026, 11, 9, 23, 59, 59)), '2026-12-09');
});

test('addDays는 월·연 경계를 넘는다', () => {
  assert.equal(toDateKey(addDays(fromDateKey('2026-12-31'), 1)), '2027-01-01');
  assert.equal(toDateKey(addDays(fromDateKey('2026-03-01'), -1)), '2026-02-28');
});

test('주는 월요일에 시작한다', () => {
  // 2026-12-09 수요일 → 12-07 월요일, 일요일은 같은 주의 마지막 날
  assert.equal(toDateKey(startOfWeek(fromDateKey('2026-12-09'))), '2026-12-07');
  assert.equal(toDateKey(startOfWeek(fromDateKey('2026-12-13'))), '2026-12-07');
  assert.equal(toDateKey(startOfWeek(fromDateKey('2026-12-14'))), '2026-12-14');
  assert.equal(weekdayIndex(fromDateKey('2026-12-07')), 0);
  assert.equal(weekdayIndex(fromDateKey('2026-12-13')), 6);
});
