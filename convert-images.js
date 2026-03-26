const fs = require("fs");
const path = require("path");
const sharp = require("sharp");

const targetDir = process.argv[2];

if (!targetDir) {
  console.error("Укажи путь к папке.");
  console.error('Пример: node convert-missing-formats.js "C:\Users\Acer\Desktop\Alexandra\images_masha');
  process.exit(1);
}

if (!fs.existsSync(targetDir)) {
  console.error("Папка не найдена:", targetDir);
  process.exit(1);
}

const allowedSourceExts = new Set([".jpg", ".jpeg", ".png"]);
const files = fs.readdirSync(targetDir);

function isSourceImage(fileName) {
  const ext = path.extname(fileName).toLowerCase();
  return allowedSourceExts.has(ext);
}

async function convertFile(fileName) {
  const inputPath = path.join(targetDir, fileName);
  const parsed = path.parse(fileName);
  const baseName = parsed.name;

  const webpPath = path.join(targetDir, `${baseName}.webp`);
  const avifPath = path.join(targetDir, `${baseName}.avif`);

  const hasWebp = fs.existsSync(webpPath);
  const hasAvif = fs.existsSync(avifPath);

  if (hasWebp && hasAvif) {
    console.log(`Пропущено: ${fileName} — оба формата уже есть`);
    return;
  }

  try {
    const image = sharp(inputPath);
    const metadata = await image.metadata();

    if (!hasWebp) {
      await sharp(inputPath)
        .rotate()
        .webp({ quality: 80 })
        .toFile(webpPath);

      console.log(`Создан WebP: ${path.basename(webpPath)}`);
    }

    if (!hasAvif) {
      await sharp(inputPath)
        .rotate()
        .avif({ quality: 50 })
        .toFile(avifPath);

      console.log(`Создан AVIF: ${path.basename(avifPath)}`);
    }

    console.log(
      `Готово: ${fileName}` +
        (metadata.width && metadata.height
          ? ` (${metadata.width}x${metadata.height})`
          : "")
    );
  } catch (error) {
    console.error(`Ошибка при обработке ${fileName}:`, error.message);
  }
}

async function main() {
  const sourceImages = files.filter(isSourceImage);

  if (sourceImages.length === 0) {
    console.log("Подходящих исходных картинок не найдено.");
    return;
  }

  for (const fileName of sourceImages) {
    await convertFile(fileName);
  }

  console.log("Обработка завершена.");
}

main();