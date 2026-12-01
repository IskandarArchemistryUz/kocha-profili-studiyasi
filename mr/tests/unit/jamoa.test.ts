import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { blankProject, type Project } from '../../src/core/doc';
import { putProject, _reset } from '../../src/storage/db';
import * as cloud from '../../src/storage/cloud';
import { setVia } from '../../src/storage/via';
import { teamKey, listComments, addComment, patchComment, delComment, setAssign, STATUSES } from '../../src/storage/collab';
import { unitAt, type Unit } from '../../src/core/units';
import { statusName } from '../../src/ui/teamui';

const wipe = async () => { await _reset(); await new Promise(ok => { const r = indexedDB.deleteDatabase('archemistry-mr'); r.onsuccess = r.onerror = r.onblocked = () => ok(null); }); };
let doc: Project, calls: string[], bodies: unknown[];
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
beforeEach(async () => {
  await wipe(); doc = { ...blankProject('Yunusobod 14'), id: 'p_egasiniki1' }; calls = []; bodies = [];
  cloud._setFetch((async (url: string | URL | Request, init: RequestInit = {}) => {
    const u = new URL(String(url)); calls.push(`${init.method ?? 'GET'} ${u.pathname}`); bodies.push(init.body ? JSON.parse(String(init.body)) : null);
    if (u.pathname.endsWith('/share')) return json(200, { sk: 'SK_abcdefgh12345678', link: null, members: [], limits: { members: 20 } });
    if (u.pathname.endsWith('/comments') && (init.method ?? 'GET') === 'GET') return json(200, { items: [], role: 'owner', me: 'ali@mail.uz' });
    return json(200, { comment: { cid: 1 }, item: null, ok: true });
  }) as typeof fetch);
});

describe('jamoa — kalit va soʻrovlar', () => {
  it('jamoa kaliti: brauzerdagi loyiha — «local» (soʻrov ketmaydi); bulutdagi oʻz loyihasi — server yaratadi', async () => {
    await putProject(doc);
    expect(await teamKey(doc.id)).toEqual({ no: 'local' });
    expect(calls).toEqual([]);
    await cloud.setLink(doc.id, { version: 1, at: '2026-12-01T06:00:00Z' });
    expect(await teamKey(doc.id)).toEqual({ sk: 'SK_abcdefgh12345678' });
    expect(calls).toEqual([`POST /projects/${doc.id}/share`]);
  });
  it('aʼzo — kirish yoʻlidagi kalit; havola — «view» (izohlar soʻralmaydi)', async () => {
    await setVia('p_a', { sk: 'SK_boshqa0123456789', role: 'comment', owner: 'ali@mail.uz' });
    await setVia('p_b', { token: 'TOKEN_abcdefgh1234567890', role: 'view' });
    expect(await teamKey('p_a')).toEqual({ sk: 'SK_boshqa0123456789' });
    expect(await teamKey('p_b')).toEqual({ no: 'view' });
    expect(calls).toEqual([]);
  });
  it('manzillar va tanalar', async () => {
    const sk = 'SK_abcdefgh12345678';
    expect((await listComments(sk)).role).toBe('owner');
    await addComment(sk, { body: 'salom', anchor: { x: 1.5, y: -2, unit: 'D-1', step: 3 }, assignee: 'vali@mail.uz' });
    await addComment(sk, { body: 'javob', parent: 1 });
    await patchComment(sk, 1, { resolved: true });
    await delComment(sk, 1);
    await setAssign(sk, { unit: 'D-1', email: 'vali@mail.uz' });
    await setAssign(sk, { unit: 'D-1', clear: true });
    expect(calls).toEqual([`GET /collab/${sk}/comments`, `POST /collab/${sk}/comments`, `POST /collab/${sk}/comments`, `PATCH /collab/${sk}/comments/1`, `DELETE /collab/${sk}/comments/1`, `POST /collab/${sk}/assign`, `POST /collab/${sk}/assign`]);
    expect(bodies[1]).toEqual({ body: 'salom', anchor: { x: 1.5, y: -2, unit: 'D-1', step: 3 }, assignee: 'vali@mail.uz' });
    expect(bodies[6]).toEqual({ unit: 'D-1', clear: true });
  });
});

describe('jamoa — dahalar', () => {
  const sq = (x0: number, y0: number, s: number): [number, number][] => [[x0, y0], [x0 + s, y0], [x0 + s, y0 + s], [x0, y0 + s]];
  const U: Unit[] = [
    { code: 'D-1', use: 'turar', area: 1e4, centroid: [50, 50], rings: [sq(0, 0, 100), sq(40, 40, 20)] },   // oʻrtasida teshik
    { code: 'D-2', use: 'turar', area: 1e4, centroid: [250, 50], rings: [sq(200, 0, 100)] },
  ];
  it('nuqta qaysi dahada: ichida, teshikda, koʻchada', () => {
    expect(unitAt(U, [10, 10])?.code).toBe('D-1');
    expect(unitAt(U, [50, 50])).toBeNull();
    expect(unitAt(U, [150, 50])).toBeNull();
    expect(unitAt(U, [299, 99])?.code).toBe('D-2');
    expect(unitAt([], [0, 0])).toBeNull();
  });
  it('holat nomlari — toʻrttasi har xil', () => {
    expect(new Set(STATUSES.map(statusName)).size).toBe(4);
  });
});
