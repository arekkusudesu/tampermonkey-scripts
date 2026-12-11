// ==UserScript==
// @name         Airbnb Large Photo Gallery
// @namespace    local.airbnb-large-photo-gallery
// @version      1.21.0
// @description  Browse Airbnb listing photos in a gallery and open them at 95% of the viewport.
// @match        https://*.airbnb.com/*
// @match        https://*.airbnb.co.nz/*
// @match        https://*.airbnb.com.au/*
// @match        https://*.airbnb.co.uk/*
// @match        https://*.airbnb.ca/*
// @match        https://*.airbnb.co.in/*
// @match        https://*.airbnb.ie/*
// @match        https://*.airbnb.es/*
// @match        https://*.airbnb.fr/*
// @match        https://*.airbnb.de/*
// @match        https://*.airbnb.it/*
// @match        https://*.airbnb.com.sv/*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

(() => {
'use strict';
function openGallery() {
  const previous = document.getElementById('airbnb-large-gallery');
  if (previous) return true;

  const photos = new Map();
  function collect(raw, label = '', group = null) {
    try {
      const url = new URL(raw, location.href);
      if (url.protocol !== 'https:' || !/^(?:[a-z0-9-]+\.)*muscache\.com$/i.test(url.hostname)) return;
      const match = url.pathname.match(/\/(Hosting(?:-[^/]+)?|p2p)\/.+/i);
      if (!match || !/\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) return;
      const key = match[0].replace(/\.(?:jpe?g|png|webp|avif)$/i, '');
      if (photos.has(key)) return;
      const original = new URL(url);
      original.search = '';
      photos.set(key, {label, group, original:original.href, fallback:url.href});
    } catch {
      // Ignore values that are not image URLs.
    }
  }

  const collectImages = scope => {
    for (const image of scope.querySelectorAll('img')) {
      collect(image.currentSrc || image.src, image.alt);
    }
  };
  const dialogs = [...document.querySelectorAll('[role="dialog"], dialog[open]')];
  // Read the photo tour in DOM order. Its room headings precede their images.
  const tour = findPhotoTour();
  if (tour) {
    let group = null;
    for (const node of tour.querySelectorAll('h1,h2,h3,h4,[role="heading"],img')) {
      if (node.tagName === 'IMG') {
        if (group) collect(node.currentSrc || node.src, node.alt, group);
        continue;
      }
      const label = node.textContent.trim().replace(/\s+/g, ' ');
      if (label && label.length <= 80 && !/^photo tour$/i.test(label)) {
        group = {label};
      }
    }
  }
  for (const dialog of dialogs) collectImages(dialog);
  collectImages(document.querySelector('main') || document);

  // Airbnb can include gallery URLs in the page before lazy images render.
  const structured = document.querySelectorAll('script[type="application/json"], script[type="application/ld+json"], script[data-deferred-state]');
  for (const script of structured) {
    const raw = script.textContent.replace(/\\u002[fF]/g, '/').replace(/\\\//g, '/');
    for (const match of raw.matchAll(/https:\/\/[a-z0-9.-]+\.muscache\.com\/[^"\s<>\\]+/gi)) collect(match[0]);
  }
  const sections = new Map();
  for (const item of photos.values()) {
    if (!sections.has(item.group)) sections.set(item.group, []);
    sections.get(item.group).push(item);
  }
  const grouped = [...sections.keys()].some(Boolean);
  const items = [...sections.values()].flat();
  if (!items.length) return false;

  const host = document.createElement('div');
  host.id = 'airbnb-large-gallery';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
    :host{all:initial}*{box-sizing:border-box}
    dialog{position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;border:0;padding:0;background:#f1f0ed;color:#242321;font:16px system-ui}
    header{position:sticky;top:0;z-index:1;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:5px 14px;background:#fff}
    header>div{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}header .close{padding:4px 10px}header h1{font-size:18px;margin:0}small{color:#555}
    button{font:inherit;cursor:pointer;color:inherit;border:1px solid #ccc;border-radius:8px;background:#fff;padding:8px 12px}
    button:focus-visible{outline:3px solid #047b83;outline-offset:3px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:12px;padding:16px}
    .grid.grouped{display:block}
    .room-group{border:1px solid #b8a9dc;border-radius:8px;margin:0 0 12px;padding:8px;min-width:0}
    .room-group:nth-child(even){border-color:#9bbacf}
    .room-group legend{font-size:15px;font-weight:650;padding:0 6px}
    .room-tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,220px),1fr));gap:12px}
    .thumb{padding:0;overflow:hidden;aspect-ratio:4/3;background:#dedbd7}
    .thumb img{display:block;width:100%;height:100%;object-fit:cover}
    .viewer{position:absolute;inset:0;background:#232322;display:grid;place-items:center;color:#fff;grid-template-rows:minmax(0,1fr)}
    dialog.viewing{display:grid;grid-template-rows:auto minmax(0,1fr);overflow:hidden}
    dialog.viewing .index{display:contents}
    dialog.viewing .grid{display:none}
    dialog.viewing .viewer{position:relative;min-height:0;overflow:hidden}
    .viewer[hidden], [hidden]{display:none!important}
    .photo{display:block;width:95vw;height:100%;object-fit:contain}
    .viewer button{position:absolute;background:#151515dd;color:#fff;border-color:#ffffff75}
    .header-actions{display:flex;align-items:center;gap:8px}
    .header-actions .back{padding:4px 10px}
    .count{position:absolute;left:50%;transform:translateX(-50%);font-size:16px;font-weight:600;color:#444;font-variant-numeric:tabular-nums;white-space:nowrap}
    @media(max-width:640px){dialog.viewing header{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);gap:5px;padding-inline:6px}dialog.viewing header h1{font-size:14px}dialog.viewing header .total{display:none}dialog.viewing header .count{position:static;transform:none}dialog.viewing .header-actions{justify-content:flex-end;flex-wrap:wrap;gap:3px}dialog.viewing .header-actions button{font-size:12px;padding-inline:5px}}
    .prev,.next{top:50%;transform:translateY(-50%);font-size:22px}.prev{left:8px}.next{right:8px}
    .loading{position:absolute;right:clamp(12px,3.5vw,72px);bottom:18px;background:#151515ee;padding:8px 12px;border-radius:8px;font-size:13px}
    .preload{position:absolute;z-index:2;right:clamp(12px,3.5vw,72px);bottom:78px;display:grid;justify-items:end;gap:5px}
    .viewer .preload button{position:static}
    .preload-status{background:#151515ee;color:#fff;border-radius:6px;padding:4px 7px;font-size:12px}
    .preload-status:empty{display:none}
    .loading progress{display:block;width:108px;height:8px;margin-top:5px;accent-color:#4ade80}
    .controls-help{position:absolute;left:12px;bottom:18px;z-index:2;background:#151515dc;color:#eee;border:1px solid #ffffff30;border-radius:9px;padding:9px 11px;font-size:12px;line-height:1.5;max-width:calc(50vw - 24px);pointer-events:none}
    .controls-help strong{display:block;font-size:12px;margin-bottom:3px}
    .controls-help dl{display:grid;grid-template-columns:auto auto;gap:1px 12px;margin:0}
    .controls-help dt,.controls-help dd{margin:0}
    .controls-help dt{color:#bbb}
    @media(max-width:600px){.controls-help{font-size:10px;padding:6px;max-width:44vw}.controls-help dl{grid-template-columns:1fr;gap:0}.controls-help dd{margin-bottom:3px}}
    .photo-room{position:absolute;bottom:20px;left:50%;transform:translateX(-50%);z-index:1;max-width:min(240px,42vw);padding:4px 10px;border-radius:8px;background:#fff;color:#222;font-size:clamp(16px,1.25vw,24px);font-weight:700;line-height:1.15;overflow-wrap:anywhere;pointer-events:none}
    .image-error{position:absolute;background:#151515;padding:10px;border-radius:8px}
    </style><dialog aria-labelledby="gallery-title">
    <div class="index"><header><div><h1 id="gallery-title">Listing photos</h1><small class="total"></small></div><span class="count" aria-live="polite" hidden></span><div class="header-actions"><button type="button" class="back" hidden>All photos</button><button type="button" class="close">Close</button></div></header><div class="grid"></div></div>
    <div class="viewer" hidden><img class="photo" draggable="false"><span class="photo-room" hidden></span><aside class="controls-help" aria-label="Photo controls"><strong>Controls</strong><dl><dt>← / →</dt><dd>Previous / next photo</dd><dt>Wheel over photo</dt><dd>Zoom in / out</dd><dt>Drag when zoomed</dt><dd>Pan photo</dd><dt>Wheel outside photo</dt><dd>Up: previous · Down: next</dd><dt>Esc</dt><dd>Back to gallery</dd></dl></aside><div class="loading" role="status" hidden>Loading photo…<progress aria-label="Loading photo"></progress></div><div class="preload"><button type="button">Preload images</button><span class="preload-status" role="status"></span></div><span class="image-error" role="status" hidden>Photo could not load</span>

    <button type="button" class="prev" aria-label="Previous photo">‹</button><button type="button" class="next" aria-label="Next photo">›</button></div></dialog>`;
  const get = selector => root.querySelector(selector);
  const modal = get('dialog');
  const viewer = get('.viewer');
  const photo = get('.photo');
  const error = get('.image-error');
  const back = get('.back');
  const count = get('.count');
  const loading = get('.loading');
  const roomLabel = get('.photo-room');
  const preloadButton = get('.preload button');
  const preloadStatus = get('.preload-status');
  const loaded = new Map();
  let preloading = false;
  let preloadImage;
  let preloadTimer;

  function stopPreload(message = '') {
    preloading = false;
    clearTimeout(preloadTimer);
    preloadButton.textContent = 'Preload images';
    preloadStatus.textContent = message;
  }

  function preloadNext() {
    if (!preloading) return;
    const item = items.find(photo => !loaded.has(photo));
    if (!item) {
      stopPreload('All photos preloaded✅');
      return;
    }
    preloadStatus.textContent = 'Slowly caching all images… ' + loaded.size + ' / ' + items.length;
    const image = new Image();
    preloadImage = image;
    image.onload = () => {
      loaded.set(item, image.src);
      preloadImage = null;
      if (preloading) preloadTimer = setTimeout(preloadNext, 1500);
    };
    image.onerror = () => {
      preloadImage = null;
      if (preloading) stopPreload('Preloading stopped: a photo could not load');
    };
    image.src = item.original;
  }

  preloadButton.onclick = () => {
    if (preloading) {
      stopPreload('Preloading stopped');
      return;
    }
    preloading = true;
    preloadButton.textContent = 'Stop preloading';
    preloadStatus.textContent = 'Slowly caching all images…';
    if (!preloadImage) preloadNext();
  };

  let request = 0;
  let loadingTimer;

  function hideLoading() {
    clearTimeout(loadingTimer);
    loading.hidden = true;
  }
  let current = 0;
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let lastStep = -Infinity;

  let drag = null;

  function applyZoom() {
    const fit = Math.min(photo.offsetWidth / photo.naturalWidth, photo.offsetHeight / photo.naturalHeight);
    const limitX = Math.max(0, (photo.naturalWidth * fit * zoom - viewer.clientWidth) / 2);
    const limitY = Math.max(0, (photo.naturalHeight * fit * zoom - viewer.clientHeight) / 2);
    offsetX = Math.max(-limitX, Math.min(limitX, offsetX));
    offsetY = Math.max(-limitY, Math.min(limitY, offsetY));
    photo.style.transform = 'translate(' + offsetX + 'px, ' + offsetY + 'px) scale(' + zoom + ')';
    photo.style.cursor = 'move';
  }

  function stopPan() {
    if (!drag) return;
    const {id} = drag;
    drag = null;
    if (photo.hasPointerCapture(id)) photo.releasePointerCapture(id);
  }

  photo.addEventListener('pointerdown', event => {
    if (zoom <= 1 || drag || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    photo.setPointerCapture(event.pointerId);
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY};
  });

  photo.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    offsetX += event.clientX - drag.x;
    offsetY += event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    applyZoom();
  });

  for (const eventName of ['pointerup','pointercancel','lostpointercapture']) {
    photo.addEventListener(eventName, event => {
      if (event.pointerId === drag?.id) stopPan();
    });
  }

  function resetZoom() {
    stopPan();
    photo.style.cursor = '';
    zoom = 1;
    offsetX = 0;
    offsetY = 0;
    photo.style.transform = '';
  }
  let lastTile;
  let gridScroll = 0;
  const thumbnails = new Map();

  function show(index) {
    current = (index + items.length) % items.length;
    const item = items[current];
    const token = ++request;
    error.hidden = true;
    hideLoading();
    loadingTimer = setTimeout(() => {
      if (token === request && modal.open) loading.hidden = false;
    }, 200);
    resetZoom();
    const thumbnail = thumbnails.get(item);
    const preview = thumbnail.currentSrc || thumbnail.src;
    photo.alt = item.label || 'Listing photo ' + (current + 1);
    roomLabel.textContent = item.group?.label || (grouped ? 'Other photos' : '');
    roomLabel.hidden = !roomLabel.textContent;
    photo.src = loaded.get(item) || preview;

    const pending = new Image();
    pending.onload = () => {
      if (token !== request) return;
      loaded.set(item, pending.src);
      photo.src = pending.src;
      hideLoading();
    };
    pending.onerror = () => {
      if (token !== request) return;
      if (pending.src !== item.fallback) {
        pending.src = item.fallback;
      } else {
        hideLoading();
        error.textContent = photo.complete && photo.naturalWidth ? 'Full-resolution photo could not load' : 'Photo could not load';
        error.hidden = false;
      }
    };
    pending.src = loaded.get(item) || item.original;
    back.hidden = false;
    count.hidden = false;
    count.textContent = (current + 1) + ' / ' + items.length;
    modal.classList.add('viewing');
    viewer.hidden = false;
  }

  function showGrid() {
    stopPreload();
    resetZoom();
    request++;
    hideLoading();
    viewer.hidden = true;
    roomLabel.hidden = true;
    back.hidden = true;
    count.hidden = true;
    modal.classList.remove('viewing');
    modal.scrollTop = gridScroll;
    lastTile?.focus();
  }

  get('.total').textContent = items.length + ' photos found';
  const grid = get('.grid');
  const groupGrids = new Map();
  if (grouped) {
    grid.classList.add('grouped');
    for (const group of sections.keys()) {
      const section = document.createElement('fieldset');
      section.className = 'room-group';
      const label = document.createElement('legend');
      label.textContent = group?.label || 'Other photos';
      const tiles = document.createElement('div');
      tiles.className = 'room-tiles';
      section.append(label, tiles);
      grid.append(section);
      groupGrids.set(group, tiles);
    }
  }
  items.forEach((item,index) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = 'thumb';
    tile.setAttribute('aria-label', 'Open photo ' + (index + 1) + (item.label ? ', ' + item.label : ''));
    const image = document.createElement('img');
    image.alt = '';
    image.loading = 'lazy';
    const thumbnail = new URL(item.original);
    thumbnail.searchParams.set('im_w','480');
    image.onerror = () => {
      if (image.src !== item.fallback) image.src = item.fallback;
    };
    image.src = thumbnail.href;
    thumbnails.set(item, image);
    tile.append(image);
    tile.addEventListener('click', () => {
      lastTile = tile;
      gridScroll = modal.scrollTop;
      show(index);
      back.focus();
    });
    (groupGrids.get(item.group) || grid).append(tile);
  });

  get('.close').onclick = () => modal.close();
  back.onclick = showGrid;
  get('.prev').onclick = () => show(current - 1);
  get('.next').onclick = () => show(current + 1);
  modal.addEventListener('cancel', event => {
    if (viewer.hidden) return;
    event.preventDefault();
    showGrid();
  });
  viewer.addEventListener('wheel', event => {
    if (event.ctrlKey || !event.deltaY) return;
    event.preventDefault();
    const direction = Math.sign(event.deltaY);
    const rect = photo.getBoundingClientRect();
    // object-fit leaves empty space inside the image element.
    const fit = Math.min(rect.width / photo.naturalWidth, rect.height / photo.naturalHeight);
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const x = event.clientX - centerX;
    const y = event.clientY - centerY;
    const onPhoto = photo.naturalWidth && Math.abs(x) <= photo.naturalWidth * fit / 2
      && Math.abs(y) <= photo.naturalHeight * fit / 2;

    if (onPhoto) {
      const pixels = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 120 : 1;
      const amount = Math.min(Math.abs(event.deltaY) * pixels, 120);
      const nextZoom = Math.max(1, Math.min(5, zoom * Math.exp(-direction * amount / 400)));
      if (nextZoom === 1) {
        resetZoom();
      } else if (nextZoom !== zoom) {
        const ratio = nextZoom / zoom;
        offsetX += x * (1 - ratio);
        offsetY += y * (1 - ratio);
        zoom = nextZoom;
        applyZoom();
      }
      return;
    }

    // Treat a burst of trackpad events as one navigation step.
    const now = performance.now();
    const elapsed = now - lastStep;
    lastStep = now;
    if (elapsed > 160) show(current + direction);
  }, {passive:false});

  modal.addEventListener('keydown', event => {
    if (!viewer.hidden && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      showGrid();
      return;
    }
    if (viewer.hidden || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    show(current + (event.key === 'ArrowLeft' ? -1 : 1));
  });
  modal.addEventListener('close', () => {
    stopPreload();
    request++;
    hideLoading();
    host.remove();
  });
  document.documentElement.append(host);
  modal.showModal();
  get('.close').focus();
  return true;
}

const launchStyle = document.createElement('style');
launchStyle.textContent = `
  #airbnb-large-gallery-launch:not(:hover):not(:focus-visible) {
    animation: airbnbGalleryGlow 2.4s ease-in-out infinite !important;
  }
  @keyframes airbnbGalleryGlow {
    0%, 100% {box-shadow:0 0 12px 4px #6366f177,0 0 24px 6px #8b5cf655}
    50% {box-shadow:0 0 28px 12px #6366f1bb,0 0 68px 23px #8b5cf699}
  }
  @media (prefers-reduced-motion: reduce) {
    #airbnb-large-gallery-launch:not(:hover):not(:focus-visible) {
      animation:none !important;
      box-shadow:0 0 28px 9px #8b5cf688 !important;
    }
  }
`;
document.head.append(launchStyle);
const launch = document.createElement('button');
launch.id = 'airbnb-large-gallery-launch';
launch.type = 'button';
launch.textContent = 'Open large gallery';
launch.style.cssText = 'position:fixed;right:20px;bottom:20px;z-index:2147483647;padding:10px 16px;border:0;border-radius:12px;background:linear-gradient(135deg,#6366f1,#8b5cf6);color:white;box-shadow:0 2px 12px #0005;font:600 14px system-ui;cursor:pointer';
function findPhotoTour() {
  return [...document.querySelectorAll('[role="dialog"], dialog[open]')].reverse().find(dialog =>
    dialog.getClientRects().length &&
    [...dialog.querySelectorAll('h1,h2,h3,h4,[role="heading"]')]
      .some(heading => /^photo tour$/i.test(heading.textContent.trim())));
}

launch.addEventListener('click', async () => {
  const listing = location.pathname;
  launch.disabled = true;
  try {
    if (!findPhotoTour()) {
      const showPhotos = [...document.querySelectorAll('button, a, [role="button"]')]
        .find(control => control !== launch && control.getClientRects().length &&
          /^(show|view) all photos$/i.test((control.getAttribute('aria-label') || control.textContent).trim()));
      if (showPhotos) {
        launch.textContent = 'Loading photo tour…';
        showPhotos.click();
        const deadline = performance.now() + 5000;
        while (location.pathname === listing && performance.now() < deadline) {
          if (findPhotoTour()?.querySelector('img[src*="muscache.com"], img[srcset*="muscache.com"]')) break;
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }
    }
    if (location.pathname !== listing) return;
    // The tour can change the query string without leaving the listing.
    lastUrl = location.href;
    if (!openGallery()) {
      launch.textContent = 'Open Airbnb’s Show all photos first';
      setTimeout(() => {
        if (!launch.disabled) launch.textContent = 'Open large gallery';
      }, 3500);
      return;
    }
  } finally {
    launch.disabled = false;
    if (launch.textContent === 'Loading photo tour…') launch.textContent = 'Open large gallery';
  }
});

function placeLauncher() {
  if (!/^\/rooms\/\d+\/?$/.test(location.pathname)) {
    launch.remove();
    return;
  }
  const dialogs = [...document.querySelectorAll('dialog[open], [role="dialog"]')];
  const visibleDialog = dialogs.reverse().find(dialog => dialog.getClientRects().length);
  const parent = visibleDialog || document.body;
  if (launch.parentNode !== parent) parent.append(launch);
}

let queued = false;
new MutationObserver(() => {
  if (queued) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    placeLauncher();
  });
}).observe(document.body, {childList:true, subtree:true, attributes:true, attributeFilter:['open','aria-modal']});
window.addEventListener('popstate', placeLauncher);
let lastUrl = location.href;
setInterval(() => {
  if (location.href === lastUrl) return;
  lastUrl = location.href;
  document.getElementById('airbnb-large-gallery')?.shadowRoot.querySelector('dialog')?.close();
  placeLauncher();
}, 500);
placeLauncher();

})();
