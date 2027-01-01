import fs from 'fs';
import path from 'path';
import sharp from 'sharp';

sharp.cache(false);

const PACKS_DIR = './public/assets/packs';
// 備份放喺 public/ 出面，避免 build / 部署時連原圖一齊上傳
const BACKUP_DIR = './assets-originals/packs';

const TARGETS = [
  { file: 'pack-body-foil.jpg', width: 720, format: 'jpeg', quality: 78 },
  { file: 'pack-top-strip.jpg', width: 720, format: 'jpeg', quality: 78 },
  { file: 'pack-center-seam.jpg', width: 140, format: 'jpeg', quality: 78 },
  { file: 'pack-light-rays.png', width: 800, format: 'png' },
];

fs.mkdirSync(BACKUP_DIR, { recursive: true });

for (const { file, width, format, quality } of TARGETS) {
  const outPath = path.join(PACKS_DIR, file);
  const backupPath = path.join(BACKUP_DIR, file);

  try {
    if (!fs.existsSync(backupPath)) {
      if (!fs.existsSync(outPath)) {
        console.log(`⏭️ 跳過（搵唔到檔案）：${outPath}`);
        continue;
      }
      fs.copyFileSync(outPath, backupPath);
    }

    const beforeBytes = fs.statSync(backupPath).size;
    const origMeta = await sharp(backupPath).metadata();

    let pipeline = sharp(backupPath)
      .rotate()
      .resize({ width, withoutEnlargement: true });

    if (format === 'jpeg') {
      pipeline = pipeline.jpeg({ quality, mozjpeg: true });
    } else {
      // 保留平滑透明漸層，避免光芒圖出現色帶
      pipeline = pipeline.png({ compressionLevel: 9, effort: 8 });
    }

    const { data, info } = await pipeline.toBuffer({ resolveWithObject: true });
    fs.writeFileSync(outPath, data);

    const beforeKB = (beforeBytes / 1024).toFixed(0);
    const afterKB = (info.size / 1024).toFixed(0);
    console.log(
      `✅ ${file}: ${origMeta.width}x${origMeta.height} (${beforeKB} kB) -> ${info.width}x${info.height} (${afterKB} kB)`
    );
  } catch (err) {
    console.error(`❌ 處理失敗 ${file}:`, err.message);
  }
}
