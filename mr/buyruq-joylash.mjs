/**
 * Buyruq satri uchun joylashtirish kodi: ui/editor.ts dagi joylashtirish va meʼyor metodlari DOM siz ajratib olinadi (yigʻish paytida).
 * Nusxa saqlanmaydi: manba bitta — editor.ts; u oʻzgarsa, ishchi oqim ham shu zahoti yangisini oladi.
 * Import: `virtual:buyruq-joylash` (vite.config.ts dagi plugin).
 */
import ts from 'typescript'; import fs from 'node:fs'; import path from 'node:path';
const ROOTS = ['generateBlock', 'generateBlockRaw', 'genBatch', 'placeEntries', 'repairNorms', 'applyFix', 'planRules', 'ctxRule', 'genNorms', 'normSet', 'unitName', 'blockLabel', 'savedGen', 'plan', 'edgeInfo', 'outOfStreet', 'shrinkFloors', 'socTarget', 'aroundPrisms'];
/** asos.ts da oʻrni bor: ombor, sahna, chizish */
const STUB = new Set(['store', 'scene', 'ctxMgr', 'run', 'renderPanel', 'renderKpi', 'syncHandles', 'last', 'compute', 'recompute', 'distLive', 'primePlanChecks', 'schedulePlanChecks', 'sunW']);
export function ajrat(src) {
  const f = path.join(src, 'ui/editor.ts'), txt = fs.readFileSync(f, 'utf8'), sf = ts.createSourceFile(f, txt, ts.ScriptTarget.ESNext, true);
  const cls = sf.statements.find(s => ts.isClassDeclaration(s) && s.name?.text === 'Editor'); if (!cls) throw new Error('buyruq: Editor sinfi topilmadi');
  const mem = new Map(); for (const m of cls.members) { const n = m.name?.getText(sf); if (n) (mem.get(n) ?? mem.set(n, []).get(n)).push(m); }
  const top = new Map(); for (const s of sf.statements) { if (ts.isImportDeclaration(s) || s === cls) continue; if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) top.set(d.name.getText(sf), s); else if (s.name) top.set(s.name.text, s); }
  const need = new Set(), needTop = new Set(), ids = new Set(), q = [...ROOTS];
  const walk = n => {
    if (ts.isPropertyAccessExpression(n) && (n.expression.kind === ts.SyntaxKind.ThisKeyword || n.expression.getText(sf) === 'Editor')) { const k = n.name.text; if (!STUB.has(k) && !need.has(k)) q.push(k); }
    if (ts.isIdentifier(n)) { ids.add(n.text); const s = top.get(n.text); if (s && !needTop.has(s)) { needTop.add(s); walk(s); } }
    ts.forEachChild(n, walk);
  };
  while (q.length) { const k = q.pop(); if (need.has(k)) continue; const ms = mem.get(k); if (!ms) throw new Error(`buyruq: editor.ts da «${k}» yoʻq`); need.add(k); ms.forEach(walk); }
  const S = src.replace(/\\/g, '/'), rel = s => s.replace(/(from |import\()'\.\.\//g, `$1'${S}/`).replace(/(from |import\()'\.\//g, `$1'${S}/ui/`).replace(`${S}/ui/dom'`, `${S}/agent/buyruq/stub'`).replace(`${S}/account/pay'`, `${S}/agent/buyruq/stub'`);
  const imps = []; for (const s of sf.statements) {
    if (!ts.isImportDeclaration(s) || !s.importClause) continue; const c = s.importClause, from = s.moduleSpecifier.getText(sf), b = c.namedBindings; if (c.isTypeOnly) continue; const p = [];
    if (c.name && ids.has(c.name.text)) p.push(c.name.text);
    if (b && ts.isNamespaceImport(b) && ids.has(b.name.text)) p.push(b.getText(sf));
    if (b && ts.isNamedImports(b)) { const e = b.elements.filter(x => !x.isTypeOnly && ids.has(x.name.text)); if (e.length) p.push(`{ ${e.map(x => x.getText(sf)).join(', ')} }`); }
    if (p.length) imps.push(rel(`import ${p.join(', ')} from ${from};`));
  }
  const body = cls.members.filter(m => need.has(m.name?.getText(sf))).map(m => '  ' + m.getText(sf).replace(/^(\s*)private /, '$1').replace(/^(\s*)readonly /, '$1'));
  return `${imps.join('\n')}\nimport { Asos } from '${S}/agent/buyruq/asos';\n${[...needTop].map(s => rel(s.getText(sf))).join('\n')}\nexport class Joylash extends Asos {\n${rel(body.join('\n'))}\n}\n`;
}
const ID = 'virtual:buyruq-joylash', RID = '\0buyruq-joylash.ts';
/** Vite plugini (asosiy yigʻish, ishchi oqim va vitest uchun bir xil) */
export const buyruqJoylash = () => ({ name: 'buyruq-joylash', resolveId: id => id === ID ? RID : null,
  load(id) { if (id !== RID) return null; const src = path.resolve(import.meta.dirname, 'src'); this.addWatchFile(path.join(src, 'ui/editor.ts')); const r = ts.transpileModule(ajrat(src), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, useDefineForClassFields: true } }); return { code: r.outputText, map: null }; } });
/** Ishchi oqim uchun: matnlar oʻzbekcha (asl satrlar), shuning uchun til lugʻatlari qoʻshilmaydi va kutilmaydi (iife da yuqori darajali await yoʻq).
 *  Oqimda `document` yoʻq: xizmatlar orasidagi oʻtish (ui/otish, uni kochasoz/fromMr.ts chaqiradi) boʻsh funksiyaga almashadi, boshqa interfeys moduli yoki css
 *  import zanjiri orqali tushib qolsa — yigʻish xato beradi (aks holda «Buyruq» faqat brauzerda, jim ishdan chiqardi). */
export const buyruqTil = () => { const ui = new Set(); let bizniki = false; return { name: 'buyruq-til', enforce: 'pre',
  resolveId: (id, from) => from && /i18n\/index\.ts$/.test(from) && /^\.\/lang\/[a-z]+\.json$/.test(id) ? '\0buyruq-til-bosh' : /(^|\/)ui\/otish$/.test(id) ? '\0buyruq-otish' : null,
  load: id => id === '\0buyruq-til-bosh' ? 'export default {};' : id === '\0buyruq-otish' ? 'export const otishShu = () => {};' : null,
  transform(code, id) { if (/agent\/buyruq\/ishchi\.ts/.test(id)) bizniki = true; if (/\/src\/ui\/[^?]+\.ts$|\.css$/.test(id)) ui.add(id.replace(/^.*\/src\//, '')); return /src\/i18n\/index\.ts$/.test(id) ? { code: code.replace(/^await ensure\(lang\);/m, 'void ensure(lang);'), map: null } : null; },
  buildEnd() { if (bizniki && ui.size) this.error(`Buyruq hisobi (agent/buyruq/ishchi.ts) ga interfeys moduli tushdi: ${[...ui].join(', ')}. Hisobga kerakli funksiyani core/ ga ajrating yoki shu yerda almashtiring.`); } }; };
