// Build a self-contained, file:// friendly game. Vite resolves assets and JSX.
import { build } from 'vite';
import { writeFile, mkdir } from 'node:fs/promises';
const result = await build({
  base: './',
  build: { write: false, assetsInlineLimit: Infinity, modulePreload: false },
});
const files = (Array.isArray(result) ? result : [result]).flatMap((chunk) => chunk.output);
const js = files.filter((f) => f.type === 'chunk');
if (js.length !== 1 || files.some((f) => f.fileName.endsWith('.webp')))
  throw new Error('Expected one inline game bundle');
const css = files.find((f) => f.fileName.endsWith('.css')).source;
const html = files
  .find((f) => f.fileName === 'index.html')
  .source.replace(/<script[^>]+src="[^"]+"[^>]*><\/script>/, '')
  .replace(/<link[^>]+stylesheet[^>]*>/, () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () =>
      '<script type="module">' + js[0].code.replaceAll('</script', '<\\/script') + '</script></body>',
  );
await mkdir('dist', { recursive: true });
await writeFile('dist/duck-dream.html', html);
