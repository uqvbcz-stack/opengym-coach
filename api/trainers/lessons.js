// Pure lesson ledger operations. Persist the returned ledger through the server's
// durable write path; never trust balances sent by a client.
export function createLedger() {
  return { version: 1, credits: [], lessons: [] };
}

function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}

export function remainingLessons(ledger, memberId) {
  return ledger.credits.filter(x => x.memberId === memberId).reduce((n, x) => n + x.count, 0)
    - ledger.lessons.filter(x => x.memberId === memberId && x.status === 'completed').length;
}

export function addCredit(ledger, { id, memberId, count, at }) {
  requireValue(typeof id === 'string' && id && typeof memberId === 'string' && memberId, 'invalid-credit');
  requireValue(Number.isSafeInteger(count) && count > 0 && count <= 10000, 'invalid-count');
  requireValue(!ledger.credits.some(x => x.id === id), 'duplicate-credit');
  requireValue(Number.isFinite(at), 'invalid-time');
  return { ...ledger, credits: [...ledger.credits, { id, memberId, count, at }] };
}

export function scheduleLesson(ledger, { id, memberId, start, end, focus, routineId }) {
  requireValue(typeof id === 'string' && id && typeof memberId === 'string' && memberId, 'invalid-lesson');
  requireValue(!ledger.lessons.some(x => x.id === id), 'duplicate-lesson');
  requireValue(Number.isFinite(start) && Number.isFinite(end) && end - start >= 300000 && end - start <= 28800000 && Math.abs(start) <= 8640000000000000 && Math.abs(end) <= 8640000000000000, 'invalid-time');
  requireValue(!ledger.lessons.some(x => x.status !== 'cancelled' && start < x.end && end > x.start), 'schedule-conflict');
  return { ...ledger, lessons: [...ledger.lessons, { id, memberId, start, end, status: 'scheduled', routineId: typeof routineId === 'string' ? routineId : '', focus: typeof focus === 'string' ? focus.trim().slice(0, 300) : '' }] };
}

export function setLessonStatus(ledger, id, status, at) {
  requireValue(status === 'completed' || status === 'cancelled', 'invalid-status');
  const lesson = ledger.lessons.find(x => x.id === id);
  requireValue(lesson, 'lesson-not-found');
  if (lesson.status === status) return ledger; // Retried confirmations never debit twice.
  requireValue(lesson.status === 'scheduled', 'lesson-already-closed');
  requireValue(Number.isFinite(at), 'invalid-time');
  if (status === 'completed') {
    requireValue(at >= lesson.start, 'lesson-not-started');
    requireValue(remainingLessons(ledger, lesson.memberId) > 0, 'no-credits');
  }
  return { ...ledger, lessons: ledger.lessons.map(x => x.id === id ? { ...x, status, closedAt: at, statusHistory:[...(x.statusHistory||[]),{status,at}] } : x) };
}

export function restoreLesson(ledger,id) {
 const lesson=ledger.lessons.find(l=>l.id===id)
 requireValue(lesson&&lesson.status==='cancelled','lesson-already-closed')
 const others={...ledger,lessons:ledger.lessons.filter(l=>l.id!==id)}
 return scheduleLesson(others,{...lesson,id})
}

export function reopenLesson(ledger,id,at) {
 const lesson=ledger.lessons.find(l=>l.id===id)
 requireValue(lesson,'lesson-not-found')
 if(lesson.status==='scheduled')return ledger
 requireValue(lesson.status==='completed','lesson-already-closed')
 requireValue(Number.isFinite(at),'invalid-time')
 return {...ledger,lessons:ledger.lessons.map(l=>{if(l.id!==id)return l;const {closedAt,...rest}=l;return {...rest,status:'scheduled',statusHistory:[...(l.statusHistory?.length?l.statusHistory:[{status:'completed',at:closedAt||l.end}]),{status:'reopened',at}]}})}
}
