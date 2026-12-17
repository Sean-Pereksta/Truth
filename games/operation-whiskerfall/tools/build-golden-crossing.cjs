'use strict';
// Usage: node tools/build-golden-crossing.cjs /path/to/Whiskerfall.html
// Pack the same scripts and original shared rules into a self-contained game.
// No web server, bundler, service worker or connection required at play time.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const output = process.argv[2];
if (!output || path.extname(output).toLowerCase() !== '.html') throw Error('Pass the destination HTML path.');
if (
  ['crossing.html', 'index.html', 'art-gallery.html'].some((n) => path.resolve(output) === path.join(root, n))
)
  throw Error('Choose a separate output filename.');
const read = (name) => fs.readFileSync(path.join(root, name), 'utf8');
const data = (name, type = 'image/webp') =>
  'data:' + type + ';base64,' + fs.readFileSync(path.join(root, name)).toString('base64');
const art = {};
for (const folder of ['crossing/art', 'assets/tavern']) {
  for (const name of fs.readdirSync(path.join(root, folder)).sort()) {
    if (!name.endsWith('.webp')) continue;
    const id = (folder === 'crossing/art' ? '' : 'inn-') + name.slice(0, -5);
    art[id] = data(folder + '/' + name);
  }
}
const tracks = Object.fromEntries(
  ['exploration', 'boss', 'combat'].map((n) => [n, data('assets/music/' + n + '.wav', 'audio/wav')]),
);
const vars =
  'window.crossingArt=' + JSON.stringify(art) + ';window.crossingTracks=' + JSON.stringify(tracks) + ';';
const inline = (s) => '<script>\n' + s.replace(/<\/script/gi, '<\\/script') + '\n</script>';
const html = read('crossing.html')
  .replace(
    /<link\b[^>]*href="(crossing\/[^"]+\.css)"[^>]*>/g,
    (_, name) => '<style>\n' + read(name) + '\n</style>',
  )
  .replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (_, name) => inline(read(name)))
  .replace(/<body[^>]*>/, (tag) => tag + '\n' + inline(vars));
if (/<script\b[^>]*\bsrc="/i.test(html)) throw Error('A script could not be embedded.');
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, html);
console.log(
  'Built ' +
    output +
    ' · ' +
    Object.keys(art).length +
    ' illustrations · ' +
    (Buffer.byteLength(html) / 1048576).toFixed(1) +
    ' MiB',
);
