import { randomUUID } from 'node:crypto';
import { addCredit, scheduleLesson, setLessonStatus, remainingLessons } from './lessons.js';

export function lessonRoutes({ json, readBody, org, helpers, store }) {
  const { guard, pausedWhy } = helpers;
  const isTrainer = uid => { const r = org.rolesOf(uid); return r.freeTrainer || r.staff.some(s => s.role === 'trainer' && org.activeGym(s.gymId)); };
  const connection = (uid, mid) => (isTrainer(uid) && (store.read(uid).contacts || []).some(c => c.id === mid && !c.archived)) || org.get().grants.some(g => g.kind === 'trainer' && g.granteeId === uid && g.memberId === mid && g.status === 'active' && !pausedWhy(g));
  const allowed = (res, uid, mid) => {
    if (connection(uid, mid)) return true;
    json(res, 404, { code: 'not-found', error: 'no active member connection' });
    return false;
  };
  const execute = (res, fn) => {
    try { json(res, 200, fn()); }
    catch (e) {
      const codes = ['invalid-credit', 'invalid-count', 'duplicate-credit', 'invalid-time', 'invalid-lesson', 'duplicate-lesson', 'schedule-conflict', 'invalid-status', 'lesson-not-found', 'lesson-already-closed', 'lesson-not-started', 'no-credits'];
      if (!codes.includes(e.message)) throw e;
      json(res, 409, { code: e.message, error: e.message });
    }
  };
  return {
    'POST /api/trainer/contacts': guard('trainer.ops', async (req, res, user) => {
      const roles = org.rolesOf(user.id);
      if (!roles.freeTrainer && !roles.staff.some(s => s.role === 'trainer' && org.activeGym(s.gymId))) return json(res, 403, { code: 'not-trainer' });
      const b = await readBody(req);
      const clean = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, '').trim().slice(0, n) : '';
      const name = clean(b.name, 80);
      if (!name) return json(res, 400, { code: 'invalid-name' });
      const number = (value, min, max) => { if (value === '' || value == null) return null; const n = Number(value); return Number.isFinite(n) && n >= min && n <= max ? n : null; };
      for (const [key, min, max] of [['age', 1, 120], ['height', 50, 260], ['weight', 10, 500]]) if (b[key] !== '' && b[key] != null && (number(b[key], min, max) == null || (key === 'age' && !Number.isInteger(Number(b[key]))))) return json(res, 400, { code: 'invalid-profile' });
      const contact = { gender: ['female', 'male', 'other', 'unspecified'].includes(b.gender) ? b.gender : 'unspecified', age: number(b.age, 1, 120), height: number(b.height, 50, 260), weight: number(b.weight, 10, 500), id: 'contact_' + randomUUID(), name, phone: clean(b.phone, 40), goal: clean(b.goal, 300), notes: clean(b.notes, 1000), created: Date.now() };
      store.update(user.id, l => ({ ...l, contacts: [...(l.contacts || []), contact] }));
      json(res, 200, { contact });
    }),
    'POST /api/trainer/contacts/remove': guard('trainer.ops', async (req, res, user) => {
      const b = await readBody(req);
      if (!isTrainer(user.id)) return json(res, 403, { code: 'not-trainer' });
      if (!(store.read(user.id).contacts || []).some(c => c.id === b.id && !c.archived)) return json(res, 404, { code: 'not-found' });
      store.update(user.id, l => ({ ...l, contacts: l.contacts.map(c => c.id === b.id ? { ...c, archived: true } : c), lessons: l.lessons.map(x => x.memberId === b.id && x.status === 'scheduled' ? { ...x, status: 'cancelled', closedAt: Date.now() } : x) }));
      json(res, 200, { ok: true });
    }),
    'GET /api/sharing/lessons': guard('sharing.read', async (req, res, user) => {
      const trainerIds = [...new Set(org.get().grants.filter(g => g.memberId === user.id && connection(g.granteeId, user.id)).map(g => g.granteeId))];
      json(res, 200, { trainers: trainerIds.map(id => {
        const ledger = store.read(id);
        return { trainerId: id, remaining: remainingLessons(ledger, user.id), lessons: ledger.lessons.filter(l => l.memberId === user.id) };
      }) });
    }),
    'GET /api/trainer/lessons': guard('trainer.list', async (req, res, user) => {
      if (!isTrainer(user.id)) return json(res, 403, { code: 'not-trainer' });
      const ledger = store.read(user.id);
      const ids = [...new Set(org.get().grants.filter(g => g.granteeId === user.id && connection(user.id, g.memberId)).map(g => g.memberId)), ...(ledger.contacts || []).filter(c => !c.archived).map(c => c.id)];
      json(res, 200, { contacts: (ledger.contacts || []).filter(c => !c.archived), lessons: ledger.lessons.filter(l => ids.includes(l.memberId)), credits: ledger.credits.filter(c => ids.includes(c.memberId)), balances: Object.fromEntries(ids.map(id => [id, remainingLessons(ledger, id)])) });
    }),
    'POST /api/trainer/lessons/credits': guard('trainer.ops', async (req, res, user) => {
      const b = await readBody(req);
      if (!allowed(res, user.id, b.memberId)) return;
      execute(res, () => { const ledger = store.update(user.id, l => addCredit(l, { id: b.id || randomUUID(), memberId: b.memberId, count: b.count, at: Date.now() })); return { remaining: remainingLessons(ledger, b.memberId) }; });
    }),
    'POST /api/trainer/lessons/schedule': guard('trainer.ops', async (req, res, user) => {
      const b = await readBody(req);
      if (!allowed(res, user.id, b.memberId)) return;
      execute(res, () => { const id = randomUUID(); store.update(user.id, l => scheduleLesson(l, { id, memberId: b.memberId, start: b.start, end: b.end, focus: b.focus })); return { id }; });
    }),
    'POST /api/trainer/lessons/status': guard('trainer.ops', async (req, res, user) => {
      const b = await readBody(req);
      const lesson = store.read(user.id).lessons.find(l => l.id === b.id);
      if (!lesson || !allowed(res, user.id, lesson.memberId)) { if (!lesson) json(res, 404, { code: 'not-found' }); return; }
      execute(res, () => { store.update(user.id, l => setLessonStatus(l, b.id, b.status, Date.now())); return { ok: true }; });
    })
  };
}
