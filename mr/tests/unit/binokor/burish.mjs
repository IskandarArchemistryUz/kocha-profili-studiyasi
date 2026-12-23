/* Jihozni burish: joyida sigʻmasa, shu xonadagi eng yaqin toʻgʻri joyga oʻtadi */
export default ({ J, ok }) => {
const { BP, JZ } = J('({ BP, JZ })'), S = BP.apply(BP.apply(BP.sample(), { a: 'fasad', id: 'relyef' }), { a: 'mebH' });
const xato = f => { try { f(); return null; } catch (e) { return e.message; } }, L = S.meb.filter(m => m.l === 'L2'); let burildi = 0, radlar = [], yurdi = [];
for (const m of L) { let T; try { T = BP.apply(S, { a: 'meb', id: m.id, bur: 1 }); } catch (e) { radlar.push(m.id + ' ' + m.t + ': ' + e.message); continue; } const z = T.meb.find(q => q.id === m.id); burildi++; const r0 = JZ.xonasi(S, m), r1 = JZ.xonasi(T, z);
  ok(m.id + ' tomoni oʻzgardi', (z.r || 0) !== (m.r || 0), [m.r, z.r]); ok(m.id + ' oʻsha xonada', r0 && r1 && r0.n === r1.n); ok(m.id + ' ' + m.t + ' toʻgʻri turadi', !JZ.band(T, z).length && JZ.sigadi(r1, z) && (JZ.eshikda(S, m) || !JZ.eshikda(T, z)), z); if (JZ.TUR[m.t].dv && JZ.devorda(S, m)) ok(m.id + ' ' + m.t + ' orqasi devorda qoladi', JZ.devorda(T, z), [m, z]); ok(m.id + ' boshqalar joyida', T.meb.filter(q => q.id !== m.id).every(q => S.meb.includes(q))); yurdi.push(Math.round(Math.hypot(z.x - m.x, z.y - m.y))); }
ok('koʻp jihoz buriladi', burildi >= L.length * .5, [burildi, L.length, radlar.slice(0, 12)]);
const kr = L.find(m => JZ.TUR[m.t].dv && !xato(() => BP.apply(S, { a: 'meb', id: m.id, bur: 1 })) && xato(() => BP.apply(S, { a: 'meb', id: m.id, r: ((m.r || 0) + 90) % 360 }))), T = BP.apply(S, { a: 'meb', id: kr.id, bur: 1 }), z = T.meb.find(q => q.id === kr.id); ok('yozuvi', new RegExp('^' + JZ.TUR[kr.t].nom + ': burildi').test(BP.soz(S, { a: 'meb', id: kr.id, bur: 1 }, T)), BP.soz(S, { a: 'meb', id: kr.id, bur: 1 }, T));
// agent bergan aniq burchak avvalgidek qat'iy: sigʻmasa rad etiladi
ok('aniq burchak avvalgidek', /burilmaydi/.test(xato(() => BP.apply(S, { a: 'meb', id: kr.id, r: ((kr.r || 0) + 90) % 360 })) || ''));
// boʻsh xonada joyida buriladi
const B = BP.apply(S, { a: 'meb-', id: '*' }), C = BP.apply(B, { a: 'meb+', t: 'jurnal', l: 'L2', x: 14500, y: 9000 }), j = C.meb[C.meb.length - 1], D = BP.apply(C, { a: 'meb', id: j.id, bur: 1 }), k = D.meb.find(q => q.id === j.id); ok('boʻsh joyda joyidan siljimay buriladi', k.x === j.x && k.y === j.y && k.r === ((j.r || 0) + 90) % 360, [j, k]);
// toʻrt marta burilsa, tomonlar aylanadi
let E = C; const R = []; for (let i = 0; i < 4; i++) { E = BP.apply(E, { a: 'meb', id: j.id, bur: 1 }); R.push(E.meb.find(q => q.id === j.id).r || 0); } ok('toʻrt marta bosilsa aylanib keladi', new Set(R).size === 4 && R[3] === (j.r || 0), R);
};
