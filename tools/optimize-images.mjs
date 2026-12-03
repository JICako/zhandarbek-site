// Сжатие тяжёлых картинок в public/assets на месте (имя и формат файла не меняются).
// Запуск:  node tools/optimize-images.mjs [минимальный размер в КБ, по умолчанию 200]
// Картинка заменяется, только если стала заметно меньше (>= 15%). Оригиналы — в git.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const MIN = (Number(process.argv[2]) || 200) * 1024, MAX_W = 1600;
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
let before = 0, after = 0, n = 0;
for (const f of walk('public/assets').filter(f => /\.(png|jpe?g)$/i.test(f))) {
  const size = fs.statSync(f).size;
  if (size < MIN) continue;
  const png = /\.png$/i.test(f);
  let img = sharp(fs.readFileSync(f), { failOn: 'none' }).rotate();
  const meta = await img.metadata();
  if ((meta.width || 0) > MAX_W) img = img.resize({ width: MAX_W });
  const out = await (png ? img.png({ palette: true, quality: 82, compressionLevel: 9, effort: 8 }) : img.jpeg({ quality: 80, mozjpeg: true })).toBuffer();
  before += size;
  if (out.length <= size * 0.85) { fs.writeFileSync(f, out); after += out.length; n++; console.log((size / 1024 | 0) + ' KB -> ' + (out.length / 1024 | 0) + ' KB  ' + f); }
  else after += size;
}
console.log(`\nСжато файлов: ${n}. Было ${(before / 1048576).toFixed(1)} МБ, стало ${(after / 1048576).toFixed(1)} МБ.`);
