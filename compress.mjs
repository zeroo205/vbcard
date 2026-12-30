import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import heicConvert from 'heic-convert';

const CARDS_ROOT = './public/cards';
const ORIGINALS_DIR = path.join(CARDS_ROOT, 'originals');
const THUMBS_DIR = path.join(CARDS_ROOT, 'thumbs');
const FULL_DIR = path.join(CARDS_ROOT, 'full');

const THUMB_WIDTH = 400;
const THUMB_QUALITY = 79;

const FULL_WIDTH = 1360;
const FULL_QUALITY = 85;

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|jfif|heic|heif)$/i;

fs.mkdirSync(ORIGINALS_DIR, { recursive: true });
fs.mkdirSync(THUMBS_DIR, { recursive: true });
fs.mkdirSync(FULL_DIR, { recursive: true });

function collectSourceFiles() {
  const sources = new Map();

  // 1. Scan public/cards/originals/ (primary source of truth)
  if (fs.existsSync(ORIGINALS_DIR)) {
    for (const file of fs.readdirSync(ORIGINALS_DIR)) {
      if (IMAGE_EXT_REGEX.test(file)) {
        const base = path.parse(file).name;
        sources.set(base, path.join(ORIGINALS_DIR, file));
      }
    }
  }

  // 2. Also scan public/cards/ root without overwriting or deleting originals
  if (fs.existsSync(CARDS_ROOT)) {
    for (const entry of fs.readdirSync(CARDS_ROOT, { withFileTypes: true })) {
      if (entry.isFile() && IMAGE_EXT_REGEX.test(entry.name)) {
        const base = path.parse(entry.name).name;
        if (!sources.has(base)) {
          sources.set(base, path.join(CARDS_ROOT, entry.name));
        }
      }
    }
  }

  return Array.from(sources.entries()).map(([base, filePath]) => ({
    base,
    filePath,
    fileName: path.basename(filePath),
  }));
}

async function decodeToSharpPipeline(filePath) {
  try {
    const pipeline = sharp(filePath).rotate();
    await pipeline.metadata();
    return sharp(filePath).rotate();
  } catch (sharpErr) {
    if (/heif|heic/i.test(sharpErr.message)) {
      const inputBuffer = fs.readFileSync(filePath);
      const jpegBuffer = await heicConvert({
        buffer: inputBuffer,
        format: 'JPEG',
        quality: 0.92,
      });
      return sharp(Buffer.from(jpegBuffer)).rotate();
    }
    throw sharpErr;
  }
}

const sources = collectSourceFiles();

if (sources.length === 0) {
  console.log('ℹ️ 搵唔到任何圖片。請將原圖放入 public/cards/originals/ 或 public/cards/');
  process.exit(0);
}

console.log(`🖼️ 搵到 ${sources.length} 張原圖，開始生成雙尺寸 WebP（原圖絕對保留）...\n`);

for (const { base, filePath, fileName } of sources) {
  const beforeMB = (fs.statSync(filePath).size / 1024 / 1024).toFixed(2);
  const thumbOut = path.join(THUMBS_DIR, `${base}.webp`);
  const fullOut = path.join(FULL_DIR, `${base}.webp`);

  try {
    const thumbPipeline = await decodeToSharpPipeline(filePath);
    await thumbPipeline
      .resize({ width: THUMB_WIDTH, withoutEnlargement: true })
      .webp({ quality: THUMB_QUALITY, effort: 5 })
      .toFile(thumbOut);

    const fullPipeline = await decodeToSharpPipeline(filePath);
    await fullPipeline
      .resize({ width: FULL_WIDTH, withoutEnlargement: true })
      .webp({ quality: FULL_QUALITY, effort: 5 })
      .toFile(fullOut);

    const thumbKB = (fs.statSync(thumbOut).size / 1024).toFixed(0);
    const fullKB = (fs.statSync(fullOut).size / 1024).toFixed(0);
    console.log(
      `✅ ${fileName} (${beforeMB}MB) -> thumbs/${base}.webp (${thumbKB}KB) | full/${base}.webp (${fullKB}KB)`
    );
  } catch (err) {
    console.error(`❌ 處理失敗 ${fileName}:`, err.message);
  }
}
