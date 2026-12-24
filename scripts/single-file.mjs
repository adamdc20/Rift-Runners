// Packs the release build into one web page that opens straight from a file, for private sharing by the owner.
import fs from 'node:fs'; import path from 'node:path';
const D = 'dist', A = path.join(D, 'assets'), read = (f) => fs.readFileSync(f, 'utf8'), one = (ext) => read(path.join(A, fs.readdirSync(A).find((f) => f.endsWith(ext))));
const css = one('.css').replace(/,\s*url\([^)]*\.woff\)\s*format\(["']?woff["']?\)/g, '').replace(/url\(([^)]*?([^/)]+\.woff2))\)/g, (_, __, f) => `url(data:font/woff2;base64,${fs.readFileSync(path.join(A, f), 'base64')})`);
const js = one('.js').replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const csp = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; base-uri 'none'; form-action 'none'";
const html = read(path.join(D, 'index.html'))
  .replace(/(http-equiv="Content-Security-Policy" content=")[^"]*/, (_, a) => a + csp)
  .replace(/\s*<link rel="(manifest|stylesheet|apple-touch-icon)"[^>]*>/g, '').replace(/\s*<script type="module"[^>]*><\/script>/, '')
  .replace('./icon.svg', () => `data:image/svg+xml;base64,${fs.readFileSync(path.join(D, 'icon.svg'), 'base64')}`)
  .replace('</head>', () => `<style>${css}</style>\n</head>`)
  .replace('</body>', () => `<script type="text/plain" id="licences">${read(path.join(D, 'licences.txt'))}</script>\n<script type="module">${js}</script>\n</body>`);
if (/(src|href)="\.\//.test(html)) throw new Error('something still points outside the file');
fs.mkdirSync('dist-single', { recursive: true }); fs.writeFileSync('dist-single/rift-runners.html', html);
// The same page for a private host that adds its own security rules and wants a short description.
const about = 'A 3D maths adventure game prototype for ages 8 to 11. The player runs, jumps and glides across floating sky islands and solves number, robot and bridge puzzles to restore a portal. Bright sandstone, teal and amber fantasy style. Best on a phone or tablet held sideways, or with a keyboard.';
fs.writeFileSync('dist-single/preview.html', html.replace(/\s*<meta http-equiv="Content-Security-Policy"[^>]*>/, '').replace('</title>', () => `</title>\n<meta name="claude:search" content="${about}">`));
console.log(`dist-single/rift-runners.html ${(html.length / 1024).toFixed(0)} KB`);
