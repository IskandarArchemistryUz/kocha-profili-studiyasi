import { test, expect, type Page } from './fx';

/** 23.12 (egasi): Master rejada alohida «Maslahatchi» yoʻq — bitta «Yordamchi». Savol yozilsa oʻsha yadro javob beradi: vosita brauzerda ishlaydi, natijasi serverga boradi */
const API = 'https://api.test';
async function mockApi(page: Page, enabled: boolean) {
  const hits = { run: [] as unknown[], step: [] as { messages: { role: string; content: unknown }[] }[] };
  await page.route(`${API}/**`, async r => {
    const u = new URL(r.request().url());
    const cors = { 'access-control-allow-origin': new URL(page.url()).origin, 'access-control-allow-credentials': 'true' };
    const json = (status: number, body: unknown) => r.fulfill({ status, headers: cors, contentType: 'application/json', body: JSON.stringify(body) });
    if (u.pathname === '/me') return json(200, { id: 1, email: 'ali@mail.uz', phone: null, name: null, balance: 20, trialsLeft: 1, owner: false });
    if (u.pathname === '/agent/config') return json(200, enabled
      ? { enabled: true, services: ['mr'], scenarios: { 'mr.ask': { svc: 'mr', tier: 'short', coins: 1 }, 'mr.why_fail': { svc: 'mr', tier: 'short', coins: 1 }, 'mr.audit': { svc: 'mr', tier: 'long', coins: 3 }, 'mr.brief': { svc: 'mr', tier: 'long', coins: 3 } }, freePerWeek: 3, maxSteps: 10, freeLeft: 3 }
      : { enabled: false, services: [], scenarios: {}, freePerWeek: 3, maxSteps: 10 });
    if (u.pathname === '/agent/run') { hits.run.push(r.request().postDataJSON()); return json(200, { run: '5', free: true, charged: 0, capped: false, balance: 20, freeLeft: 2, maxSteps: 10 }); }
    if (u.pathname === '/agent/step') {
      const b = r.request().postDataJSON(); hits.step.push(b);
      if (hits.step.length === 1) return json(200, { content: [{ type: 'tool_use', id: 't1', name: 'run_norm_check', input: { status: 'ALL' } }], stop: 'tool_use', status: 'open', stepsLeft: 9 });
      if (JSON.stringify(b.messages).includes('Aholi qancha?')) return json(200, { content: [{ type: 'text', text: 'Taxminan 1 234 kishi.' }], stop: 'end_turn', status: 'done', stepsLeft: 9, unsourced: ['1 234'] });
      return json(200, { content: [{ type: 'text', text: 'Hozircha **buzilish yoʻq**.\n\n- uchastka chizilmagan' }], stop: 'end_turn', status: 'done', stepsLeft: 8 });
    }
    return json(404, {});
  });
  await page.addInitScript(a => { localStorage.setItem('kps_auth', '1'); localStorage.setItem('kps_api', a); localStorage.setItem('kps_owner', '0'); }, API);
  return hits;
}

const yoz = async (page: Page, s: string) => { await page.locator('#bqMatn').fill(s); await page.keyboard.press('Enter'); };

for (const yoqiq of [true, false]) test(`eski «Maslahatchi» tugmasi va tanishuvi yoʻq, «Yordamchi» doim bor (server ${yoqiq ? 'yoqqan' : 'oʻchiq'})`, async ({ page }) => {
  await mockApi(page, yoqiq);
  await page.goto('./#/yangi');
  await expect(page.locator('#buyruqTb')).toBeVisible();
  await expect(page.locator('#buyruqTb')).toContainText('Yordamchi');
  await page.waitForTimeout(1800);   // eski tanishuv 1,2 s dan keyin chiqardi
  await expect(page.locator('#agentBtn, #agentPanel, #agTip')).toHaveCount(0);
  await expect(page.locator('.top')).not.toContainText('Maslahatchi');
  await page.click('#buyruqTb');
  await expect(page.locator('#buyruqPanel')).toBeVisible();
  await expect(page.locator('#buyruqTb')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#buyruqPanel')).not.toContainText(/prototip/i);
  await page.click('#bqYop');
  await expect(page.locator('#buyruqPanel')).toBeHidden();
});

test('savol → vosita brauzerda ishlaydi → natijasi serverga → javob', async ({ page }) => {
  const hits = await mockApi(page, true);
  await page.goto('./#/yangi');
  await page.click('#buyruqTb');
  const p = page.locator('#buyruqPanel');
  await expect(p.locator('.ag-free')).toContainText('3 / 3');
  await yoz(page, 'Nega mos emas?');
  await expect(p.locator('.ag-ans b')).toHaveText('buzilish yoʻq');
  await expect(p.locator('.ag-done summary')).toContainText('1');
  expect(hits.run).toEqual([{ scenario: 'mr.ask', project: expect.any(String), areaHa: 0 }]);
  const last = hits.step[1].messages.at(-1)!;
  expect(last.role).toBe('user');
  const tr0 = (last.content as { type: string; tool_use_id: string; content: string }[])[0];
  expect(tr0).toMatchObject({ type: 'tool_result', tool_use_id: 't1' });
  expect(JSON.parse(tr0.content)).toHaveProperty('items');
});

test('server manbasiz raqamni belgilasa — ogohlantirish', async ({ page }) => {
  await mockApi(page, true);
  await page.goto('./#/yangi');
  await page.click('#buyruqTb');
  await yoz(page, 'Aholi qancha?');
  await expect(page.locator('#buyruqPanel .ag-warn')).toContainText('1 234');
  await expect(page.locator('#buyruqPanel .ag-src:not(.ag-warn)')).toHaveCount(0);
});
