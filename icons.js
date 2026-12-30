/* 手绘线条图标与款式示意，全部离线。 */
(() => {
  'use strict';
  const paths = {
    home: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    todo: '<rect x="5" y="5" width="14" height="16" rx="2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="m9 14 2 2 4-5"/>',
    audit: '<path d="M12 3 4 6v6c0 4 4 7 8 9 4-2 8-5 8-9V6zM9 12l2 2 4-4"/>',
    sales: '<path d="M4 19V5m0 14h16M8 15v-3m5 3V8m5 7V4"/>',
    people: '<circle cx="9" cy="8" r="3.5"/><path d="M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M16 5a3 3 0 0 1 0 6m2 3q3 1 3 5"/>',
    goods: '<path d="m3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5"/>',
    member: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="11" r="2"/><path d="M6 16q3-4 6 0m3-6h3m-3 4h2"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 5 2.2q-2 1.3-2 2.8m0 3v.1"/>',
    settings: '<path d="M4 7h9m4 0h4M4 17h4m4 0h9"/><circle cx="15" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
    shop: '<path d="M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0M5 14v6h14v-6M9 10l1-6m5 6-1-6m-4 16v-4h4v4"/>',
    doc: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5v5h5M9 12h6m-6 4h5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>',
    right: '<path d="m9 6 6 6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>', up: '<path d="M6 18 18 6M7 6h11v11"/>',
    lower: '<path d="M6 6l12 12M7 18h11V7"/>',
    cash: '<rect x="2" y="5" width="20" height="14" rx="3"/><path d="m9 9 3 3 3-3m-3 3v4m-3-3h6"/>',
    ticket: '<path d="M5 21V3l3 1 4-1 4 1 3-1v18l-3-1-4 1-4-1zM9 9h6m-6 4h4"/>',
    rate: '<path d="M4 20 20 4"/><circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/>',
    edit: '<path d="m4 16-1 5 5-1L20 8q2-2 0-4t-4 0zM14 6l4 4"/>',
    check: '<path d="m4 12 5 5L20 6"/>', x: '<path d="M5 5l14 14M5 19 19 5"/>',
    reset: '<path d="M3 4v6h6M4 10a8.5 8.5 0 1 1 1 7"/>',
    warn: '<path d="M10.4 4.5q1.6-3 3.2 0l8 14q1 2-2 2H4q-3 0-1.6-2zM12 9v5m0 3v.1"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 14h2m4 0h2m-8 3h2"/>',
    plus: '<path d="M12 4v16M4 12h16"/>',
    tag: '<path d="M3 3h9l9 9-9 9-9-9z"/><circle cx="8" cy="8" r="1"/>'
  };
  function icon(name, size=18) {
    return '<svg aria-hidden="true" class="ico" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">'+(paths[name] || '')+'</svg>';
  }
  const shapes = {
    shirt: ['#e7eff3','#a3c2d4','#4b7287','M22 13l7-3q5 5 10 0l7 3 13 10-6 10-7-4 1 27H21l1-27-8 4-5-10z','M29 10l5 7-6 4-4-9m15-2-5 7 6 4 4-9M34 17v39m4-29h7v7l-3.5 2-3.5-2zM21 52h26M10 25l6 7m41-7-6 7'],
    knit: ['#f2ece0','#dfc9a9','#927859','M22 13l7-3 5 9 5-9 7 3q5 3 6 10l6 29-8 2-6-22 2 24H22l2-24-6 22-8-2 6-29q1-7 6-10z','M29 10l5 9 5-9m-5 9v37M23 51h22M11 47l8 2m30 0 8-2M26 35v9h5m11-9v9h-5M36 25h.3M36 31h.3M36 37h.3M36 43h.3'],
    pants: ['#e5e7eb','#828e9b','#465162','M22 8h24l4 51H36l-2-34-2 34H18z','M22 14h24M21 21q5-1 6-7m20 7q-5-1-6-7m-7 0v11m-15 30h13m4 0h13M27 23l-1 30m15-30 1 30'],
    dress: ['#f4e9e1','#d6a891','#955f49','M24 12l5-3q5 6 10 0l5 3 11 11-6 7-5-6-4 8 12 25q-18 5-36 0l12-25-4-8-5 6-6-7z','M29 9l5 13 5-13M28 29h12m-12 3h12m-6 0-2 23m4-23 6 22m-11-22-7 21M18 54q16 4 32 0'],
    jacket: ['#e1eae3','#93aa98','#4e6855','M24 12l5-3h10l5 3 9 6 5 35-8 1-5-23 2 26H21l2-26-5 23-8-1 5-35z','M29 9l5 8 5-8M24 12l4 9 6-4 6 4 4-9M34 17v40M24 27h7v9h-7zM37 27h7v9h-7zM22 52h24']
  };
  function garment(type) {
    const [bg,fill,line,silhouette,detail]=shapes[type]||shapes.shirt;
    return '<svg aria-hidden="true" class="garment" viewBox="0 0 68 68"><rect width="68" height="68" rx="12" fill="'+bg+'"/><g stroke="'+line+'" stroke-width="1.25" stroke-linejoin="round"><path fill="'+fill+'" d="'+silhouette+'"/><path fill="none" d="'+detail+'"/></g></svg>';
  }
  globalThis.ShopArt = {icon,garment};
})();
