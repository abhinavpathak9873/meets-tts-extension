import { cp, mkdir, rm } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const path of ['manifest.json', 'content.js', 'background.js', 'popup.html', 'popup.js', 'icons']) {
  await cp(path, `dist/${path}`, { recursive: true });
}
console.log('Built unpacked extension in dist/');
