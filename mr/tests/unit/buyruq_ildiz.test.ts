/**
 * «Buyruq» ishchi oqimi generatorni editor.ts dan metod nomi bilan oladi (buyruq-joylash.mjs). Generator oʻzgarib, metod zanjirdan uzilib qolsa,
 * yigʻish jim oʻtadi va xato faqat brauzerda, buyruq berilganda chiqadi. Shu sinov uni oldindan ushlaydi.
 */
import { expect, it } from 'vitest';
import ts from 'typescript';
// @ts-ignore
import * as fs from 'node:fs';
// @ts-ignore — yigʻish skripti, turi yoʻq
import { ajrat } from '../../buyruq-joylash.mjs';

const azolar = (kod: string, sinf: string): Set<string | undefined> => { const f = ts.createSourceFile('x.ts', kod, ts.ScriptTarget.ESNext, true), c = f.statements.find((s): s is ts.ClassDeclaration => ts.isClassDeclaration(s) && s.name?.text === sinf)!; return new Set(c.members.map(m => m.name?.getText(f))); };
it('«Buyruq» chaqiradigan har bir muharrir metodi ishchi oqimga ham tushadi', () => {
  const bor = new Set([...azolar(ajrat('src'), 'Joylash'), ...azolar(fs.readFileSync('src/agent/buyruq/asos.ts', 'utf8'), 'Asos')]);
  const muharrir = azolar(fs.readFileSync('src/ui/editor.ts', 'utf8'), 'Editor'), kerak = new Set<string>();
  for (const f of ['yadro', 'obyekt', 'zanjir', 'holat']) for (const m of fs.readFileSync(`src/agent/buyruq/${f}.ts`, 'utf8').matchAll(/\be\.([A-Za-z_]\w*)/g)) if (muharrir.has(m[1])) kerak.add(m[1]);
  expect(kerak.size).toBeGreaterThan(8); expect([...kerak].filter(k => !bor.has(k))).toEqual([]);
});
