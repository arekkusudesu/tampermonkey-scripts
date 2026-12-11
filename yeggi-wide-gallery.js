// ==UserScript==
// @name         Yeggi Wide Gallery
// @namespace    local.yeggi-wide-gallery
// @version      1.3.0
// @description  Hide ad spaces and use the full page width for Yeggi result thumbnails.
// @match        https://www.yeggi.com/q/*
// @match        https://yeggi.com/q/*
// @run-at       document-idle
// @grant        none
// @noframes
// ==/UserScript==

(() => {
  'use strict';
  const style = document.createElement('style');
  style.textContent = `
    .desktop_header_ad, .desktop_content_ad, .adbttm_right_300,
    .fuse-slot, .fuse-slot-dynamic,
    [id^="google_ads_iframe"], #google_ads_top_frame,
    #adDisplayBanner, #displayBannerSlotContainer,
    [class*="publift-widget-sticky_footer"] {
      display: none !important;
    }

    body, #bdy { max-width: none !important; }
    #c_main {
      float: none !important;
      width: auto !important;
      max-width: none !important;
      margin: 12px !important;
      padding: 0 !important;
    }
    #c_main > ol {
      display: grid !important;
      grid-template-columns: repeat(auto-fill, minmax(min(200px, 100%), 1fr)) !important;
      gap: 16px !important;
      width: 100% !important;
      max-width: none !important;
      margin: 0 !important;
      padding: 0 !important;
      list-style: none !important;
    }
    #c_main > ol > li {
      display: block !important;
      float: none !important;
      width: auto !important;
      min-width: 0 !important;
      height: auto !important;
      margin: 0 !important;
      padding: 0 !important;
    }
    #c_main .item_1_A, #c_main .item_2,
    #c_main .item_2_img_1, #c_main .item_3_B_1,
    #c_main .item_3_B_2 {
      width: 100% !important;
      max-width: none !important;
      box-sizing: border-box !important;
    }
    #c_main .item_1_A { margin: 0 !important; height: auto !important; }
    #c_main .item_2 {
      height: auto !important;
      aspect-ratio: 10 / 9;
      overflow: hidden;
    }
    #c_main .item_2_img_1 { height: 100% !important; }
    #c_main .item_2_img_1 img {
      display: block !important;
      width: 100% !important;
      height: 100% !important;
      object-fit: contain !important;
    }
    #c_main .item_3_B_1, #c_main .item_3_B_2 { display:none !important; }
    #c_main .img-overlay {display:none !important;}
    #c_main .model-price {margin-left:auto;font-weight:600;white-space:nowrap;color:#444}
    #c_main .model-visit {display:flex;align-items:center;gap:7px;padding:9px 2px;color:#16766c;font:600 13px/1.4 system-ui;text-decoration:none}
    #c_main .model-visit:hover {text-decoration:underline}
    #c_main .model-visit img {width:18px;height:18px;object-fit:contain}
    #c_main > ol > li:not(:has(a[href^="/goto/"])) { display:none !important; }
  `;
  document.head.append(style);

  // Some ad slots reserve space in an unlabelled wrapper.
  function collapseAdWrappers() {
    for (const slot of document.querySelectorAll('.fuse-slot, .fuse-slot-dynamic, .desktop_header_ad, .desktop_content_ad')) {
      let wrapper = slot;
      while (wrapper.parentElement && wrapper.parentElement !== document.body) {
        const parent = wrapper.parentElement;
        if (parent.querySelector('a[href^="/goto/"], #c_main, #search_field, form, h1, h2')) break;
        if (parent.querySelectorAll('img:not([width="1"]), a, button, input').length) break;
        wrapper = parent;
      }
      if (wrapper.style.display !== 'none') wrapper.style.setProperty('display', 'none', 'important');
    }
  }
  const hostDomains = {
    'printables':'printables.com',
    'makerworld':'makerworld.com',
    'thingiverse':'thingiverse.com',
    'cults':'cults3d.com',
    'cgtrader':'cgtrader.com',
    'creality cloud':'crealitycloud.com',
    'nexprint':'nexprint.com',
    'myminifactory':'myminifactory.com',
    'thangs':'thangs.com',
    'pinshape':'pinshape.com'
  };

  function addModelLinks() {
    for (const card of document.querySelectorAll('#c_main > ol > li .item_1_A')) {
      if (card.querySelector('.model-visit')) continue;
      const model = card.querySelector('a[href^="/goto/"]');
      if (!model) continue;
      const overlay = card.querySelector('.img-overlay');
      const site = overlay?.querySelectorAll('i')[1]?.textContent.trim() || '';
      const download = overlay?.querySelectorAll('i')[0]?.textContent.trim().toLowerCase() || '';
      const domain = hostDomains[site.toLowerCase()];
      const link = document.createElement('a');
      link.className = 'model-visit';
      // Keep Yeggi's original model destination, including its redirect.
      link.href = model.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const title = card.querySelector('[id$="_txt"]')?.textContent.replace(/^\s*Tags\s*/, '').trim();
      link.title = title || 'Open model on hosting site';
      if (domain) {
        const icon = document.createElement('img');
        icon.src = 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(domain) + '&sz=32';
        icon.alt = '';
        icon.referrerPolicy = 'no-referrer';
        icon.addEventListener('error', () => icon.remove(), {once:true});
        link.append(icon);
      }
      const label = document.createElement('span');
      label.textContent = 'Visit model' + (site ? ' · ' + site : '');
      link.append(label);
      if (download === 'free' || download === 'for sale') {
        const price = document.createElement('span');
        price.className = 'model-price';
        price.textContent = download === 'free' ? 'Free' : '💲';
        price.setAttribute('aria-label', download === 'free' ? 'Free download' : 'Paid download');
        link.append(price);
      }
      card.append(link);
    }
  }
  addModelLinks();
  collapseAdWrappers();
  let queued = false;
  new MutationObserver(() => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      collapseAdWrappers();
      addModelLinks();
    });
  }).observe(document.body, {childList:true, subtree:true});
})();
