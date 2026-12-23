import { test, expect } from './fx';
import * as fs from 'node:fs';

/** 23.12 (egasi): «Kvartiralar» qadamida hajmlar tom shaklini takrorlaydi — tepa qavat torayadi, oddiy quti emas */
const FX = 'tests/fixtures/etalon/etalon-yt.archemistry.json';

test('Kvartiralar: qiya tomli binoda hajmlar tom bilan kesiladi, tekis tomda oʻzgarmaydi', async ({ page }) => {
  test.setTimeout(150_000);
  const errs: string[] = []; page.on('pageerror', e => errs.push(e.message));
  const ochish = async (tom: object) => {
    const d = JSON.parse(fs.readFileSync(FX, 'utf8')), P = d.project ?? d.doc ?? d; P.buildings = P.buildings.map((b: any) => (b.tiers || b.hall || b.gen?.kind === 'stilobat' ? b : { ...b, slant: undefined, roof: 'tekis', ...tom }));
    await page.goto('./'); await page.setInputFiles('#file', { name: 'a.archemistry.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d)) });
    await page.waitForFunction(() => (window as any).__mr?.scene?.world?.children?.some((o: any) => o.userData.bOwner), null, { timeout: 60_000 });
    await page.click('[data-step=kvartira]');
    /** qiya yuzali uchburchaklar soni va eng baland nuqta */
    const h = () => page.evaluate(() => {
      const n = { hajm: 0, qiya: 0, tepa: 0 };
      (window as any).__mr.scene.scene.traverse((o: any) => { if (!o.userData.aptVol) return; n.hajm++; const p = o.geometry.getAttribute('position'), m = o.geometry.getAttribute('normal'); for (let i = 0; i < p.count; i++) { n.tepa = Math.max(n.tepa, p.getY(i)); const y = Math.abs(m.getY(i)); if (y > 0.05 && y < 0.99) n.qiya++; } });
      return n;
    });
    await expect.poll(async () => (await h()).hajm, { timeout: 60_000 }).toBeGreaterThan(10); await page.waitForTimeout(500); return h();
  };
  const T = await ochish({}), Q = await ochish({ roof: 'ikki', roofF: 2 });
  // egasi: «tomlar umuman koʻrinmasa ham mayli, faqat kvartirografiyaning oʻzi rangida» — tom va past joyning och rangli yuzasi yoʻq
  const oq = await page.evaluate(() => { const s = (window as any).__mr.scene; s.setView('axo'); let n = 0; for (const v of s.aptList) if (v.color === 0xf0ede6 || v.y1 === Infinity) n++; return n; }); expect(oq).toBe(0);
  expect(T.qiya).toBe(0); expect(Q.qiya).toBeGreaterThan(100); expect(Q.hajm).toBe(T.hajm); expect(Q.tepa).toBeLessThanOrEqual(T.tepa); expect(T.tepa - Q.tepa).toBeLessThan(3.6);   // kvartira sigʻmagan eng tepa qavat (bitta) chizilmaydi
  // tom ichidagi qavatlarda past joy kvartiraga kirmaydi — panelda aytiladi
  await expect(page.locator('#aptPast')).toContainText('past joy');
  expect(errs).toEqual([]);
});
