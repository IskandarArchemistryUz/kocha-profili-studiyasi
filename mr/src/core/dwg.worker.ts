import { DXF_LIMIT, dwgVersion, surveyFromDwg } from './dwg';

interface Reader {
  FS: { writeFile(path: string, data: Uint8Array): void; readFile(path: string): Uint8Array };
  dwg_write_dxf(input: string, output: string): number;
}

/** Faqat shu saytdan yuklanadigan mahalliy o‘quvchi. Har fayl alohida workerda va xotirada. */
self.onmessage = async ({ data }: MessageEvent<ArrayBuffer>) => {
  const version = dwgVersion(data);
  if (!version) { self.postMessage({ error: 'version' }); return; }
  let reader: Reader;
  try {
    const url = new URL('../dwg-reader/libredwg-web.js', self.location.href).href;
    const { default: create } = await import(/* @vite-ignore */ url);
    reader = await create({ locateFile: (name: string) => new URL(name, url).href, print() {}, printErr() {} });
  } catch { self.postMessage({ error: 'module' }); return; }
  try {
    reader.FS.writeFile('/in.dwg', new Uint8Array(data));
    if (reader.dwg_write_dxf('/in.dwg', '/out.dxf') !== 0) throw Error();
    const out = reader.FS.readFile('/out.dxf');
    if (!out.length || out.length > DXF_LIMIT) throw Error();
    self.postMessage({ survey: surveyFromDwg(new TextDecoder().decode(out), version) });
  } catch { self.postMessage({ error: 'read' }); }
};
