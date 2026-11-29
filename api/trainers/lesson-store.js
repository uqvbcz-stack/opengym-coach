import fs from 'node:fs';
import { atomicWrite } from '../durable.js';
import { createLedger } from './lessons.js';

export function createLessonStore(file) {
  let data = {};
  if (file && fs.existsSync(file)) data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    read(trainerId) { return structuredClone(data[trainerId] || createLedger()); },
    update(trainerId, fn) {
      const ledger = fn(structuredClone(data[trainerId] || createLedger()));
      const next = { ...data, [trainerId]: ledger };
      if (file) atomicWrite(file, JSON.stringify(next), 0o600);
      data = next;
      return structuredClone(ledger);
    }
  };
}
