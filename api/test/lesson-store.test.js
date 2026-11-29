import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createLessonStore } from '../trainers/lesson-store.js';
import { addCredit, remainingLessons } from '../trainers/lessons.js';

test('credits survive reopening; failed writes and callers cannot mutate saved data', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lesson-store-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'lessons.json');
  const store = createLessonStore(file);
  store.update('coach', l => addCredit(l, { id: 'credit', memberId: 'member', count: 10, at: 1 }));
  assert.throws(() => store.update('coach', l => { l.credits = []; throw new Error('failure'); }));
  store.read('coach').credits.length = 0;
  assert.equal(remainingLessons(createLessonStore(file).read('coach'), 'member'), 10);
  assert.equal(remainingLessons(store.read('other-coach'), 'member'), 0);
});
