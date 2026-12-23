/**
 * Prototip (Claude sahifasi ichida): Lab serveri oʻrniga sahifaning oʻz Claude ulanishi bilan «Maslahatchi».
 * Sikl serverdagidek (loop.ts): model buyruq soʻraydi → brauzer bajaradi → natija qaytadi → javob. Saytda window.claude yoʻq — ishlamaydi.
 */
import type { AgentApi, AgentCfg, Block, Msg, StepRes } from './api';

/** server/src/agent-tools.js dagi Master reja buyruqlarining qisqa roʻyxati (band matni bu yerda yoʻq — u serverda turadi) */
const BUYRUQLAR: Record<string, string> = {
  project_summary: 'loyiha xulosasi: uchastka, asosiy sonlar, FAIL va REVIEW soni',
  get_tep: 'TIK koʻrsatkichlari',
  run_norm_check: 'meʼyorlar tekshiruvi (band raqami, talab, haqiqiy qiymat); kirish: {"status":"FAIL|REVIEW|PASS|ALL"}',
  list_objects: 'obyektlar roʻyxati; kirish: {"kind":"building|block|parcel|street|social"}',
  get_object: 'bitta obyekt; kirish: {"id":"D-1.23"}',
  get_constraints: 'uchastka cheklovlari',
  highlight: 'obyektlarni xaritada belgilash; kirish: {"ids":["..."]}',
};
const TILDA: Record<string, string> = { uz: 'oʻzbekcha', ru: 'ruscha', en: 'inglizcha', es: 'ispancha', pt: 'portugalcha', fr: 'fransuzcha', az: 'ozarbayjoncha', uk: 'ukraincha', tr: 'turkcha', kk: 'qozoqcha' };
const ENG_KOP = 3;

const matn = (c: Msg['content']): Block[] => typeof c === 'string' ? [{ type: 'text', text: c }] : c;
function suhbat(msgs: Msg[]): { s: string; n: number } {
  const nom = new Map<string, string>(); let n = 0;
  const s = msgs.flatMap(m => matn(m.content).map(b => {
    if (b.type === 'tool_use') { nom.set(b.id, b.name); return `BUYRUQ ${b.name} ${JSON.stringify(b.input)}`; }
    if (b.type === 'tool_result') { n++; return `NATIJA ${nom.get(b.tool_use_id) ?? ''}: ${b.content.slice(0, 8000)}`; }
    return b.type === 'text' ? `${m.role === 'user' ? 'FOYDALANUVCHI' : 'SEN'}: ${b.text}` : '';
  })).join('\n');
  return { s, n };
}

type Namuna = { json(x: string, o: object): Promise<unknown> };
export async function namunaApi(): Promise<AgentApi | null> {
  const cl = (window as unknown as { claude?: { use?: (n: string) => Promise<Namuna | null> } }).claude;
  const model = await cl?.use?.('sample').catch(() => null);
  if (!model) return null;
  let nav = 0;
  const q = (tier: 'short' | 'long') => ({ svc: 'mr', tier, coins: tier === 'long' ? 3 : 1 });
  const cfg: AgentCfg = { enabled: true, services: ['mr'], scenarios: { 'mr.ask': q('short'), 'mr.why_fail': q('short'), 'mr.audit': q('long'), 'mr.brief': q('long') }, freePerWeek: 3, maxSteps: ENG_KOP + 1, owner: true };
  return {
    config: async () => cfg,
    run: async () => ({ run: String(++nav), free: true, charged: 0, capped: false, balance: 0, freeLeft: 3, maxSteps: ENG_KOP + 1 }),
    async step(_run, messages, lang, signal): Promise<StepRes> {
      const { s, n } = suhbat(messages);
      const x = await model.json(`Sen Archemistry Lab dagi master reja maslahatchisisan. Faqat oʻqiysan, loyihani oʻzgartirmaysan. Har bir son faqat buyruq natijasidan olinadi; natijada yoʻq narsani toʻqima. Meʼyor matnini yoddan keltirma, bandni raqami bilan ayt. Javob ${TILDA[lang] ?? 'oʻzbekcha'}, qisqa: birinchi gapda xulosa, keyin koʻpi bilan 5 qator (Markdown). Ichki nom va buyruq nomlarini yozma.
BUYRUQLAR:
${Object.entries(BUYRUQLAR).map(([k, v]) => `${k} — ${v}`).join('\n')}
FAQAT bitta JSON obyekt qaytar: maʼlumot kerak boʻlsa {"buyruq":"nomi","kirish":{}}; tayyor boʻlsa {"javob":"..."}.${n >= ENG_KOP ? ' Buyruqlar tugadi: endi faqat "javob" qaytar.' : ''}
SUHBAT:
${s}`, { cache: false, modelTier: 'default', signal }) as { buyruq?: string; kirish?: Record<string, unknown>; javob?: string };
      if (x?.buyruq && x.buyruq in BUYRUQLAR && n < ENG_KOP) return { content: [{ type: 'tool_use', id: `n${_run}_${n}`, name: x.buyruq, input: x.kirish ?? {} }], stop: 'tool_use', status: 'open', stepsLeft: ENG_KOP - n };
      return { content: [{ type: 'text', text: String(x?.javob ?? '') }], stop: 'end_turn', status: 'done', stepsLeft: 0 };
    },
    clause: async () => ({ found: false, reason: 'prototipda band matni yoʻq' }),
  };
}
