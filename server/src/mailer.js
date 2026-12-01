/* Kod yuboruvchi: «log» — sinov (kod jurnalga yoziladi), «smtp» — pochta (SMTP_URL, MAIL_FROM).
   SMS hali ulanmagan: telefon raqamiga kod soʻralsa — tushunarli xato. */
import nodemailer from 'nodemailer';
import { AuthError } from './auth.js';

const TEXT = {
  uz: { subj: (c) => `Archemistry Lab: kirish kodi ${c}`, body: (c) => `Kirish kodingiz: ${c}\n\nKod 10 daqiqa amal qiladi. Agar siz soʻramagan boʻlsangiz, bu xatni eʼtiborsiz qoldiring.\n\nArchemistry Lab · archemistry.uz` },
  en: { subj: (c) => `Archemistry Lab: sign-in code ${c}`, body: (c) => `Your sign-in code: ${c}\n\nThe code is valid for 10 minutes. If you did not request it, ignore this email.\n\nArchemistry Lab · archemistry.uz` },
  ru: { subj: (c) => `Archemistry Lab: код входа ${c}`, body: (c) => `Ваш код входа: ${c}\n\nКод действует 10 минут. Если вы его не запрашивали, проигнорируйте это письмо.\n\nArchemistry Lab · archemistry.uz` },
};
export const mailText = (lang, code) => { const t = TEXT[lang] ?? TEXT.uz; return { subject: t.subj(code), text: t.body(code) }; };

export function makeSender(kind, env = process.env, transport = null) {
  if (kind === 'log') return async (t, code) => console.log(`[OTP] ${t.kind} ${t.value}: ${code}`);
  if (kind === 'smtp') {
    if (!transport && !env.SMTP_URL) throw new Error('OTP_SENDER=smtp uchun SMTP_URL kerak');
    const tr = transport ?? nodemailer.createTransport(env.SMTP_URL);
    const from = env.MAIL_FROM || 'Archemistry Lab <kod@archemistry.uz>';
    return async (t, code, lang = 'uz') => {
      if (t.kind !== 'email') throw new AuthError('sms_off', 'hozircha faqat pochta orqali kirish mumkin');
      await tr.sendMail({ from, to: t.value, ...mailText(lang, code) });
    };
  }
  throw new Error(`OTP_SENDER=${kind} qoʻllab-quvvatlanmaydi (log | smtp)`);
}

/* Jamoaga taklif xati (01.12.2026): loyiha egasi pochta boʻyicha aʼzo qoʻshganda bir marta yuboriladi. */
const ROLE = { uz: { edit: 'muharrir', comment: 'izohchi' }, en: { edit: 'editor', comment: 'commenter' }, ru: { edit: 'редактор', comment: 'комментатор' } };
const INVITE = {
  uz: { subj: (o) => `Archemistry Lab: «${o.name}» loyihasiga taklif`, body: (o) => `${o.from} sizni Archemistry Lab dagi «${o.name}» loyihasiga taklif qildi (rolingiz: ${o.role}).\n\nOchish: ${o.url}\nShu pochta manzili bilan kiring — loyiha «Men bilan ulashilgan» boʻlimida turadi.\n\nBu odamni tanimasangiz, xatni eʼtiborsiz qoldiring.\n\nArchemistry Lab · archemistry.uz` },
  en: { subj: (o) => `Archemistry Lab: invitation to “${o.name}”`, body: (o) => `${o.from} invited you to the project “${o.name}” in Archemistry Lab (your role: ${o.role}).\n\nOpen: ${o.url}\nSign in with this email address — the project is listed under “Shared with me”.\n\nIf you do not know this person, ignore this email.\n\nArchemistry Lab · archemistry.uz` },
  ru: { subj: (o) => `Archemistry Lab: приглашение в проект «${o.name}»`, body: (o) => `${o.from} пригласил(а) вас в проект «${o.name}» в Archemistry Lab (ваша роль: ${o.role}).\n\nОткрыть: ${o.url}\nВойдите с этим адресом почты — проект находится в разделе «Доступные мне».\n\nЕсли вы не знаете этого человека, проигнорируйте письмо.\n\nArchemistry Lab · archemistry.uz` },
};
const oneLine = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
export function inviteText(lang, o) {
  const l = INVITE[lang] ? lang : 'uz';
  const v = { from: oneLine(o.from, 254), name: oneLine(o.name, 120) || '—', role: ROLE[l][o.role] ?? ROLE[l].comment, url: oneLine(o.url, 300) };
  return { subject: INVITE[l].subj(v), text: INVITE[l].body(v) };
}
/** @returns {(o:{to:string,from:string,name:string,role:string,url:string,lang?:string})=>Promise<void>} */
export function makeInviter(kind, env = process.env, transport = null) {
  if (kind === 'log') return async (o) => console.log(`[TAKLIF] ${o.from} → ${o.to}: ${oneLine(o.name, 120)} (${o.role})`);
  if (kind === 'smtp') {
    if (!transport && !env.SMTP_URL) throw new Error('OTP_SENDER=smtp uchun SMTP_URL kerak');
    const tr = transport ?? nodemailer.createTransport(env.SMTP_URL);
    const from = env.MAIL_FROM || 'Archemistry Lab <kod@archemistry.uz>';
    return async (o) => { await tr.sendMail({ from, to: o.to, ...inviteText(o.lang, o) }); };
  }
  throw new Error(`OTP_SENDER=${kind} qoʻllab-quvvatlanmaydi (log | smtp)`);
}
