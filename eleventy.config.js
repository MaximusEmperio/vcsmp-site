import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { load as loadYaml } from "js-yaml";
import sharp from "sharp";
import Image from "@11ty/eleventy-img";

// ---------------------------------------------------------------------------
// Gallery
//
// Photos live in src/gallery/photos/ and are listed in src/gallery/photos.yaml.
// At build time every photo is resized into several widths and formats
// (AVIF + JPEG) so phones get small files and big screens get real 4K.
// Processed files are cached in .cache/gallery/ so rebuilds are fast.
// ---------------------------------------------------------------------------

const GALLERY_LIST = "src/gallery/photos.yaml";
const PHOTO_DIR = "src/gallery/photos";
const IMG_CACHE = ".cache/gallery";
const WIDTHS = [480, 960, 1600, 2560, 3840];

const slugify = (s) =>
  String(s)
    .toLowerCase()
    .replace(/\.[a-z0-9]+$/, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const escapeAttr = (s = "") =>
  String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

// Every processed file the current build uses, so only those get published.
let usedFiles = new Set();
// The stored photos themselves, published for the "Full size" links:
// published file name -> path in src/gallery/photos/.
let originals = new Map();

const srcset = (list) => list.map((i) => `${i.url} ${i.width}w`).join(", ");

async function loadGallery() {
  const list = loadYaml(fs.readFileSync(GALLERY_LIST, "utf8")) || [];
  const photos = [];
  usedFiles = new Set();
  originals = new Map();

  for (const entry of list) {
    if (!entry || !entry.file) throw new Error(`${GALLERY_LIST}: every photo needs a "file".`);
    const src = path.join(PHOTO_DIR, entry.file);
    if (!fs.existsSync(src)) {
      throw new Error(`${GALLERY_LIST} lists "${entry.file}", but ${src} doesn't exist.`);
    }

    // Standard sizes below the photo's own width, plus the photo at full size
    // (capped at 4K), so the largest version is always as sharp as possible.
    const { width: original, height: originalHeight } = await sharp(src).metadata();
    const top = Math.min(original, WIDTHS[WIDTHS.length - 1]);
    const widths = [...WIDTHS.filter((w) => w < top), top];

    const meta = await Image(src, {
      widths,
      formats: ["avif", "jpeg"],
      outputDir: IMG_CACHE,
      urlPath: "/img/gallery/",
      sharpAvifOptions: { quality: 72, effort: 4 },
      sharpJpegOptions: { quality: 84, mozjpeg: true, progressive: true },
    });

    for (const f of [...meta.avif, ...meta.jpeg]) usedFiles.add(f.outputPath);
    const jpeg = meta.jpeg;
    const avif = meta.avif;
    const largest = jpeg[jpeg.length - 1];
    const ogImage = [...jpeg].reverse().find((i) => i.width <= 1600) || jpeg[0];

    // Average colour of the photo, shown while it loads.
    const { dominant } = await sharp(jpeg[0].outputPath).stats();
    const color = `rgb(${dominant.r} ${dominant.g} ${dominant.b})`;

    const slug = slugify(entry.slug || entry.file);

    // "Full size" serves the stored photo as is, the best copy there is.
    // The name includes a hash of its contents, so replacing a photo gives
    // it a new address and nobody is served the old one from their cache.
    const hash = crypto.createHash("sha1").update(fs.readFileSync(src)).digest("hex").slice(0, 10);
    const fullName = `${slug}-${hash}${path.extname(src).toLowerCase()}`;
    originals.set(fullName, src);
    photos.push({
      slug,
      url: `/gallery/${slug}/`,
      title: entry.title || "",
      by: entry.by || "",
      where: entry.where || "",
      date: entry.date || null,
      alt: entry.alt || entry.title || "Screenshot from the server",
      featured: Boolean(entry.featured),
      cover: Boolean(entry.cover),
      focus: entry.focus || "50% 50%",
      width: largest.width,
      height: largest.height,
      ratio: +(largest.width / largest.height).toFixed(4),
      color,
      avif: srcset(avif),
      jpeg: srcset(jpeg),
      fallback: (jpeg.find((i) => i.width >= 960) || largest).url,
      thumb: jpeg[0].url,
      og: ogImage.url,
      full: `/img/gallery/full/${fullName}`,
      fullWidth: original,
      fullHeight: originalHeight,
    });
  }

  if (new Set(photos.map((p) => p.slug)).size !== photos.length) {
    throw new Error(`${GALLERY_LIST}: two photos end up with the same slug. Give one a "slug".`);
  }

  photos.forEach((p, i) => {
    p.index = i;
    p.prev = photos[i - 1] ? photos[i - 1].url : null;
    p.next = photos[i + 1] ? photos[i + 1].url : null;
  });
  return photos;
}

// <picture> markup for one gallery photo.
function pictureHtml(p, sizes, { loading = "lazy", cls = "", fetchpriority = "" } = {}) {
  return (
    `<picture${cls ? ` class="${cls}"` : ""}>` +
    `<source type="image/avif" srcset="${p.avif}" sizes="${sizes}">` +
    `<img src="${p.fallback}" srcset="${p.jpeg}" sizes="${sizes}" width="${p.width}" height="${p.height}"` +
    ` alt="${escapeAttr(p.alt)}" loading="${loading}" decoding="async"` +
    (fetchpriority ? ` fetchpriority="${fetchpriority}"` : "") +
    ` style="object-position:${escapeAttr(p.focus)}"` +
    ` onload="this.closest('[data-photo]')?.classList.add('is-loaded')">` +
    `</picture>`
  );
}

function readableDate(dateObj) {
  return new Date(dateObj).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

// "Taken by Alex at Spawn on 2 November 2026", with whichever parts exist.
function photoMeta(p) {
  const parts = [];
  if (p.by) parts.push(`Taken by ${p.by}`);
  if (p.where) parts.push(`${parts.length ? "at" : "At"} ${p.where}`);
  if (p.date) parts.push(`${parts.length ? "on" : "On"} ${readableDate(p.date).replace(/ /g, "\u00a0")}`);
  return parts.join(" ");
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy("src/css");
  eleventyConfig.addPassthroughCopy("src/js");
  eleventyConfig.addPassthroughCopy("src/img");
  eleventyConfig.addPassthroughCopy("src/favicon.ico");
  // Rebuild when the photo list changes.
  eleventyConfig.addWatchTarget(GALLERY_LIST);

  eleventyConfig.addGlobalData("gallery", loadGallery);

  // Copy the processed gallery images the site uses into the output folder.
  eleventyConfig.on("eleventy.after", ({ directories }) => {
    const dest = path.join(directories.output, "img/gallery");
    fs.mkdirSync(dest, { recursive: true });
    for (const file of usedFiles) {
      const target = path.join(dest, path.basename(file));
      if (!fs.existsSync(target)) fs.copyFileSync(file, target);
    }
    const fullDest = path.join(dest, "full");
    fs.mkdirSync(fullDest, { recursive: true });
    for (const [name, src] of originals) {
      const target = path.join(fullDest, name);
      if (!fs.existsSync(target)) fs.copyFileSync(src, target);
    }
  });

  eleventyConfig.addShortcode("photo", (p, sizes, opts = {}) => pictureHtml(p, sizes, opts));

  // Featured photos for the homepage hero, as JSON for the picker script.
  eleventyConfig.addFilter("heroData", (photos) => {
    const featured = photos.filter((p) => p.featured);
    const pool = featured.length ? featured : photos;
    const sizes = "(max-width: 32rem) 100vw, 32rem";
    const data = pool.map((p) => ({
      thumb: p.thumb,
      color: p.color,
      html:
        pictureHtml(p, sizes, { loading: "eager", fetchpriority: "high" }) +
        heroCaption(p),
    }));
    return JSON.stringify(data).replace(/</g, "\\u003c");
  });

  function heroCaption(p) {
    if (!p.title && !p.by) return "";
    const by = p.by ? `<span class="by">by ${escapeAttr(p.by)}</span>` : "";
    const title = p.title ? `<span>${escapeAttr(p.title)}</span>` : "";
    return `<figcaption><a href="${p.url}">${title}${by}</a></figcaption>`;
  }
  eleventyConfig.addFilter("heroCaption", heroCaption);

  // Lightbox data for the gallery page.
  eleventyConfig.addFilter("lightboxData", (photos) =>
    JSON.stringify(
      photos.map((p) => ({
        url: p.url,
        title: p.title,
        meta: photoMeta(p),
        alt: p.alt,
        width: p.width,
        height: p.height,
        color: p.color,
        avif: p.avif,
        jpeg: p.jpeg,
        fallback: p.fallback,
        thumb: p.thumb,
        full: p.full,
      })),
    ).replace(/</g, "\\u003c"),
  );

  // The photo used in link previews of the gallery page: the one marked
  // cover, otherwise the first featured one, otherwise the first one.
  eleventyConfig.addFilter("galleryCover", (photos) =>
    photos.find((p) => p.cover) || photos.find((p) => p.featured) || photos[0],
  );

  eleventyConfig.addFilter("photoMeta", photoMeta);
  eleventyConfig.addFilter("readableDate", readableDate);
  eleventyConfig.addFilter("isoDate", (dateObj) => new Date(dateObj).toISOString().split("T")[0]);

  // Newest-first collection of everything tagged "post"
  eleventyConfig.addCollection("posts", (collectionApi) =>
    collectionApi.getFilteredByTag("post").reverse(),
  );

  return {
    dir: {
      input: "src",
      includes: "_includes",
      output: "_site",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
}
