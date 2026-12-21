// The entry esbuild bundles into livesite/qr.js (the QR encoder is npm's vendored copy of Kazuhiko Arase's MIT QRCode for JavaScript).
// Rebuild: esbuild tools/qr-entry.js --bundle --format=esm --minify --legal-comments=none --outfile=/tmp/qr.min.js, then put the
// four comment lines from the top of livesite/qr.js back on top. Not deployed (tools/ is in .vercelignore).
import QRCode from '/opt/node24/lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode/index.js';
import ECL from '/opt/node24/lib/node_modules/npm/node_modules/qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js';
// byte mode takes one byte per character, so anything past ASCII goes in as its UTF-8 bytes
const bytes = t => /^[\x00-\x7f]*$/.test(t) ? t : Array.from(new TextEncoder().encode(t), b => String.fromCharCode(b)).join('');
export function qrRows(text, level = 'M') {
  const q = new QRCode(-1, ECL[level]); q.addData(bytes(String(text))); q.make();
  const n = q.getModuleCount(), rows = [];
  for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); rows.push(row) }
  return rows;
}
export function qrSvg(text, { fg = '#000', bg = '#fff', margin = 4, level = 'M', label = 'QR code' } = {}) {
  const rows = qrRows(text, level), n = rows.length, s = n + margin * 2;
  let d = '';
  rows.forEach((row, y) => { for (let x = 0; x < n;) { if (!row[x]) { x++; continue } let w = 1; while (x + w < n && row[x + w]) w++; d += `M${x + margin} ${y + margin}h${w}v1h-${w}z`; x += w } });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" shape-rendering="crispEdges" role="img" aria-label="${label.replace(/[<>&"]/g, '')}"><rect width="${s}" height="${s}" fill="${bg}"/><path d="${d}" fill="${fg}"/></svg>`;
}
export function qrCanvas(text, px = 1024, { fg = '#000', bg = '#fff', margin = 4, level = 'M' } = {}) {
  const rows = qrRows(text, level), n = rows.length, s = n + margin * 2, cell = Math.max(1, Math.floor(px / s)), size = cell * s;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, size, size); x.fillStyle = fg;
  rows.forEach((row, y) => row.forEach((on, i) => { if (on) x.fillRect((i + margin) * cell, (y + margin) * cell, cell, cell) }));
  return c;
}
