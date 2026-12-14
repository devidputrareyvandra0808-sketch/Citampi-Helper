/* Citampi Helper — logika tampilan & pencarian
   Data dimuat dari assets/data/*.js (window.CITAMPI_DATA). Tanpa build step,
   jadi file yang sama bisa dipakai GitHub Pages maupun WebView Android. */
(function () {
  'use strict';

  var D = window.CITAMPI_DATA || {};
  var CHARS = D.chars || [];
  var REC = D.rec || [];
  var FISH = D.fish || [];
  var SHOPS = D.shop || [];
  var INFOS = D.info || [];
  var SRC = D.src || {};
  var META = D.meta || {};

  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  };
  /* Nama bahan di data sumbernya bisa ditulis "Apel ×1" / "X2".
     Normalisasi seperti ini membuat pencarian sumber tidak gagal hanya karena angka jumlah. */
  var baseName = function (n) {
    return String(n == null ? '' : n).replace(/\s*[x×]\s*\d+\s*$/i, '').trim();
  };
  var keyOf = function (n) { return baseName(n).toLowerCase(); };
  var normalize = function (s) {
    return String(s == null ? '' : s).toLowerCase().replace(/[^a-z0-9]+/g, ' ');
  };

  /* Fallback memori bila localStorage diblokir (mis. konteks file:// di WebView Android).
     Pengaturan tetap bekerja selama sesi aplikasi berjalan. */
  var lsMem = {};
  function lsGet(key, fallback) {
    try {
      var v = localStorage.getItem(key);
      if (v != null) return v;
    } catch (e) { /* lanjut ke memori */ }
    return key in lsMem ? lsMem[key] : fallback;
  }
  function lsSet(key, value) {
    lsMem[key] = value;
    try { localStorage.setItem(key, value); } catch (e) { /* sudah disimpan di memori */ }
  }
  function lsJSON(key, fallback) {
    try { var v = JSON.parse(lsGet(key, '')); return v == null ? fallback : v; } catch (e) { return fallback; }
  }

  /* ---------- Indeks resep & pemakaian item ---------- */
  var recipeByProduct = {};   // nama produk (kecil) -> [resep]
  REC.forEach(function (r) {
    var k = keyOf(r.name);
    (recipeByProduct[k] = recipeByProduct[k] || []).push(r);
  });

  var usedIn = {};            // nama item (kecil) -> {recipes:{}, chars:{}}
  function addUsed(itemName, kind, label) {
    var k = keyOf(itemName);
    if (!usedIn[k]) usedIn[k] = { recipes: {}, chars: {} };
    usedIn[k][kind][label] = true;
  }
  REC.forEach(function (r) {
    (r.v || [r.ingredients || []]).forEach(function (variant) {
      variant.forEach(function (ing) { addUsed(ing, 'recipes', r.name); });
    });
  });
  CHARS.forEach(function (c) {
    (c.s || []).concat(c.u && c.u.s || []).forEach(function (x) { addUsed(x, 'chars', c.n); });
    (c.f || []).concat(c.u && c.u.f || []).forEach(function (x) { addUsed(x, 'chars', c.n); });
    (c.lk || []).forEach(function (x) { addUsed(x, 'chars', c.n); });
  });

  /* ---------- Tab & subfilter ---------- */
  var TABS = ['Karakter', 'Toko', 'Crafting', 'Masakan', 'Mancing', 'Info'];
  var infoCats = [];
  INFOS.forEach(function (c) { if (infoCats.indexOf(c.c) < 0) infoCats.push(c.c); });
  var SUBS = {
    Karakter: ['Semua Karakter', 'Love Interest'],
    Crafting: ['Semua', 'Meja Produksi', 'Tungku Pelebur', 'Media Pembenihan'],
    Mancing: ['Semua', 'Pagi', 'Siang', 'Sore', 'Malam', 'Tengah malam'],
    Masakan: [],
    Toko: [],
    Info: ['Semua'].concat(infoCats)
  };

  var state = {
    tab: lsGet('ch_tab', 'Karakter'),
    sub: parseInt(lsGet('ch_sub', '0'), 10) || 0,
    favOnly: false
  };
  if (TABS.indexOf(state.tab) < 0) state.tab = 'Karakter';
  if (state.sub < 0 || state.sub >= (SUBS[state.tab] || []).length) state.sub = 0;

  var favs = {};
  (lsJSON('ch_favs', []) || []).forEach(function (k) { favs[k] = true; });
  function saveFavs() { lsSet('ch_favs', JSON.stringify(Object.keys(favs))); }

  var sheetStack = [];

  /* ---------- Komponen kecil ---------- */
  function chip(name, unverified, extraAttrs) {
    return '<button type="button" class="chip' + (unverified ? ' u' : '') + '" data-item="' +
      esc(baseName(name)) + '"' + (extraAttrs || '') + '>' + esc(name) + (unverified ? ' ?' : '') + '</button>';
  }

  function initials(name) {
    var clean = String(name).replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    var parts = clean.split(' ').filter(Boolean);
    return ((parts[0] || '?').charAt(0) + (parts[1] ? parts[1].charAt(0) : '')).toUpperCase();
  }

  var AVATAR_COLORS = ['#e87524', '#d94f70', '#4a7dd9', '#1f9d8a', '#8b5fd6', '#5ba832', '#c85a12', '#2b7fb8'];
  function avatarColor(name) {
    var h = 0, s = String(name);
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return AVATAR_COLORS[h % AVATAR_COLORS.length];
  }

  function card(title, meta, body, opts) {
    opts = opts || {};
    var head = '';
    if (opts.avatar) {
      var avatarInner = esc(initials(title));
      if (opts.img) {
        avatarInner += '<img class="avatar-img' + (opts.imgPixel ? ' pixel' : '') + '" src="' + esc(opts.img) +
          '" alt="" loading="lazy" onerror="this.remove()">';
      }
      head += '<div class="avatar" style="background:' + avatarColor(title) + '" aria-hidden="true">' +
        avatarInner + '</div>';
    }
    head += '<div class="card-titlewrap"><div class="name">' + esc(title) + '</div>' +
      (meta ? '<div class="meta">' + esc(meta) + '</div>' : '') + '</div>';
    if (opts.favKey) {
      var on = !!favs[opts.favKey];
      head += '<button type="button" class="fav-btn' + (on ? ' on' : '') + '" data-fav="' + esc(opts.favKey) +
        '" aria-pressed="' + on + '" aria-label="Favoritkan ' + esc(title) + '" title="Favorit">' +
        (on ? '★' : '☆') + '</button>';
    }
    return '<article class="card cat-' + esc(opts.cat || '') + '" data-card-name="' + esc(title) + '">' +
      '<div class="card-head">' + head + '</div>' + body + '</article>';
  }

  function variants(r) { return r.v || [r.ingredients || []]; }

  function recipeBody(r) {
    var isOverlay = document.body.classList.contains('overlay-mode');
    return variants(r).map(function (v, i) {
      var chipsHtml = v.map(function (x) { return chip(x); });
      if (isOverlay && chipsHtml.length > 3) {
        var more = chipsHtml.length - 3;
        chipsHtml = chipsHtml.slice(0, 3);
        chipsHtml.push('<span class="chip u" style="cursor:default;pointer-events:none">+' + more + ' bahan</span>');
      }
      return '<div class="label">' + (i ? 'Atau' : 'Bahan') + '</div><div class="chips">' + chipsHtml.join('') + '</div>';
    }).join('');
  }

  var DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  function todayLocation(c) {
    var today = DAY_NAMES[new Date().getDay()];
    var found = null;
    (c.loc || []).forEach(function (line) {
      if (line.indexOf(today + ':') === 0) found = line.slice(today.length + 1).trim();
    });
    return found ? today + ': ' + found : null;
  }

  function detailList(title, items) {
    if (!items || !items.length) return '<p class="empty-note">' + esc(title) + ': belum tercatat.</p>';
    return '<details><summary>' + esc(title) + ' (' + items.length + ')</summary><ul>' +
      items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
  }

  /* ---------- Daftar kartu per tab ---------- */
  function items() {
    var out = [];
    var push = function (searchText, html, favKey) { out.push({ x: searchText, h: html, favKey: favKey || '' }); };

    if (state.tab === 'Karakter') {
      CHARS.filter(function (c) { return state.sub === 0 || c.li; }).forEach(function (c) {
        var u = c.u || { s: [], f: [] };
        var badges = '';
        if (c.new) badges += '<span class="badge baru">✨ Baru v' + esc(c.new) + '</span>';
        if (c.t) badges += '<span class="badge">🎟️ ' + esc(c.t) + '</span>';
        if (c.li) badges += '<span class="badge love">💖 Bisa dinikahi</span>';

        var today = todayLocation(c);
        var body = '';
        if (badges) body += '<div class="badges">' + badges + '</div>';
        if (today) body += '<p class="today-line">📍 ' + esc(today) + '</p>';
        var isOverlay = document.body.classList.contains('overlay-mode');
        var isDetail = document.body.classList.contains('overlay-detail');
        if (isOverlay) {
          var sList = (c.s || []).concat((u && u.s) || []);
          var fList = (c.f || []).concat((u && u.f) || []);
          if (!isDetail) {
            function joinList(arr, max) {
              if (!arr.length) return '<span class="empty-note">—</span>';
              var show = arr.slice(0, max).map(function (x) { return esc(x); }).join(', ');
              if (arr.length > max) show += ' <span class="empty-note">+' + (arr.length - max) + '</span>';
              return show;
            }
            body += '<p class="info-line"><b>🎁</b> ' + joinList(sList, 3) + '</p>';
            body += '<p class="info-line"><b>⭐</b> ' + joinList(fList, 3) + '</p>';
          } else {
            body += '<div class="label">🎁 Special</div><div class="chips">' + (sList.length ? sList.map(function (x) { return chip(x); }).join('') : '<span class="empty-note">belum ada data</span>') + '</div>';
            body += '<div class="label">⭐ Favorit</div><div class="chips">' + (fList.length ? fList.map(function (x) { return chip(x); }).join('') : '<span class="empty-note">belum ada data</span>') + '</div>';
          }
        } else {
          var infoList = c.info || [];
          infoList.forEach(function (line) { body += '<p class="info-line">• ' + esc(line) + '</p>'; });
          body += detailList('🗓️ Lokasi & jadwal', c.loc);
          body += detailList('💬 Event & pacaran', c.ev);
          var special = (c.s || []).map(function (x) { return chip(x); }).join('') +
            (u.s || []).map(function (x) { return chip(x, true); }).join('');
          var favorite = (c.f || []).map(function (x) { return chip(x); }).join('') +
            (u.f || []).map(function (x) { return chip(x, true); }).join('');
          body += '<div class="label">🎁 Special</div><div class="chips">' + (special || '<span class="empty-note">belum ada data</span>') + '</div>';
          body += '<div class="label">⭐ Favorit</div><div class="chips">' + (favorite || '<span class="empty-note">belum ada data</span>') + '</div>';
          if (c.lk && c.lk.length) {
            body += '<div class="label">👍 Disukai (+3)</div><div class="chips">' + c.lk.map(function (x) { return chip(x); }).join('') + '</div>';
          }
        }

        var searchText = [c.n, c.t || '', (c.info || []).join(' '), (c.loc || []).join(' '),
          (c.ev || []).join(' '), (c.s || []).join(' '), (c.f || []).join(' '), (c.lk || []).join(' ')].join(' ');
        push(searchText, card(c.n, '', body, { cat: 'Karakter', avatar: true, img: c.img, imgPixel: c.imgPixel, favKey: 'Karakter:' + c.n }), 'Karakter:' + c.n);
      });
    }

    if (state.tab === 'Crafting' || state.tab === 'Masakan') {
      REC.filter(function (r) {
        return state.tab === 'Masakan'
          ? r.category === 'Masakan'
          : r.category !== 'Masakan' && (state.sub === 0 || r.category === SUBS.Crafting[state.sub]);
      }).forEach(function (r) {
        var meta = (state.tab === 'Masakan' ? '' :
          r.category + (r.lv ? ' · Level ' + r.lv : '') + (r.u ? ' · belum ada di wiki' : '') + (r.tm ? ' · ' + r.tm : ''));
        if (!meta && r.tm) meta = r.tm;
        var searchText = r.name + ' ' + r.category + ' ' +
          variants(r).map(function (v) { return v.join(' '); }).join(' ');
        push(searchText, card(r.name + (r.u ? ' ?' : ''), meta, recipeBody(r),
          { cat: state.tab, favKey: 'Resep:' + r.name }), 'Resep:' + r.name);
      });
    }

    if (state.tab === 'Mancing') {
      var isOverlay = document.body.classList.contains('overlay-mode');
      push('cara mancing pancing jaring spot energi luck tatang soleh',
        card('Cara mancing', '', '<ul class="list-lines">' +
          (isOverlay
            ? '<li>Pancing 2 hati (Pak Tatang), jaring dari Chief Soleh. 1x = 5 energi.</li>'
            : '<li>Pancing dari Pak Tatang di 2 hati, jaring dibeli dari Chief Soleh</li>' +
              '<li>1 kali mancing = 5 energi, ketuk ikon spot di tiap area</li>' +
              '<li>Hasil tergantung luck dan jam; spot: Sungai A1, Selokan A2, Lubang A3, Kolam A4, Danau A6</li>') +
          '</ul>',
          { cat: 'Mancing' }), '');
      var w = SUBS.Mancing[state.sub];
      FISH.forEach(function (a) {
        var rows = a.rows.filter(function (r) { return state.sub === 0 || r[1].indexOf(w) >= 0 || r[1] === 'Kapan saja'; });
        if (isOverlay && rows.length > 4) rows = rows.slice(0, 4);
        var body = rows.map(function (r) {
          return '<div class="fr">' + chip(r[0]) + '<span>' + esc(r[1]) + ' · ' + esc(r[2]) + '</span></div>';
        }).join('');
        var total = a.rows.filter(function (r) { return state.sub === 0 || r[1].indexOf(w) >= 0 || r[1] === 'Kapan saja'; }).length;
        if (isOverlay && total > 4) body += '<p class="empty-note">+' + (total - 4) + ' lagi</p>';
        push(a.a + ' ' + a.tr + ' ' + a.rows.map(function (r) { return r[0]; }).join(' '),
          card(a.a, '🎣 ' + a.tr, body || '<p class="empty-note">Tidak ada ikan untuk waktu ini.</p>',
            { cat: 'Mancing', favKey: 'Mancing:' + a.a }), 'Mancing:' + a.a);
      });
    }

    if (state.tab === 'Toko') {
      SHOPS.forEach(function (c) {
        var isOverlay = document.body.classList.contains('overlay-mode');
        var body = '<div class="badges"><span class="badge">' + esc(c.tag) + '</span></div>';
        body += c.rows.map(function (r) {
          var items = r[1];
          if (isOverlay && items.length > 4) items = items.slice(0, 4);
          var chips = items.map(function (x) {
            var label = x.n + (x.p != null && x.p !== '' ? ' · ' + x.p : '') + (x.u ? ' ?' : '');
            return chip(label.replace(/ · [^·]+$/, ''), x.u).replace('>' + esc(label.replace(/ · [^·]+$/, '')),
              '>' + esc(label));
          }).join('');
          if (isOverlay && r[1].length > 4) chips += '<span class="chip u" style="cursor:default;pointer-events:none">+' + (r[1].length - 4) + '</span>';
          return '<div class="label">' + esc(r[0]) + '</div><div class="chips">' + chips + '</div>';
        }).join('');
        if (!isOverlay) body += (c.notes || []).map(function (n) { return '<p class="info-line">• ' + esc(n) + '</p>'; }).join('');
        push(c.name + ' ' + c.where + ' ' + c.tag + ' ' +
            c.rows.map(function (r) { return r[0] + ' ' + r[1].map(function (y) { return y.n; }).join(' '); }).join(' ') + ' ' +
            (c.notes || []).join(' '),
          card(c.name, '📍 ' + c.where, body, { cat: 'Toko', favKey: 'Toko:' + c.name }), 'Toko:' + c.name);
      });
    }

    if (state.tab === 'Info') {
      INFOS.filter(function (c) { return state.sub === 0 || c.c === SUBS.Info[state.sub]; }).forEach(function (c) {
        var isOverlay = document.body.classList.contains('overlay-mode');
        var lines = c.l || [];
        if (isOverlay && lines.length > 4) lines = lines.slice(0, 4);
        var listHtml = '<ul class="list-lines">' + lines.map(function (i) { return '<li>' + esc(i) + '</li>'; }).join('') + '</ul>';
        if (isOverlay && (c.l || []).length > 4) listHtml += '<p class="empty-note">+' + ((c.l || []).length - 4) + ' poin lagi</p>';
        push(c.t + ' ' + c.c + ' ' + (c.l || []).join(' '),
          card(c.t, c.c, listHtml, { cat: 'Info', favKey: 'Info:' + c.t }), 'Info:' + c.t);
      });
    }

    return out;
  }

  /* ---------- Pencarian terbaru ---------- */
  var RECENT_KEY = 'ch_recent';
  var POPULAR = ['Nayra', 'Salad Buah', 'Sate', 'Ikan Pelangi', 'Parcel Hadiah'];
  function getRecents() {
    var v = lsJSON(RECENT_KEY, []);
    return Array.isArray(v) ? v.filter(function (x) { return typeof x === 'string' && x; }) : [];
  }
  function saveRecent(q) {
    q = String(q || '').trim();
    if (!q) return;
    var list = getRecents().filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); });
    list.unshift(q);
    lsSet(RECENT_KEY, JSON.stringify(list.slice(0, 6)));
  }
  function renderRecents() {
    var row = $('recentRow');
    if (document.body.classList.contains('overlay-mode')) { row.hidden = true; row.innerHTML = ''; return; }
    var query = $('q').value.trim();
    if (query) { row.hidden = true; row.innerHTML = ''; return; }
    var recents = getRecents();
    var list = recents.length ? recents : POPULAR;
    var label = recents.length ? 'Terakhir dicari:' : 'Populer:';
    row.innerHTML = '<span class="recent-label">' + label + '</span>' +
      list.map(function (x) {
        return '<button type="button" class="recent-chip" data-recent="' + esc(x) + '">' + esc(x) + '</button>';
      }).join('');
    row.hidden = false;
  }

  /* ---------- Render utama ---------- */
  function renderFavsOverlay(out) {
    if (!out.length) {
      $('list').innerHTML = '<div class="empty"><span class="empty-title">⭐</span>Belum ada favorit.<br>Ketuk ☆ di kartu untuk menyimpan.</div>';
      return;
    }
    var html = out.map(function (o) {
      var label = o.favKey || '';
      var type = '';
      if (label.indexOf('Karakter:') === 0) type = 'Karakter';
      else if (label.indexOf('Resep:') === 0) type = 'Resep';
      else if (label.indexOf('Mancing:') === 0) type = 'Mancing';
      else if (label.indexOf('Toko:') === 0) type = 'Toko';
      else if (label.indexOf('Info:') === 0) type = 'Info';
      var name = label.replace(/^[^:]+:/, '') || label;
      return '<div class="fav-mini"><div class="fav-mini-main"><div class="fav-mini-type">' + esc(type || 'Item') + '</div><div>' + esc(name) + '</div></div><button type="button" class="fav-mini-remove" data-fav="' + esc(label) + '" aria-label="Hapus favorit">×</button></div>';
    }).join('');
    $('list').innerHTML = '<div class="card" style="padding:.4rem .6rem">' + html + '</div>';
  }

  function render() {
    var q = $('q').value;
    $('x').style.display = q ? 'block' : 'none';
    var tokens = normalize(q).split(/\s+/).filter(Boolean);

    var out = items().filter(function (o) {
      if (state.favOnly && !favs[o.favKey]) return false;
      if (!tokens.length) return true;
      var hay = ' ' + normalize(o.x) + ' ';
      return tokens.every(function (t) { return hay.indexOf(t) >= 0; });
    });

    $('count').textContent = out.length + ' hasil' +
      (state.favOnly ? ' · ★ favorit saja' : '') +
      (tokens.length ? ' untuk "' + q.trim() + '"' : '');
    $('leg').textContent = state.tab === 'Karakter' ? (META.legend || '') : '';
    if (state.favOnly && document.body.classList.contains('overlay-mode')) {
      renderFavsOverlay(out);
    } else {
      $('list').innerHTML = out.length ? out.map(function (o) { return o.h; }).join('') :
        '<div class="empty"><span class="empty-title">🍊</span>Tidak ketemu.<br>Coba kata lain, perbesar pencarian, atau pindah tab.</div>';
    }
    renderRecents();
  }

  function bar() {
    $('tabs').innerHTML = TABS.map(function (t) {
      var on = t === state.tab;
      return '<button type="button" role="tab" aria-selected="' + on + '" data-t="' + esc(t) +
        '" class="' + (on ? 'on' : '') + '">' + esc(t) + '</button>';
    }).join('');
    $('subs').innerHTML = (SUBS[state.tab] || []).map(function (s, i) {
      var on = i === state.sub;
      return '<button type="button" data-s="' + i + '" aria-pressed="' + on + '" class="' +
        (on ? 'on' : '') + '">' + esc(s) + '</button>';
    }).join('');
  }

  function setTab(tab, sub) {
    state.tab = tab;
    state.sub = sub || 0;
    lsSet('ch_tab', state.tab);
    lsSet('ch_sub', String(state.sub));
    bar();
    render();
  }

  /* ---------- Sheet detail item ---------- */
  function closeSheet() {
    sheetStack = [];
    $('m').classList.remove('show');
  }

  function sheetHtml(name) {
    var clean = baseName(name);
    var key = keyOf(clean);
    var h = '';

    var sources = SRC[key];
    if (sources && sources.length) {
      h += '<div class="label">📍 Cara mendapatkan</div>' +
        sources.map(function (s) { return '<p class="src-line">• ' + esc(s) + '</p>'; }).join('');
    } else {
      h += '<p class="warn-line">Sumber item ini belum tercatat di data helper. Coba cek mulung, toko, hewan peliharaan, atau tanya di grup — dan kabari kami kalau sudah ketemu.</p>';
    }

    var made = recipeByProduct[key] || [];
    if (made.length) {
      made.forEach(function (r) {
        h += '<div class="label">' + (r.category === 'Masakan' ? '🍳 Dibuat dengan masak' : '🔨 Crafting di ' + esc(r.category)) + '</div>' +
          variants(r).map(function (v, i) {
            return (i ? '<p>atau</p>' : '') +
              '<div class="chips">' + v.map(function (x) { return chip(x); }).join('') + '</div>';
          }).join('');
      });
    }

    var used = usedIn[key];
    if (used) {
      var recipeNames = Object.keys(used.recipes).sort();
      if (recipeNames.length) {
        h += '<div class="label">🧩 Dipakai untuk resep</div><div class="chips">' +
          recipeNames.map(function (rn) {
            return '<button type="button" class="used-chip" data-item="' + esc(rn) + '">' + esc(rn) + '</button>';
          }).join('') + '</div>';
      }
      var charNames = Object.keys(used.chars).sort();
      if (charNames.length) {
        h += '<div class="label">🎁 Hadiah untuk karakter</div><div class="chips">' +
          charNames.map(function (cn) {
            return '<button type="button" class="used-chip char" data-goto-char="' + esc(cn) + '">' + esc(cn) + '</button>';
          }).join('') + '</div>';
      }
    }

    if (!sources && !made.length && !used) {
      h += '<p>Item ini belum terhubung ke resep, sumber, atau daftar hadiah mana pun di data saat ini.</p>';
    }

    var head = '<div class="sheet-head">' +
      (sheetStack.length > 1 ? '<button type="button" class="sheet-btn" id="sheetBack">← Kembali</button>' : '') +
      '<h2>' + esc(clean) + '</h2>' +
      '<button type="button" class="sheet-btn primary" id="sheetClose">Tutup</button></div>';
    return head + h;
  }

  function openItem(name) {
    sheetStack.push(baseName(name));
    $('sheet').innerHTML = sheetHtml(name);
    $('sheet').scrollTop = 0;
    $('m').classList.add('show');
  }

  function gotoChar(name) {
    closeSheet();
    state.tab = 'Karakter';
    state.sub = 0;
    lsSet('ch_tab', state.tab);
    lsSet('ch_sub', '0');
    $('q').value = name;
    bar();
    render();
    var cards = document.querySelectorAll('#list .card');
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getAttribute('data-card-name') === name) {
        cards[i].scrollIntoView({ block: 'center' });
        cards[i].classList.add('flash');
        (function (el) { setTimeout(function () { el.classList.remove('flash'); }, 1800); })(cards[i]);
        break;
      }
    }
  }

  /* ---------- Event global ---------- */
  document.addEventListener('click', function (ev) {
    var target = ev.target;

    var favBtn = target.closest ? target.closest('[data-fav]') : null;
    if (favBtn) {
      var k = favBtn.getAttribute('data-fav');
      if (favs[k]) delete favs[k]; else favs[k] = true;
      saveFavs();
      render();
      return;
    }

    if (target.id === 'sheetClose') { closeSheet(); return; }
    if (target.id === 'sheetBack') {
      sheetStack.pop();
      var top = sheetStack[sheetStack.length - 1];
      if (top) { $('sheet').innerHTML = sheetHtml(top); $('sheet').scrollTop = 0; }
      else closeSheet();
      return;
    }

    var gotoBtn = target.closest ? target.closest('[data-goto-char]') : null;
    if (gotoBtn) { gotoChar(gotoBtn.getAttribute('data-goto-char')); return; }

    var itemBtn = target.closest ? target.closest('[data-item]') : null;
    if (itemBtn) { openItem(itemBtn.getAttribute('data-item')); return; }

    var recentBtn = target.closest ? target.closest('[data-recent]') : null;
    if (recentBtn) {
      $('q').value = recentBtn.getAttribute('data-recent');
      saveRecent($('q').value);
      render();
      $('q').focus();
      return;
    }
  });

  document.addEventListener('pointerdown', function (ev) {
    if (!$('m').classList.contains('show')) return;
    var t = ev.target;
    var inSheet = t.closest && t.closest('.sheet');
    var inChip = t.closest && t.closest('[data-item]');
    if (!inSheet && !inChip) closeSheet();
  });

  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    if ($('m').classList.contains('show')) closeSheet();
    if ($('flyModal').classList.contains('show')) $('flyModal').classList.remove('show');
  });

  $('tabs').addEventListener('click', function (ev) {
    var t = ev.target.getAttribute && ev.target.getAttribute('data-t');
    if (t) setTab(t, 0);
  });
  $('subs').addEventListener('click', function (ev) {
    var s = ev.target.getAttribute && ev.target.getAttribute('data-s');
    if (s !== undefined && s !== null) setTab(state.tab, parseInt(s, 10) || 0);
  });

  var searchTimer = null;
  $('q').addEventListener('input', function () {
    $('x').style.display = this.value ? 'block' : 'none';
    clearTimeout(searchTimer);
    var self = this;
    searchTimer = setTimeout(function () { render(); }, 120);
  });
  $('q').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      saveRecent(this.value);
      render();
      this.blur();
    }
  });
  $('x').addEventListener('click', function () {
    $('q').value = '';
    render();
    $('q').focus();
  });

  $('favToggle').addEventListener('click', function () {
    state.favOnly = !state.favOnly;
    this.setAttribute('aria-pressed', String(state.favOnly));
    this.textContent = state.favOnly ? '★ Favorit' : '☆ Favorit';
    render();
  });

  /* ---------- Pengaturan tampilan ---------- */
  var THEMES = ['terang', 'malam', 'sakura', 'samudra', 'hutan', 'larut'];
  function syncThemeSelect() {
    var cur = document.documentElement.dataset.theme || 'terang';
    if (THEMES.indexOf(cur) < 0) cur = 'terang';
    $('themeSelect').value = cur;
  }
  $('themeSelect').addEventListener('change', function () {
    document.documentElement.dataset.theme = this.value;
    lsSet('ch_theme', this.value);
  });

  var FONT_CYCLE = ['', 'kecil', 'besar'];
  $('fontBtn').addEventListener('click', function () {
    var cur = document.documentElement.dataset.font || '';
    var idx = FONT_CYCLE.indexOf(cur);
    var next = FONT_CYCLE[(idx + 1) % FONT_CYCLE.length];
    if (next) document.documentElement.dataset.font = next;
    else delete document.documentElement.dataset.font;
    lsSet('ch_font', next);
    this.title = 'Ukuran huruf: ' + (next || 'normal');
  });

  function syncOverlayDetailBtn() {
    var btn = $('overlayDetailBtn');
    if (!btn) return;
    var on = document.body.classList.contains('overlay-detail');
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? '▦' : '▤';
    btn.title = on ? 'Tampilan: Lengkap (ketuk untuk Rapih)' : 'Tampilan: Rapih (ketuk untuk Lengkap)';
  }
  $('overlayDetailBtn').addEventListener('click', function () {
    var on = document.body.classList.toggle('overlay-detail');
    lsSet('ch_overlay_detail', on ? '1' : '0');
    syncOverlayDetailBtn();
    render();
  });
  $('compactBtn').addEventListener('click', function () {
    var on = document.body.classList.toggle('compact');
    this.setAttribute('aria-pressed', String(on));
    lsSet('ch_compact', on ? '1' : '0');
  });

  /* ---------- Mode Terbang ----------
     Di browser: halaman web tidak boleh melayang di atas aplikasi lain,
     jadi kami aktifkan mode ringkas + kunci layar menyala dan pandu pengguna
     memakai jendela mengambang bawaan Android.
     Di dalam APK (WebView): window.CitampiNative.showOverlay() menampilkan
     bubble/panel mengambang asli lewat izin SYSTEM_ALERT_WINDOW. */
  var wakeLockSentinel = null;
  function nativeFlyBridge() {
    try {
      return (window.CitampiNative && typeof window.CitampiNative.showOverlay === 'function')
        ? window.CitampiNative : null;
    } catch (e) { return null; }
  }
  function setFlyStatus(t) { $('flyStatus').textContent = t || ''; }
  function syncFlyBrowserBtn() {
    var on = document.body.classList.contains('flying-browser');
    $('flyBrowserBtn').textContent = on ? '⏹ Matikan mode browser' : '📱 Aktifkan di browser ini';
  }
  $('flyBtn').addEventListener('click', function () {
    var bridge = nativeFlyBridge();
    if (bridge) {
      try { bridge.showOverlay(); } catch (e) { /* bridge gagal: tetap di halaman */ }
      return;
    }
    syncFlyBrowserBtn();
    $('flyModal').classList.add('show');
  });
  function closeFlyModal() { $('flyModal').classList.remove('show'); }
  $('flyClose').addEventListener('click', closeFlyModal);
  $('flyModal').addEventListener('click', function (ev) { if (ev.target === this) closeFlyModal(); });

  async function copyFlyLink() {
    var url = window.location.href.split('?')[0].split('#')[0] + '?overlay=1';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setFlyStatus('🔗 Link mode ringkas tersalin. Buka link itu di Chrome HP, lalu aktifkan mode terbangnya.');
    } catch (e) {
      setFlyStatus('Salin manual link ini: ' + url);
    }
  }
  $('flyCopyBtn').addEventListener('click', copyFlyLink);

  async function toggleFlyingBrowser() {
    if (document.body.classList.contains('flying-browser')) {
      document.body.classList.remove('flying-browser');
      try { if (wakeLockSentinel) await wakeLockSentinel.release(); } catch (e) { /* sudah lepas */ }
      wakeLockSentinel = null;
      try { if (document.fullscreenElement) await document.exitFullscreen(); } catch (e) { /* abaikan */ }
      syncFlyBrowserBtn();
      setFlyStatus('Mode terbang browser dimatikan.');
      return;
    }
    document.body.classList.add('flying-browser');
    try {
      var rootEl = document.documentElement;
      if (rootEl.requestFullscreen) {
        var p = rootEl.requestFullscreen();
        if (p && p.catch) p.catch(function () { /* fullscreen ditolak: mode tetap jalan */ });
      }
    } catch (e) { /* abaikan */ }
    var woke = false;
    try {
      if (navigator.wakeLock) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        woke = true;
        if (wakeLockSentinel.addEventListener) {
          wakeLockSentinel.addEventListener('release', function () {
            if (document.body.classList.contains('flying-browser')) {
              setFlyStatus('Layar tidak lagi ditahan menyala secara otomatis (mode tetap aktif).');
            }
          });
        }
      }
    } catch (e) { /* wake lock tidak tersedia */ }
    syncFlyBrowserBtn();
    setFlyStatus(woke
      ? '🛸 Mode terbang browser aktif: layar tetap menyala & tampilan ringkas. Sekarang buka Citampi, lalu tampilkan Helper sebagai jendela mengambang dari Recent Apps.'
      : '🛸 Mode terbang browser aktif: tampilan ringkas. Browser ini tidak mendukung kunci “layar tetap menyala”, tapi jendela mengambang dari Recent Apps tetap bisa dipakai.');
  }
  $('flyBrowserBtn').addEventListener('click', toggleFlyingBrowser);

  /* ---------- Mode overlay (dari Android / split-screen) ---------- */
  try {
    var params = new URLSearchParams(window.location.search);
    if (params.get('overlay') === '1') document.body.classList.add('overlay-mode', 'compact');
  } catch (e) { /* abaikan */ }
  if (lsGet('ch_compact', '0') === '1') {
    document.body.classList.add('compact');
    $('compactBtn').setAttribute('aria-pressed', 'true');
  }
  if (document.body.classList.contains('overlay-mode') && lsGet('ch_overlay_detail', '0') === '1') {
    document.body.classList.add('overlay-detail');
  }
  syncOverlayDetailBtn();

  /* ---------- Versi & footer ---------- */
  var versionLine = 'Data game v' + (META.gameVersion || '?') + ' · Helper v' + (META.helperVersion || '?');
  $('dataVersion').textContent = versionLine;
  $('appFoot').innerHTML = esc(versionLine) +
    '<br>Panduan tidak resmi oleh penggemar. Item dengan tanda ? belum terkonfirmasi — cek langsung di game ya.' +
    '<br>Foto karakter © Ikan Asin Production (aset resmi untuk penggemar).';

  syncThemeSelect();
  bar();
  render();
})();
