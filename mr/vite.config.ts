import { defineConfig } from 'vite';
import { buyruqJoylash, buyruqTil } from './buyruq-joylash.mjs';
/* Ilova repozitoriy ildizidagi /app/ papkasiga yigʻiladi va GitHub Pages’da eski sahifalar yonida turadi. */
export default defineConfig({
  base: './',
  plugins: [buyruqJoylash()],
  worker: { plugins: () => [buyruqJoylash(), buyruqTil()] },   // buyruq satri: joylashtirish kodi editor.ts dan
  build: { target: 'es2022' /* i18n: yangi til lugʻati top-level await bilan */, outDir: '../app', emptyOutDir: true, sourcemap: false, chunkSizeWarningLimit: 900, rollupOptions: { input: { main: 'index.html', kochasoz: 'kochasoz.html', joyshunos: 'joyshunos.html', bogshunos: 'bogshunos.html', render: 'render.html', transport: 'transport.html', 'binokor-qurilma': 'binokor-qurilma.html' } } },
  test: { environment: 'node', include: ['tests/unit/**/*.test.ts'] },
} as any);
