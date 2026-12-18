import { describe, it, expect } from 'vitest';
import { safeSvg, safeSrc } from '../../src/chizmadon/safe';
import { normDoc } from '../../src/chizmadon/model';
import { pageSvg } from '../../src/chizmadon/render';

// Xavfsizlik auditi G2 (18.12): albom faylidagi xarita SVG si / rasm manbasi orqali XSS
const EVIL = [
  '<script>alert(1)</script>',
  '<svg/onload=alert(1)>',
  '<image href="x" onerror="alert(1)"/>',
  '<a href="javascript:alert(1)"><text>x</text></a>',
  '<foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><img src=x onerror=alert(1)></body></foreignObject>',
  '<set attributeName="href" to="javascript:alert(1)"/>',
  '<scr<script>ipt>alert(1)</script>',
  '<use xlink:href="https://evil.example/x.svg#a"/>',
  '<style>@import url(https://evil.example/a.css); rect{fill:url(https://evil.example/t)}</style>',
  '<!DOCTYPE x [<!ENTITY e "<script>alert(1)</script>">]>',
  '<iframe src="https://evil.example"></iframe>',
];
const bad = (s: string) => /<\s*(script|foreignObject|iframe|set|a)\b|[\s/]on[a-z]+\s*=|javascript:|evil\.example|<!/i.test(s);

describe('Chizmadon: tashqi SVG zararsizlantirish (G2)', () => {
  it('xavfli qismlar olib tashlanadi', () => { for (const x of EVIL) expect(bad(safeSvg(x)), x).toBe(false); });
  it('Lab oʻzi yasagan reja SVG si oʻzgarmaydi', () => {
    const ok = '<defs><clipPath id="c"><rect x="0" y="0" width="10" height="10"/></clipPath><pattern id="p" width="2" height="2"><path d="M0 0L2 2" stroke="#123"/></pattern></defs>'
      + '<g clip-path="url(#c)"><rect fill="url(#p)" width="5" height="5"/><use href="#p"/><image href="data:image/png;base64,AAAA" width="1" height="1"/><text x="1" y="2" font-family="Archivo">Bino 1</text></g>';
    expect(safeSvg(ok)).toBe(ok);
  });
  it('rasm manbasi: faqat data:image / blob / https, qoʻshtirnoqsiz', () => {
    expect(safeSrc('data:image/png;base64,AAAA')).toBe('data:image/png;base64,AAAA');
    expect(safeSrc('https://cdn.example/a.jpg')).toBe('https://cdn.example/a.jpg');
    expect(safeSrc('javascript:alert(1)')).toBeUndefined();
    expect(safeSrc('x" onload="alert(1)')).toBeUndefined();
    expect(safeSrc('data:image/png;base64,AA"/><script>alert(1)</script>')).toBeUndefined();
  });
  it('fayldan ochilgan albom: varaq chiqishida skript/hodisa yoʻq', () => {
    const doc = normDoc({ v: 2, pages: [{ id: 'p1"><script>alert(1)</script>', name: 'V', layers: [{ id: 'l1" onclick="alert(1)', name: 'L' }], els: [
      { t: 'map', id: 'm1', x: 10, y: 10, w: 50, h: 40, svg: EVIL.join(''), style: { stroke: '#000" onmouseover="alert(1)' } },
      { t: 'image', id: 'i1"><script>alert(2)</script>', x: 70, y: 10, w: 30, h: 30, src: 'x" onerror="alert(3)', style: {} },
      { t: 'rect', id: 'r1', x: 0, y: 0, w: 5, h: 5, style: { fill: '"/><script>alert(4)</script>', stroke: '#2f6da8', width: 0.3 } },
    ] }], inbox: [{ id: 'q', name: 'x', svg: '<script>alert(5)</script>', src: 'javascript:alert(6)' }] });
    const out = pageSvg(doc.pages[0]).svg;
    expect(bad(out)).toBe(false);
    expect(out).toContain('#2f6da8');
    expect(doc.inbox?.[0].svg).toBe('');
    expect(doc.inbox?.[0].src).toBeUndefined();
  });
});
