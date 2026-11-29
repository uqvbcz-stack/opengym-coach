import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLedger, addCredit, remainingLessons, scheduleLesson, setLessonStatus } from '../trainers/lessons.js';

test('confirmation consumes one credit, retry is idempotent, cancellation consumes none', () => {
  let ledger = addCredit(createLedger(), { id: 'c1', memberId: 'm1', count: 2, at: 0 });
  ledger = scheduleLesson(ledger, { id: 'l1', memberId: 'm1', start: 100, end: 300100 });
  assert.equal(remainingLessons(ledger, 'm1'), 2);
  const completed = setLessonStatus(ledger, 'l1', 'completed', 200);
  assert.equal(remainingLessons(completed, 'm1'), 1);
  assert.equal(setLessonStatus(completed, 'l1', 'completed', 300), completed);
  assert.equal(remainingLessons(ledger, 'm1'), 2);
  ledger = scheduleLesson(completed, { id: 'l2', memberId: 'm1', start: 300100, end: 600100 });
  ledger = setLessonStatus(ledger, 'l2', 'cancelled', 200);
  assert.equal(remainingLessons(ledger, 'm1'), 1);
  assert.throws(() => setLessonStatus(ledger, 'l2', 'completed', 300), /already-closed/);
});

test('blocks overlapping appointments and completion without credits', () => {
  const ledger = scheduleLesson(createLedger(), { id: 'l1', memberId: 'm1', start: 100, end: 300100 });
  assert.throws(() => scheduleLesson(ledger, { id: 'l2', memberId: 'm2', start: 150, end: 300150 }), /conflict/);
  assert.throws(() => setLessonStatus(ledger, 'l1', 'completed', 200), /no-credits/);
  assert.throws(() => scheduleLesson(ledger, { id: 'l2', memberId: 'm1', start: 200, end: 100 }), /invalid-time/);
});
