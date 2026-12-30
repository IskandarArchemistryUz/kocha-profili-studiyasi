import { DXF_LIMIT, surveyFromDwg } from './dwg';

// Server qaytargan DXF dan XYZ va chiziqlarni alohida oqimda olamiz.
self.onmessage = ({ data }: MessageEvent<{ dxf: ArrayBuffer; version: string }>) => {
  try {
    if (!data.dxf.byteLength || data.dxf.byteLength > DXF_LIMIT) throw Error();
    self.postMessage({ survey: surveyFromDwg(new TextDecoder().decode(data.dxf), data.version) });
  } catch { self.postMessage({ error: 'read' }); }
};
