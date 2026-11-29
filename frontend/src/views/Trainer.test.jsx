// @vitest-environment happy-dom
// The trainer dashboard: the list with its flags and week dots, the detail with only what was
// shared, assigning to several at once, the gym lead's view, and nobody else getting in.
import React, { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
let TrainerPage   // imported fresh per test: the page keeps the last list for 15 s, and the gym lead's is empty

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({ answers: {}, calls: [], posts: [], sheets: [], toasts: [], navs: [], params: {}, search: '', config: null }))
vi.mock('../lib/api.js', () => ({
  api: (path, opts) => {
    const key = path.split('?')[0]
    mocks.calls.push(path)
    if (opts?.method === 'POST') { mocks.posts.push([key, JSON.parse(opts.body)]); return Promise.resolve(mocks.answers['POST ' + key] || { ok: true }) }
    return key in mocks.answers ? Promise.resolve(typeof mocks.answers[key] === 'function' ? mocks.answers[key](path) : mocks.answers[key]) : Promise.reject(Object.assign(new Error('nope'), { data: { code: 'not-found' } }))
  }
}))
vi.mock('../store/useStore.js', () => {
  const snap = () => ({ user: { id: 'u_marco', name: 'Marco' }, config: mocks.config, S: { coachEnabled:true, lang: 'en', routines: [{ id: 'm1', name: 'Strong 5x5', ex: [{ id: '0025' }] }] } })
  const useStore = selector => selector ? selector(snap()) : snap()
  useStore.getState = snap
  return { useStore }
})
vi.mock('../store/useUI.js', () => {
  const snap = () => ({ toast: m => mocks.toasts.push(m), openSheet: render => mocks.sheets.push(render) })
  const useUI = selector => selector ? selector(snap()) : snap()
  useUI.getState = snap
  return { useUI }
})
vi.mock('react-router-dom', () => ({
  useLocation: () => ({ search: mocks.search, pathname: '/trainer' }), useNavigate: () => to => mocks.navs.push(to),
  useParams: () => mocks.params, Navigate: ({ to }) => { mocks.navs.push('redirect:' + to); return null },
}))
vi.mock('../sheets.jsx', () => ({ confirmSheet: vi.fn() }))

const mounted = []
function render(el) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  mounted.push(root)
  act(() => root.render(el))
  return host
}
const settle = () => act(() => new Promise(r => setTimeout(r, 0)))
async function openMembers(host) { await settle(); const entry = byText(host, 'Member management'); if (entry) { await click(entry); await settle() } }
const click = el => act(() => { el.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
const byText = (host, text) => [...host.querySelectorAll('button')].find(b => b.textContent.trim() === text || b.querySelector('.lrow-t')?.textContent === text)
const today = new Date().toISOString().slice(0, 10)
const lv = (o = {}) => ({ metrics: 'view', workouts: 'view', plans: 'apply', bodyweight: 'off', measurements: 'off', photos: 'off', notes: 'off', nutrition: 'off', ...o })

beforeEach(async () => {
  vi.resetModules()
  TrainerPage = (await import('./Trainer.jsx')).default
  document.body.innerHTML = ''
  for (const k of ['calls', 'posts', 'sheets', 'toasts', 'navs']) mocks[k].length = 0
  mocks.params = {}; mocks.search = ''
  mocks.config = { trainers: { on: true, roles: { trainer: true, lead: false } } }
  mocks.answers = {
    '/api/trainer/members': { today, leads: [], requests: 0, members: [
      { grantId: 'g1', member: { id: 'u_lea', name: 'Lea Sommer' }, gym: null, levels: lv(), paused: null, since: 1, exNames: [],
        summary: { shares: ['metrics'], lastWorkout: today, streak: 11, week: { done: 2, planned: 4 }, flags: [{ kind: 'pr', n: 2 }] } },
      { grantId: 'g2', member: { id: 'u_tim', name: 'Tim Roth' }, gym: null, levels: lv({ plans: 'suggest' }), paused: null, since: 1, exNames: [],
        summary: { shares: ['metrics'], lastWorkout: '2026-10-01', streak: 0, week: { done: 0, planned: 2 }, flags: [{ kind: 'inactive', days: 30 }] } },
      { grantId: 'g3', member: { id: 'u_jo', name: 'Jo Keller' }, gym: null, levels: lv({ plans: 'off' }), paused: 'left-gym', since: 1, exNames: [], summary: { flags: [] } },
    ] },
    '/api/trainer': { gyms: [], canInviteFree: true, codes: [], requests: [{ id: 'gr9', member: { id: 'u_mia', name: 'Mia' }, scopes: { metrics: 'view' } }], members: [] },
    '/api/trainer/member': { member: { id: 'u_lea', name: 'Lea Sommer' }, today, levels: lv(), grants: [{ id: 'g1', kind: 'trainer', gym: null }],
      shared: ['metrics', 'workouts', 'plans'], unit: 'kg', customEx: [],
      metrics: { lastWorkout: today, streak: 11, week: { done: 2, planned: 4 }, perWeek: 2.5, flags: [], stats: { weeks: [{ week: today, sessions: 2 }] } },
      workouts: { list: [{ id: 'w1', d: today, name: 'Push A', entries: [], prs: [], volume: 900, sets: 6, mins: 45 }], next: null },
      plans: { routines: [{ id: 'tr_1', name: 'Strong 5x5', ex: [{ id: '0025' }], _by: { kind: 'trainer', name: 'Marco' }, origin: { kind: 'trainer' } }], week: { 1: ['tr_1'] }, dayPlan: {}, weekStart: 1 },
      comments: [{ id: 'c1', workoutId: 'w1', text: 'Lovely bench', at: 1, seen: true }], suggestions: [], changes: [] },
  }
})
afterEach(() => { for (const r of mounted.splice(0)) act(() => r.unmount()) })

describe('private local coaching dashboard', () => {
  beforeEach(() => localStorage.clear())
  it('shows the local timetable without a trainer server role', async () => {
    mocks.config = {}
    const host = render(<TrainerPage />)
    await settle()
    expect(host.querySelectorAll('.coach-time-slot').length).toBe(14)
    expect(byText(host, 'Member management')).toBeUndefined()
    expect(mocks.calls).toEqual([])
  })
  it('lists private profiles and offers manual registration without invitation codes', async () => {
    const { api } = await import('../lib/coaching-local.js')
    await api('/api/trainer/contacts', { method:'POST', body:JSON.stringify({ name:'Private Alex' }) })
    mocks.search='?panel=members'
    const host = render(<TrainerPage />)
    await openMembers(host)
    expect(host.textContent).toContain('Private Alex')
    expect(byText(host,'Connect a member')).toBeUndefined()
    await click(byText(host,'Create member profile'))
    expect(host.querySelector('input[placeholder="Enter member name"]')).toBeTruthy()
    expect(host.querySelector('input[placeholder="Years"]')).toBeTruthy()
  })
  it('uses overview, sessions, plan and credits tabs without a duplicate member selector', async () => {
    const { api } = await import('../lib/coaching-local.js')
    const { contact } = await api('/api/trainer/contacts', { method:'POST', body:JSON.stringify({ name:'Private Sam' }) })
    mocks.params={id:contact.id}
    const host=render(<TrainerPage />)
    await settle(); await settle()
    expect(host.textContent).toContain('Profile overview')
    expect(host.textContent).toContain('Training sessions')
    expect(host.textContent).toContain('Credit management')
    await click(byText(host,'Credit management'))
    await settle()
    expect(host.querySelectorAll('select').length).toBe(0)
    expect(host.querySelectorAll('.coach-time-slot').length).toBe(0)
  })
})
