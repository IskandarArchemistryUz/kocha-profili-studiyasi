/**
 * Oʻzbekcha nutqni matnga aylantiradi: kichik ochiq model (alphacep/vosk-model-small-streaming-uz, Apache-2.0) shu kompyuterning oʻzida ishlaydi, ovoz hech qayerga yuborilmaydi.
 *
 *   const T = await tanishOch(ort, { encoder, decoder, joiner, belgilar });   // uch ONNX fayl va belgilar roʻyxati
 *   const g = T.gap(); await g.qosh(namunalar); … await g.tamom();            // har ikkisi shu paytgacha eshitilgan matnni qaytaradi
 *   T.gap({ hz: 48000, jimlik: 0.6, tugagan: (matn) => … })                   // uzluksiz tinglash: shuncha soniya jimlikdan keyin gap tugaydi, matn yangidan boshlanadi
 *
 * Namunalar: bitta kanal, −1…1, `hz` tezlikda (odatda 16 kHz). Boʻlak uzunligi ixtiyoriy.
 */
export const TEZLIK = 16000;

const KADR = 400, QADAM = 160, FFT = 512, BANK = 80; // 25 ms lik kadr har 10 ms da
const OYNA = 77, SURISH = 64, JIM = TEZLIK; // model bir yoʻla 77 kadr oladi va 64 tasiga suriladi; oxirgi soʻz ham shu oynaga toʻlsin deb gap ketidan 1 s jimlik qoʻshiladi
const BOʻSH = 0, NOTANISH = 2; // matnga yozilmaydigan belgilar
const NATIJA = 0.04; // model har 40 ms ga bitta natija beradi

/** Ovozni 16 kHz ga keltiradi: mikrofon odatda 44,1 yoki 48 kHz beradi. Yarim chastotadan yuqorisi oldin soʻndiriladi, aks holda «s», «sh» tovushlari buziladi */
function namunala(hz) {
  if (hz === TEZLIK) return (x) => x;
  const R = hz / TEZLIK, EN = Math.ceil(16 * R), ZICH = 256, F = 0.94 / R, filtr = Float32Array.from({ length: EN * ZICH + 1 }, (_, i) => { const u = i / ZICH; return (u ? Math.sin(Math.PI * F * u) / (Math.PI * u) : F) * (0.5 + 0.5 * Math.cos((Math.PI * u) / EN)); });
  let dum = new Float32Array(EN), joy = EN; // dum — oldingi boʻlakning filtrga hali kerak oxiri, joy — keyingi chiqish namunasining undagi oʻrni
  return (x) => {
    const a = new Float32Array(dum.length + x.length), L = []; a.set(dum); a.set(x, dum.length);
    for (; joy + EN < a.length; joy += R) { let s = 0; for (let k = Math.ceil(joy - EN); k <= joy + EN; k++) s += a[k] * filtr[Math.round(Math.abs(k - joy) * ZICH)]; L.push(s); }
    const eski = Math.floor(joy) - EN; dum = a.slice(eski); joy -= eski; return Float32Array.from(L);
  };
}

/** Tovush kadridan 80 ta belgi: Kaldi usulidagi log-mel, model shunday belgilar bilan oʻqitilgan */
function belgiChi() {
  const oyna = Float64Array.from({ length: KADR }, (_, i) => (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (KADR - 1))) ** 0.85), mel = (f) => 1127 * Math.log(1 + f / 700);
  const past = mel(20), qadam = (mel(TEZLIK / 2 - 400) - past) / (BANK + 1), filtr = Array.from({ length: BANK }, (_, b) => {
    const chap = past + b * qadam, L = []; for (let i = 0; i < FFT / 2; i++) { const m = mel((i * TEZLIK) / FFT); if (m > chap && m < chap + 2 * qadam) L.push([i, m <= chap + qadam ? (m - chap) / qadam : (chap + 2 * qadam - m) / qadam]); } return L;
  });
  const cos = Float64Array.from({ length: FFT / 2 }, (_, i) => Math.cos((2 * Math.PI * i) / FFT)), sin = Float64Array.from({ length: FFT / 2 }, (_, i) => -Math.sin((2 * Math.PI * i) / FFT)), re = new Float64Array(FFT), im = new Float64Array(FFT);
  function fft() {
    for (let i = 1, j = 0; i < FFT; i++) { let bit = FFT >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) [re[i], re[j]] = [re[j], re[i]]; } // mavhum qismi hali nol, almashtirish shart emas
    for (let n = 2; n <= FFT; n <<= 1) for (let i = 0; i < FFT; i += n) for (let k = 0, q = FFT / n; k < n / 2; k++) {
      const a = i + k, b = a + n / 2, c = cos[k * q], s = sin[k * q], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
  return (kadr, chiqish, joy) => {
    re.fill(0); im.fill(0); let oʻrta = 0; for (let i = 0; i < KADR; i++) oʻrta += kadr[i]; oʻrta /= KADR;
    for (let i = 0; i < KADR; i++) re[i] = (kadr[i] - oʻrta - 0.97 * (kadr[Math.max(i - 1, 0)] - oʻrta)) * oyna[i];
    fft(); for (let b = 0; b < BANK; b++) { let e = 0; for (const [i, v] of filtr[b]) e += v * (re[i] * re[i] + im[i] * im[i]); chiqish[joy + b] = Math.log(Math.max(e, 1.1920929e-7)); }
  };
}

