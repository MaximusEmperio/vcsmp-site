# VCSMP site

FULL DISCLOSURE: i did NOT write this. i SUCK at web design so Claude was responsible for most of this (ikik ai slop whatever).

The site is built with [Eleventy](https://www.11ty.dev/), a static site generator: it takes the templates and Markdown in `src/` and turns them into plain HTML in `_site/`. Every push to `main` builds the site and publishes it to GitHub Pages (see `.github/workflows/deploy.yml`).

## Running it locally

```sh
npm install
npm start          # http://localhost:8080, reloads as you edit
```

## Adding gallery photos

1. Run `npm run add-photo -- path/to/screenshot.png` (you can pass several files). It shrinks each one to at most 3840px wide, saves a JPEG copy in `src/gallery/photos/`, and adds a starter entry to `src/gallery/photos.yaml`.
2. Fill in the entry in `src/gallery/photos.yaml`: title, who took it, where, and `featured: true` if it should appear at the top of the homepage. The file explains every field.
3. Commit the JPEG and the YAML change.

Keep the raw PNGs out of the repo: git keeps every file forever, so a few hundred 20 MB screenshots would make the repo huge. The copies `add-photo` makes are a few MB at most. At build time each photo is turned into smaller AVIF and JPEG versions (480px up to 3840px wide), so phones download a small file and 4K screens get the full thing. Those versions are cached in `.cache/`, locally and in the GitHub Action, so only new photos slow the build down.

Every photo gets its own page at `/gallery/<name>/` with a proper link preview, so you can share a single shot in Discord.

## Writing an announcement

Add a Markdown file to `src/posts/`, with front matter like this:

```md
---
title: The End is open
date: 2026-12-20
excerpt: One line shown in the news list and in link previews.
image: /img/posts/some-header.jpg   # optional, put the file in src/img/posts/
---
```

## Where things are

| Path | What it is |
| --- | --- |
| `src/_data/site.json` | Server address, Bedrock port, version, Discord and map links |
| `src/index.njk` | Homepage |
| `src/gallery/` | Gallery page, per-photo pages, the photo list and the photos |
| `src/posts/` | Announcements |
| `src/_includes/` | Shared page layouts |
| `src/css/style.css` | All the styling |
| `src/js/` | Homepage status and copy button, gallery viewer |
| `eleventy.config.js` | Build setup, including the image processing |
