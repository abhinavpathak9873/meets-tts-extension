import { build } from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist/wasm', { recursive: true });
await build({
  entryPoints: { background: 'src/background.js', offscreen: 'src/offscreen.js' },
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  outdir: 'dist',
  minify: true,
});
for (const path of ['manifest.json', 'content.js', 'popup.html', 'popup.js', 'offscreen.html', 'icons']) {
  await cp(path, `dist/${path}`, { recursive: true });
}
await cp('node_modules/@huggingface/transformers/dist/ort-wasm-simd-threaded.jsep.wasm', 'dist/wasm/ort-wasm-simd-threaded.jsep.wasm');
console.log('Built unpacked extension in dist/');
