// Prepares screenshots for the gallery.
//
//   npm run add-photo -- ~/Pictures/2026-11-02_19.04.12.png [more files...]
//
// Each file is shrunk to at most 3840px wide, saved as a high-quality JPEG in
// src/gallery/photos/, and given a starter entry at the end of photos.yaml.
// Raw 4K PNGs can be 20 MB or more; the copies this makes are a few MB at most,
// which keeps the git repository small. Keep your originals somewhere else.

import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const PHOTO_DIR = "src/gallery/photos";
const LIST = "src/gallery/photos.yaml";
const files = process.argv.slice(2);

if (!files.length) {
  console.log("Usage: npm run add-photo -- path/to/screenshot.png [more files...]");
  process.exit(1);
}

for (const file of files) {
  if (!fs.existsSync(file)) {
    console.error(`Skipped ${file}: file not found.`);
    continue;
  }
  const name =
    path.basename(file).replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + ".jpg";
  const out = path.join(PHOTO_DIR, name);
  if (fs.existsSync(out)) {
    console.error(`Skipped ${file}: ${out} already exists.`);
    continue;
  }

  const info = await sharp(file)
    .rotate()
    .resize({ width: 3840, withoutEnlargement: true })
    .jpeg({ quality: 92, mozjpeg: true, chromaSubsampling: "4:4:4" })
    .toFile(out);

  // Minecraft names screenshots like 2026-12-02_22.31.30.png, so the date
  // the shot was taken can be read straight from the file name.
  const taken = path.basename(file).match(/^(\d{4}-\d{2}-\d{2})_/);
  const entry = [
    `- file: ${name}`,
    `  title:`,
    `  by:`,
    `  where:`,
    taken ? `  date: ${taken[1]}` : `  date:`,
    `  featured: false`,
  ].join("\n");
  fs.appendFileSync(LIST, `\n${entry}\n`);
  const mb = (bytes) => (bytes / 1024 / 1024).toFixed(1);
  console.log(`Added ${out} (${info.width}x${info.height}, ${mb(fs.statSync(file).size)} MB -> ${mb(info.size)} MB)`);
}
console.log(`\nNow fill in the title and other details at the end of ${LIST}.`);
