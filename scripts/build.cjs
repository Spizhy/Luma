const fs = require('node:fs');
fs.mkdirSync('dist', { recursive: true });
require('esbuild').buildSync({ entryPoints:['src/app.tsx'], bundle:true, outfile:'dist/app.js', minify:true, platform:'browser', target:'chrome140' });
fs.copyFileSync('src/index.html','dist/index.html');
fs.copyFileSync('src/yandex-music.svg','dist/yandex-music.svg');
fs.copyFileSync('src/codex.svg','dist/codex.svg');
