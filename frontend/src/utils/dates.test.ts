import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatApiDate, formatMinutes, groupConsecutive, minutesBetween, parseDay, parseTime, toApiDate, toApiMonth, weekdaysOf,
} from './dates.ts';

process.env.TZ = 'Asia/Ho_Chi_Minh';

test('API dates keep the local month and day east of UTC', () => {
  assert.equal(toApiMonth(new Date(2026, 9, 1)), '2026-10');
  assert.equal(toApiDate(new Date(2026, 0, 1)), '2026-01-01');
});

test('groupConsecutive splits at gaps, sorts, and crosses months', () => {
  assert.deepEqual(groupConsecutive(['2026-12-18', '2026-12-15', '2026-12-16']), [
    ['2026-12-15', '2026-12-16'],
    ['2026-12-18'],
  ]);
  assert.deepEqual(groupConsecutive(['2027-01-01', '2026-12-31']), [['2026-12-31', '2027-01-01']]);
  assert.deepEqual(groupConsecutive([]), []);
});

test('weekdaysOf treats Sunday as the end of the week', () => {
  const week = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
  assert.deepEqual(weekdaysOf(new Date(2026, 11, 14)), week);
  assert.deepEqual(weekdaysOf(new Date(2026, 11, 20)), week);
});

test('days and times from the URL or storage are validated', () => {
  assert.equal(parseDay('2026-12-15'), '2026-12-15');
  assert.equal(parseDay('2026-02-31'), null);
  assert.equal(parseDay('tomorrow'), null);
  assert.equal(parseTime('18:30')?.getHours(), 18);
  assert.equal(parseTime('25:00'), null);
  assert.equal(parseTime(undefined), null);
});

test('durations', () => {
  const at = (h: number, m: number) => new Date(2026, 0, 1, h, m);
  assert.equal(minutesBetween(at(18, 0), at(20, 30)), 150);
  assert.equal(minutesBetween(at(22, 0), at(2, 0)), null);
  assert.equal(formatMinutes(150), '2h 30m');
  assert.equal(formatMinutes(45), '45m');
});

test('unparseable API dates are shown unchanged', () => {
  assert.equal(formatApiDate('2026-12-03T08:00:00'), '3 Dec 2026');
  assert.equal(formatApiDate('03/12/2026 08:00'), '03/12/2026 08:00');
});
