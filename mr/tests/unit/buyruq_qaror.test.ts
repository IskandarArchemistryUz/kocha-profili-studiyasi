/** 23.12: gapirib boshqarish — gap oxiridagi «yubor» va taklifga javob («qoʻlla», «rad et»): AI siz, faqat butun soʻz boʻlsa */
import { describe, expect, it } from 'vitest';
import { qaror, yuborsiz } from '../../src/agent/buyruq/qaror';

describe('gapirib boshqarish', () => {
  it('gap oxiridagi «yubor» joʻnatadi, oʻzi matnga kirmaydi', () => {
    for (const s of ['1 qavat qoʻsh yubor', '1 qavat qoʻsh, yuboring.', '1 qavat qoʻsh joʻnat', "1 qavat qoʻsh jo'nat", '1 qavat qoʻsh юбор', '1 qavat qoʻsh отправь!']) expect([s, yuborsiz(s)]).toEqual([s, '1 qavat qoʻsh']);
    expect(yuborsiz('Yubor')).toBe('');
    for (const s of ['1 qavat qoʻsh', 'yubor degan soʻz oʻrtada', 'yuborilgan xat']) expect([s, yuborsiz(s)]).toEqual([s, null]);
  });
  it('taklifga javob faqat butun gap shu boʻlsa olinadi', () => {
    for (const s of ['qoʻlla', "Qo'llang.", 'ha, qoʻlla', 'қўлла', 'qabul qil', 'qabul qilaman', 'примени', 'применить']) expect([s, qaror(s)]).toEqual([s, 'qolla']);
    for (const s of ['rad et', 'rad eting', 'bekor qil', 'Bekor qiling.', 'kerak emas', 'рад эт', 'отмени', 'отменить']) expect([s, qaror(s)]).toEqual([s, 'rad']);
    // tasdiq aniq aytilishi shart: «ha», «mayli» reja oʻzgartirmaydi; ortiqcha soʻz boʻlsa, bu yangi vazifa
    for (const s of ['ha', 'mayli', 'ok', 'qoʻllanma', 'qoʻlla va yana 1 qavat qoʻsh', 'fasadni bekor qil', '']) expect([s, qaror(s)]).toEqual([s, null]);
  });
});
