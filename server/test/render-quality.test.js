import { describe, expect, it } from 'vitest';
import { compilePrompt, videoPrompt, filmPrompt, MOTION, LIFE, STYLE, SUBJECT, FIDELITY } from '../src/render/prompt.js';
import { ENGINES } from '../src/render/fal.js';

describe('Render — rasm sifati', () => {
  it('7 mavzu × 18 uslub × 3 sodiqlik: tartib saqlanadi, interyerga ko‘cha aralashmaydi', () => {
    for (const subj of Object.keys(SUBJECT)) for (const style of Object.keys(STYLE)) for (const fid of Object.keys(FIDELITY)) {
      const s = compilePrompt({ subj, style, fid, extra: 'test' });
      expect(s).toMatch(/^INPUT:.*LIGHTING:.*CONTEXT:.*MATERIALS:.*ADDITIONAL: test.*GEOMETRY.*QUALITY:/);
      expect(s).not.toMatch(/undefined|\[object Object\]/);
      if (subj === 'interyer') {
        expect(s).toContain('room');
        expect(s).not.toMatch(/street|asphalt|carriageway|lanes|cars|tyre|parking|sidewalk|tree pits|facade/i);
      }
    }
  });

  it('aniq referens shu bandning standart ko‘rsatmasini almashtiradi', () => {
    const s = compilePrompt({ subj: 'bino', style: 'foto', refs: ['material', 'yorugik', 'kontekst', 'uslub'] });
    expect(s).toMatch(/LIGHTING:.*image 3 .*CONTEXT:.*image 4 .*MATERIALS:.*image 2 .*GEOMETRY.*QUALITY:.*image 5 /);
    expect(s).not.toMatch(/bright daylight|tyre marks|cars driving|photograph taken|professional camera/);
    expect(s).toContain('same camera angle');
  });

  it('personaj rollari aralash bo‘lsa ham odamlar guruhiga faqat ularning raqami kiradi', () => {
    const s = compilePrompt({ subj: 'bino', view: 'yaqin', refs: ['odamlar', 'material', 'odamlar'] });
    expect(s).toContain('images 2, 4 belong together');
    expect(s).not.toMatch(/mid-ground|images 2-4/);
    expect(s).toContain('image 3 (material reference)');
    expect(compilePrompt({ subj: 'interyer', refs: ['odamlar', 'material'] })).not.toMatch(/sidewalk|carriageway|facade/);
  });

  it('boshqa rakursga eski kadrning piksel chegaralari tushmaydi', () => {
    const s = compilePrompt({ subj: 'kocha', view: 'dron', style: 'foto', refs: ['zonalar'], hint: 'ZONES from left to right: red' });
    expect(s).toContain('Only the camera changes.');
    expect(s).not.toMatch(/same camera and framing|ZONES from left to right/);
    expect(s).toContain('image 2');
    expect(compilePrompt({ subj: 'kesim', view: 'detal' })).not.toMatch(/keep the eye-level horizon/);
  });

  it('Master reja rakursida ko‘rinmaydigan ko‘cha yoki suv paydo bo‘lmaydi', () => {
    const render = (hint, opt = {}) => compilePrompt({ subj: 'reja', style: 'foto', hint, ...opt });
    const tail = ' NO PARKING in this project: the few cars only drive on the dark grey asphalt. Open water exactly where blue is shown.';
    const room = render('View from inside a living room, no new buildings, roads or cars.' + tail);
    expect(room).toContain('room dimensions');
    expect(room).not.toMatch(/carriageway|asphalt|cars driving|few cars|Open water/);
    expect(render('Evening view from inside an apartment through the open balcony door, no new roads, cars or buildings.' + tail, { style: 'kech' })).not.toMatch(/few windows|asphalt/);
    expect(render('Building entrance detail with slim canopy, house number, intercom. DO NOT ADD: solar panels, canopies, text.')).not.toMatch(/house number|solar panels, canopies/);
    expect(render('Street view at night.' + tail, { style: 'kech' })).toMatch(/deep blue sky.*excluding the sky/);
    expect(render('Axonometric parallel projection')).toContain('Keep parallel edges');
    const facade = render('Oblique drone view. DO NOT ADD: bridges, balconies, solar panels, text. Keep tidy flat roofs.');
    expect(facade).toContain('Retain visible facade finishes, balconies, roof slopes');
    expect(facade).not.toMatch(/bridges, balconies|tidy flat roofs/);
    expect(render('Architectural section perspective')).toContain('cut line');
    expect(render('Oblique drone view', { facts: { buildings: 16, floorsMin: 2, floorsMax: 6 } })).toContain('entire project');
    expect(render('High bird', { view: 'ichkari' })).not.toMatch(/High bird|irregular tree crowns/);
  });

  it('grafikada foto ko‘rsatmalari yo‘q, qat’iy rejim kadrni qaytadan qurmaydi', () => {
    for (const style of ['ruchka', 'akvarel', 'chiziq', 'kollaj', 'diagramma', 'poche', 'qogoz', 'maket']) {
      expect(compilePrompt({ subj: 'bino', style })).not.toContain('optical');
    }
    for (const style of ['kino', 'jurnal']) expect(compilePrompt({ subj: 'reja', style })).not.toMatch(/wide calm composition|tilt-shift corrected/);
  });
});

