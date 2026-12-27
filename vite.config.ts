import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';

/** يضع كل ملفات التطبيق في ذاكرة الجهاز عند أول فتح، فيعمل بعدها بلا إنترنت */
const offline = (): Plugin => ({
  name: 'offline', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    const pub = readdirSync('public');
    const files = ['./', ...Object.keys(bundle).filter((f) => f !== 'index.html'), ...pub];
    const h = createHash('sha256');
    for (const f of Object.values(bundle)) h.update(f.fileName).update(f.type === 'chunk' ? f.code : f.source);
    for (const f of pub) h.update(readFileSync(`public/${f}`));
    const sw = readFileSync('src/app/sw.js', 'utf8')
      .replace('__VERSION__', h.digest('hex').slice(0, 12)).replace('__FILES__', JSON.stringify(files));
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: sw });
  },
});
/** نسخة من ملف واحد للمعاينة السريعة: vite build --mode single */
const single = (): Plugin => ({
  name: 'single', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    const html = bundle['index.html'];
    if (!html || html.type !== 'asset') return;
    let out = String(html.source).replace(/<link rel="(manifest|icon|apple-touch-icon)"[^>]*>\n?/g, '');
    let js = '', css = '';
    for (const [k, f] of Object.entries(bundle)) {
      if (f.type === 'chunk') js += f.code; else if (k.endsWith('.css')) css += f.source; else continue;
      delete bundle[k];
    }
    out = out.replace(/<script type="module"[^>]*><\/script>\n?/g, '').replace(/<link rel="stylesheet"[^>]*>\n?/g, '');
    out = out.replace('</head>', () => `<style>${css}</style>\n</head>`)
      .replace('</body>', () => `<script type="module">${js.replace(/<\/script/g, '<\\/script')}</script></body>`);
    html.source = out;
  },
});
export default defineConfig(({ mode }) => ({
  base: './',
  publicDir: mode === 'single' ? false : 'public',
  plugins: [preact(), mode === 'single' ? single() : offline()],
  build: mode === 'single'
    ? { outDir: 'dist-single', assetsInlineLimit: 1e8, cssCodeSplit: false, target: 'es2020' }
    : { target: 'es2020', assetsInlineLimit: 0 },
}));