export async function tanishOch(ort, { encoder, decoder, joiner, belgilar }) {
  const och = (m) => ort.InferenceSession.create(m, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }), E = await och(encoder), D = await och(decoder), J = await och(joiner);
  const LUGʻAT = []; for (const q of belgilar.split('\n')) { const i = q.lastIndexOf(' '); if (i > 0) LUGʻAT[+q.slice(i + 1)] = q.slice(0, i); }
  const belgila = belgiChi(), [KIRISH, ...HOLAT] = E.inputMetadata, [CHIQISH, ...YANGI] = E.outputNames;
  const nol = ({ type, shape }) => { const olcham = shape.map((d) => (typeof d === 'number' ? d : 1)), n = olcham.reduce((a, b) => a * b, 1); return new ort.Tensor(type, type === 'int64' ? new BigInt64Array(n) : new Float32Array(n), olcham); };
  /** Oldingi ikki belgiga qarab keyingisini kutadigan qism */
  const kutish = async (ikki) => (await D.run({ [D.inputNames[0]]: new ort.Tensor('int64', BigInt64Array.from(ikki, BigInt), [1, 2]) }))[D.outputNames[0]];

  function gap({ hz = TEZLIK, jimlik = 0, tugagan = () => {} } = {}) {
    const keltir = namunala(hz), SABR = Math.round(jimlik / NATIJA); let jim = 0; // jim — oxirgi boʻgʻindan beri kelgan boʻsh natijalar
    let holat = HOLAT.map(nol), kutilgan = null, namuna = new Float32Array(0), boshi = 0, kadrlar = new Float32Array(0), navbat = Promise.resolve(); const topilgan = [-1, BOʻSH], kadr = new Float64Array(KADR); // boshi — `namuna` ning birinchi elementi gapning nechanchi namunasi
    const matn = () => topilgan.slice(2).map((i) => LUGʻAT[i]).join('').replaceAll('▁', ' ').trim(), qoʻsh = (a, b) => { const c = new Float32Array(a.length + b.length); c.set(a); c.set(b, a.length); return c; };
    let keyingi = 0; // hisoblanadigan kadr raqami; kadr markazi 10 ms lik qadam oʻrtasiga tushadi, gap boshidan oldingi qismi aks ettiriladi
    function kadrla() {
      const oxir = boshi + namuna.length, soni = Math.max(0, Math.floor((oxir - KADR + 120) / QADAM) + 1 - keyingi); if (!soni) return;
      const L = new Float32Array(soni * BANK); for (let k = 0; k < soni; k++, keyingi++) { const b = keyingi * QADAM - 120; for (let i = 0; i < KADR; i++) { const s = b + i; kadr[i] = namuna[(s < 0 ? -s - 1 : s) - boshi]; } belgila(kadr, L, k * BANK); }
      kadrlar = qoʻsh(kadrlar, L); const kerak = Math.max(0, keyingi * QADAM - 120); if (kerak > boshi) { namuna = namuna.slice(kerak - boshi); boshi = kerak; }
    }
    async function eshit(boʻlak) {
      namuna = qoʻsh(namuna, keltir(boʻlak)); kadrla();
      for (; kadrlar.length >= OYNA * BANK; kadrlar = kadrlar.slice(SURISH * BANK)) {
        const R = await E.run({ [KIRISH.name]: new ort.Tensor('float32', kadrlar.slice(0, OYNA * BANK), [1, OYNA, BANK]), ...Object.fromEntries(HOLAT.map((h, i) => [h.name, holat[i]])) }), { dims: [, T, C], data } = R[CHIQISH]; holat = YANGI.map((n) => R[n]);
        for (let t = 0; t < T; t++) {
          kutilgan ||= await kutish(topilgan.slice(-2)); const { data: ball } = (await J.run({ [J.inputNames[0]]: new ort.Tensor('float32', data.slice(t * C, (t + 1) * C), [1, C]), [J.inputNames[1]]: kutilgan }))[J.outputNames[0]];
          let eng = 0; for (let i = 1; i < ball.length; i++) if (ball[i] > ball[eng]) eng = i; if (eng !== BOʻSH && eng !== NOTANISH) { topilgan.push(eng); kutilgan = null; jim = 0; } else jim++;
          if (SABR && jim >= SABR && topilgan.length > 2) { tugagan(matn()); topilgan.length = 2; kutilgan = null; }
        }
      }
      return matn();
    }
    const qosh = (boʻlak) => (navbat = navbat.then(() => eshit(boʻlak))); // boʻlaklar tartibi buzilmasin
    return { qosh, tamom: () => qosh(new Float32Array((JIM * hz) / TEZLIK)) };
  }
  return { gap };
}
