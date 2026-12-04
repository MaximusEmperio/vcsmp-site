// Gallery lightbox. Without JavaScript every tile is a plain link to the
// photo's own page, so this only enhances what's already there.

const photos = JSON.parse(document.getElementById("galleryData").textContent);
const grid = document.getElementById("galleryGrid");
const dialog = document.getElementById("lightbox");
const stage = document.getElementById("lbStage");
const low = document.getElementById("lbLow");
const full = document.getElementById("lbFull");
const fullSource = full.querySelector("source");
const fullImg = full.querySelector("img");
const els = {
  title: document.getElementById("lbTitle"),
  meta: document.getElementById("lbMeta"),
  count: document.getElementById("lbCount"),
  page: document.getElementById("lbPage"),
  fullsize: document.getElementById("lbFullsize"),
  prev: document.getElementById("lbPrev"),
  next: document.getElementById("lbNext"),
  close: document.getElementById("lbClose"),
};

let current = -1;
let opener = null;

function show(index) {
  current = (index + photos.length) % photos.length;
  const p = photos[current];

  // Show the small version straight away, then swap in the sharp one.
  dialog.classList.remove("is-sharp");
  stage.style.setProperty("--photo-color", p.color);
  stage.style.setProperty("--r", p.width / p.height);
  const tile = grid.querySelector(`[data-index="${current}"] img`);
  low.src = tile && tile.complete && tile.currentSrc ? tile.currentSrc : p.thumb;

  fullImg.removeAttribute("src");
  fullSource.srcset = p.avif;
  fullImg.srcset = p.jpeg;
  fullImg.src = p.fallback;
  fullImg.alt = p.alt;
  fullImg.width = p.width;
  fullImg.height = p.height;
  if (fullImg.complete && fullImg.naturalWidth) dialog.classList.add("is-sharp");

  els.title.textContent = p.title || "Untitled";
  els.meta.textContent = p.meta;
  els.meta.hidden = !p.meta;
  els.count.textContent = `${current + 1} of ${photos.length}`;
  els.page.href = p.url;
  els.fullsize.href = p.full;

  const single = photos.length < 2;
  els.prev.hidden = single;
  els.next.hidden = single;

  history.replaceState({ lightbox: current }, "", p.url);
  document.title = `${p.title || "Photo"} | VCSMP`;
}

fullImg.addEventListener("load", () => dialog.classList.add("is-sharp"));

function open(index, from) {
  opener = from || null;
  // Add a history entry so the back button (or swipe back) closes the viewer.
  history.pushState({ lightbox: index }, "", photos[index].url);
  dialog.showModal();
  show(index);
}

const originalTitle = document.title;
dialog.addEventListener("close", () => {
  document.title = originalTitle;
  if (history.state && "lightbox" in history.state) history.back();
  if (opener) opener.focus({ preventScroll: false });
  current = -1;
});

window.addEventListener("popstate", (e) => {
  if (dialog.open && !(e.state && "lightbox" in e.state)) {
    dialog.close();
  } else if (!dialog.open && e.state && "lightbox" in e.state) {
    // Came forward into the viewer.
    dialog.showModal();
    show(e.state.lightbox);
  }
});

grid.addEventListener("click", (e) => {
  const link = e.target.closest("a[data-index]");
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
  e.preventDefault();
  open(Number(link.dataset.index), link);
});

els.prev.addEventListener("click", () => show(current - 1));
els.next.addEventListener("click", () => show(current + 1));
els.close.addEventListener("click", () => dialog.close());

dialog.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") { e.preventDefault(); show(current - 1); }
  if (e.key === "ArrowRight") { e.preventDefault(); show(current + 1); }
});

// Clicking the empty space around the photo closes the viewer.
stage.addEventListener("click", (e) => {
  if (e.target !== stage) return;
  dialog.close();
});

// Swipe left and right on touch screens.
let startX = null;
let startY = null;
stage.addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse") return;
  startX = e.clientX;
  startY = e.clientY;
});
stage.addEventListener("pointerup", (e) => {
  if (startX === null) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;
  startX = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) show(current + (dx < 0 ? 1 : -1));
});
stage.addEventListener("pointercancel", () => { startX = null; });