describe('Render — animatsiya', () => {
  it('kamera, vaqt, sahna va yorug‘lik bitta uzluksiz kadrga mos', () => {
    for (const subj of Object.keys(SUBJECT)) for (const motion of Object.keys(MOTION)) for (const dur of [5, 10]) {
      const s = videoPrompt({ subj, motion, dur, life: ['daraxt', 'odamlar', 'transport', 'odamlar'] });
      expect(s).toContain(dur + '-second');
      expect(s.match(/CAMERA:/g)).toHaveLength(1);
      expect(s).toContain('first frame');
      expect(s).not.toMatch(/20 to 30 degrees|dusk|undefined/);
      if (subj === 'interyer') expect(s).not.toMatch(/carriageway|buses|sidewalk|facades|over the site/);
      if (subj === 'kesim') expect(s).toContain('cut line');
      if (motion === 'statik') expect(s).not.toMatch(/dolly|orbit|push-in|glide/);
    }
  });

  it('aylanish tezligi va vaqt o‘zgarishi, faqat ovozli modelga muhit tovushi', () => {
    const props = { subj: 'bino', motion: 'aylanma' };
    expect(videoPrompt({ ...props, dur: 5 })).toContain('5 degrees');
    expect(videoPrompt({ ...props, dur: 10 })).toContain('10 degrees');
    expect(videoPrompt({ ...props, engine: 'muse2', life: Object.keys(LIFE) })).toMatch(/dusk.*AUDIO:/);
    expect(videoPrompt({ ...props, engine: 'hwan' })).not.toContain('AUDIO:');
    expect(videoPrompt({ ...props, engine: 'magi2', life: [] })).not.toContain('dusk');
  });

  it('Master reja videosi kadr turini oladi, xom tavsif promptga ko‘chmaydi', () => {
    const animate = hint => videoPrompt({ subj: 'reja', hint, motion: 'aylanma', life: ['transport'] });
    expect(animate('View from inside a living room, INPUT COLOURS')).toContain('traffic visible through windows');
    expect(animate('Architectural section perspective')).toContain('cut line');
    expect(animate('Axonometric parallel projection')).not.toContain('orbit');
    expect(animate('View from inside an apartment through the open balcony door')).toContain('railing');
    expect(animate('Street view at night, INPUT COLOURS')).not.toContain('INPUT COLOURS');
  });

  it('Film: 12 qisqa kadrda tartib, tabiiy o‘tish va qimirlamaydigan kamera', () => {
    const s = filmPrompt({ shots: Array(12).fill('yaqin'), dur: 15 });
    expect(s.match(/@Image\d+/g)).toEqual(Array.from({ length: 12 }, (_, i) => '@Image' + (i + 1)));
    expect(s).toContain('15.0 s): @Image12');
    expect(s).toContain('hold');
    expect(s).not.toMatch(/handheld|residential|dissolve|orbit/);
    expect(s.length).toBeLessThan(2000);
  });
});

describe('Render — provayderga yuborilgan parametrlar', () => {
  it('Pro va Pro 4K: o‘lcham chegarasi ichida nisbat saqlanadi', () => {
    for (const engine of ['pro', 'pro4k']) {
      for (const [w, h] of [[1, 1], [4, 3], [3, 4], [16, 9], [9, 16], [3, 1], [1, 3], [5, 4], [11, 7]]) {
        const { width, height } = ENGINES[engine].input({ w, h }).image_size;
        expect(width % 16 + height % 16).toBe(0);
        expect(width * height).toBeLessThanOrEqual(8294400);
        expect(width * height).toBeGreaterThanOrEqual(655360);
        expect(Math.max(width, height)).toBeLessThanOrEqual(3 * Math.min(width, height));
        expect(Math.abs(width * h / (w * height) - 1)).toBeLessThan(0.02);
      }
      expect(ENGINES[engine].input({ w: 4, h: 1 }).image_size).toBe('auto');
    }
    expect(ENGINES.pro4k.input({ w: 16, h: 9 })).toMatchObject({ quality: 'high', image_size: { width: 3840, height: 2160 } });
    expect(ENGINES.pro.input({ w: 16, h: 9 })).toMatchObject({ quality: 'medium', image_size: { width: 2048, height: 1152 } });
  });
  it('Tez PNG oladi, Clarity kontur atrofidagi oq iz va takroriy oynalarni cheklaydi', () => {
    expect(ENGINES.fast.input({})).toMatchObject({ output_format: 'png', enable_safety_checker: true });
    for (const e of ['enhance', 'um2', 'ui4']) expect(ENGINES[e].input({ images: ['a'] }).negative_prompt).toContain('halos');
  });
});
