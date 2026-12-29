// SoundBoost extras: All Songs list, Save offline, profile links, owner Manage button.
// Loaded after script.js, so it can use the same songs and functions.
(function () {
  if (window.__sbExtras) return;
  window.__sbExtras = true;
  var $id = function (id) { return document.getElementById(id); };

  // ===== Footer links =====
  var foot = document.querySelector('.site-foot');
  if (foot) {
    var links = document.createElement('div');
    links.style.marginBottom = '8px';
    links.innerHTML = '<a href="library.html">Library</a> &middot; <a href="downloads.html">My Downloads</a> &middot; <a href="profile-edit.html">My Profile</a>';
    foot.insertBefore(links, foot.firstChild);
  }

  // ===== Offline banner =====
  function offlineBanner() {
    if ($id('offBanner')) return;
    var b = document.createElement('div');
    b.id = 'offBanner';
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:120;background:#eab308;color:#000;font-weight:700;font-size:0.85rem;text-align:center;padding:10px 12px;';
    b.innerHTML = 'You are offline. <a href="downloads.html" style="color:#000;text-decoration:underline">Open My Downloads</a> to play your saved songs.';
    document.body.appendChild(b);
  }
  window.addEventListener('offline', offlineBanner);
  window.addEventListener('online', function () { var b = $id('offBanner'); if (b) b.remove(); });
  if (!navigator.onLine) offlineBanner();

  // ===== All Songs section (every song, with Show more) =====
  var allShown = 20;
  function ensureAllSection() {
    var sec = $id('allSongsSection');
    if (sec) return sec;
    sec = document.createElement('section');
    sec.className = 'section';
    sec.id = 'allSongsSection';
    sec.innerHTML =
      '<h2>All Songs <span id="allCount" style="color:#a0a0a0;font-size:0.85rem;font-weight:600"></span></h2>' +
      '<div class="release-list" id="allList"></div>' +
      '<div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap">' +
      '<button class="btn btn-ghost" id="allMore">Show more</button>' +
      '<a class="btn btn-green" href="library.html" style="text-decoration:none">Open full library</a></div>';
    var rel = $id('releaseList').closest('section');
    rel.parentNode.insertBefore(sec, rel.nextSibling);
    $id('allMore').addEventListener('click', function () { allShown += 20; renderAllSongs(); });
    return sec;
  }

  function renderAllSongs() {
    ensureAllSection();
    var list = $id('allList');
    list.innerHTML = '';
    var all = songs.filter(matches);
    $id('allCount').textContent = '(' + all.length + ')';
    if (!all.length) {
      list.innerHTML = '<div class="empty">' + (songs.length ? 'No songs match your search.' : 'No songs yet. Upload the first one!') + '</div>';
      $id('allMore').style.display = 'none';
      return;
    }
    all.slice(0, allShown).forEach(function (s, i) {
      var item = document.createElement('div');
      item.className = 'release';
      item.style.animationDelay = Math.min(i, 10) * 0.04 + 's';
      item.innerHTML =
        '<div class="cover" style="background:' + coverBg(s) + '">' + coverIcon(s) + '</div>' +
        '<div class="release-info"><div class="song-title">' + esc(s.title) + '</div>' +
        '<div class="song-artist">' + esc(s.artist) + (s.genre ? ' - ' + esc(s.genre) : '') + '</div></div>';
      item.addEventListener('click', function () { playSong(songs.indexOf(s)); });
      list.appendChild(item);
    });
    $id('allMore').style.display = all.length > allShown ? '' : 'none';
  }

  var _renderReleases = renderReleases;
  renderReleases = function () { _renderReleases(); renderAllSongs(); };

  // ===== Top Artists: link to profiles =====
  renderArtists = async function () {
    var row = $id('artistRow');
    row.innerHTML = '';
    var names = [];
    songs.forEach(function (s) { if (names.indexOf(s.artist) === -1) names.push(s.artist); });
    var photos = {};
    var profs = {};
    if (typeof db !== 'undefined' && db) {
      try {
        var r1 = await db.from('artist_photos').select('artist_key, photo_url');
        if (!r1.error) r1.data.forEach(function (r) { photos[r.artist_key] = r.photo_url; });
      } catch (e) {}
      try {
        var r2 = await db.from('profiles').select('user_id, display_name, photo_url');
        if (!r2.error) r2.data.forEach(function (p) { profs[String(p.display_name).trim().toLowerCase()] = p; });
      } catch (e) {}
    }
    names.slice(0, 10).forEach(function (name, i) {
      var key = name.trim().toLowerCase();
      var prof = profs[key];
      var photo = (prof && prof.photo_url) || photos[key];
      var bg = photo ? "url('" + esc(photo) + "') center/cover" : artistColors[i % artistColors.length];
      var el = document.createElement('div');
      el.className = 'artist';
      el.style.animationDelay = (i * 0.1) + 's';
      el.innerHTML =
        '<div class="artist-pic" style="background:' + bg + '">' +
        (photo ? '' : esc(name.charAt(0).toUpperCase())) + '</div><span>' + esc(name) + '</span>';
      el.addEventListener('click', function () {
        location.href = prof ? 'profile.html?u=' + prof.user_id : 'profile.html?name=' + encodeURIComponent(name);
      });
      row.appendChild(el);
    });
  };

  // ===== Save offline (kept inside SoundBoost, not in the gallery) =====
  var offBtn = document.createElement('button');
  offBtn.className = 'act';
  offBtn.style.display = 'none';
  $id('shareBtn').parentNode.appendChild(offBtn);
  var busy = false;

  function currentSong() { return songs[currentIndex]; }

  async function refreshOffBtn() {
    var s = currentSong();
    if (!s || !s.url || !s.allowDownload || typeof SBOffline === 'undefined') { offBtn.style.display = 'none'; return; }
    offBtn.style.display = '';
    if (busy) return;
    var rec = null;
    try { rec = await SBOffline.get(s.id); } catch (e) {}
    offBtn.textContent = rec ? 'Saved \u2713' : 'Save offline';
    offBtn.dataset.saved = rec ? '1' : '';
  }

  offBtn.addEventListener('click', async function () {
    var s = currentSong();
    if (!s || busy) return;
    if (offBtn.dataset.saved === '1') {
      if (confirm('Remove "' + s.title + '" from your downloads?')) {
        try { await SBOffline.remove(s.id); toast('Removed'); } catch (e) { toast('Could not remove'); }
        refreshOffBtn();
      } else {
        toast('Saved in SoundBoost. Open My Downloads to play it offline.');
      }
      return;
    }
    busy = true;
    offBtn.textContent = 'Saving 0%';
    try {
      await SBOffline.saveSong(s, function (p) { offBtn.textContent = 'Saving ' + p + '%'; });
      toast('Saved. Play it offline in My Downloads');
    } catch (e) {
      toast('Could not save: ' + (e.message || 'try again'));
    }
    busy = false;
    refreshOffBtn();
  });

  // ===== Owner: Manage button in the player =====
  var manageBtn = document.createElement('button');
  manageBtn.className = 'act';
  manageBtn.textContent = 'Manage';
  manageBtn.style.cssText = 'display:none;color:#1ed760';
  $id('shareBtn').parentNode.appendChild(manageBtn);
  var isOwner = false;
  function refreshManageBtn() {
    var s = currentSong();
    manageBtn.style.display = (isOwner && s && s.fromDb) ? '' : 'none';
  }
  manageBtn.addEventListener('click', function () {
    var s = currentSong();
    if (s) location.href = 'manage.html?song=' + s.id;
  });
  if (typeof db !== 'undefined' && db) {
    db.rpc('is_admin').then(function (r) { isOwner = r.data === true; refreshManageBtn(); }, function () {});
  }

  // ===== Menu: one place for everything (the three dots at the top right) =====
  var menuCss = document.createElement('style');
  menuCss.textContent =
    '#loginBtn,#mySongsBtn,#promoteBtn,#uploadBtn{display:none !important}' +
    '.top-actions{width:auto !important;margin-left:auto !important;flex:0 0 auto !important}' +
    '.sbm-btn{width:46px;height:46px;border-radius:50%;border:1px solid #3a3a3a;background:transparent;color:#fff;font-size:1.6rem;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:border-color .3s,transform .25s}' +
    '.sbm-btn:hover{border-color:#1ed760}.sbm-btn:active{transform:scale(.92)}' +
    '.sbm-overlay{position:fixed;inset:0;z-index:170;background:rgba(0,0,0,.65);opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s}' +
    '.sbm-overlay.open{opacity:1;visibility:visible}' +
    '.sbm-panel{position:fixed;top:0;right:0;bottom:0;z-index:180;width:min(86vw,340px);background:#121212;border-left:1px solid #262626;display:flex;flex-direction:column;transform:translateX(100%);transition:transform .45s cubic-bezier(.22,1,.36,1);padding-top:env(safe-area-inset-top)}' +
    '.sbm-panel.open{transform:none}' +
    '.sbm-head{display:flex;align-items:center;gap:12px;padding:18px 16px 14px;border-bottom:1px solid #222}' +
    '.sbm-av{width:48px;height:48px;border-radius:50%;background:#1ed760;color:#000;font-weight:800;font-size:1.3rem;display:flex;align-items:center;justify-content:center;flex-shrink:0}' +
    '.sbm-who{flex:1;min-width:0}.sbm-who b{display:block;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.sbm-who small{display:block;color:#a0a0a0;font-size:.75rem;margin-top:2px}' +
    '.sbm-x{width:38px;height:38px;border-radius:50%;border:none;background:rgba(255,255,255,.08);color:#fff;cursor:pointer;font-size:.95rem}' +
    '.sbm-body{flex:1;overflow-y:auto;padding:6px 10px calc(24px + env(safe-area-inset-bottom))}' +
    '.sbm-sec{color:#7a7a7a;font-size:.7rem;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;padding:16px 8px 6px}' +
    '.sbm-item{display:flex;align-items:center;gap:14px;width:100%;border:none;background:transparent;color:#fff;font-size:.95rem;font-weight:600;padding:13px 8px;border-radius:12px;cursor:pointer;text-align:left;transition:background .25s}' +
    '.sbm-item:hover,.sbm-item:active{background:rgba(255,255,255,.07)}' +
    '.sbm-ic{width:30px;text-align:center;font-size:1.2rem;flex-shrink:0}' +
    '.sbm-item.green{color:#1ed760}.sbm-item.red{color:#ff5a6e}' +
    '.sbm-login{width:100%;margin:12px 0 4px}';
  document.head.appendChild(menuCss);

  var menuBtn = document.createElement('button');
  menuBtn.className = 'sbm-btn';
  menuBtn.setAttribute('aria-label', 'Open menu');
  menuBtn.innerHTML = '&#8942;';
  $id('uploadBtn').parentNode.appendChild(menuBtn);

  var overlay = document.createElement('div');
  overlay.className = 'sbm-overlay';
  var panel = document.createElement('aside');
  panel.className = 'sbm-panel';
  panel.innerHTML =
    '<div class="sbm-head"><div class="sbm-av" id="sbmAv">&#128100;</div>' +
    '<div class="sbm-who"><b id="sbmName">Welcome to SoundBoost</b><small id="sbmSub">You are not logged in</small></div>' +
    '<button class="sbm-x" id="sbmX" aria-label="Close menu">&#10005;</button></div>' +
    '<div class="sbm-body" id="sbmBody"></div>';
  document.body.appendChild(overlay);
  document.body.appendChild(panel);

  function mSection(title) {
    var d = document.createElement('div');
    d.className = 'sbm-sec';
    d.textContent = title;
    return d;
  }
  function mRow(icon, label, fn, cls) {
    var b = document.createElement('button');
    b.className = 'sbm-item' + (cls ? ' ' + cls : '');
    b.innerHTML = '<span class="sbm-ic">' + icon + '</span><span>' + label + '</span>';
    b.addEventListener('click', function () { closeMenu(); fn(); });
    return b;
  }
  function go(href) { return function () { location.href = href; }; }
  function clickBtn(id) { return function () { var b = $id(id); if (b) b.click(); }; }

  function installApp() {
    var ua = navigator.userAgent || '';
    var isIOS = /iPad|iPhone|iPod/.test(ua);
    var standalone = window.navigator.standalone === true ||
      (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (standalone) { toast('SoundBoost is already installed'); return; }
    if (typeof installBtn !== 'undefined' && installBtn && installBtn.style.display !== 'none') { installBtn.click(); return; }
    if (isIOS) { alert('Tap the Share button in Safari, then tap Add to Home Screen.'); return; }
    alert('Open your browser menu and tap Install app, or Add to Home screen.');
  }

  function buildMenu() {
    var body = $id('sbmBody');
    body.innerHTML = '';
    var logged = (typeof loggedIn !== 'undefined' && loggedIn);

    if (!logged) {
      var lb = document.createElement('button');
      lb.className = 'btn btn-green btn-big sbm-login';
      lb.textContent = 'Login or sign up';
      lb.addEventListener('click', function () { closeMenu(); clickBtn('loginBtn')(); });
      body.appendChild(lb);
    }

    body.appendChild(mSection('My account'));
    body.appendChild(mRow('&#128100;', 'My Profile', go('profile-edit.html')));
    body.appendChild(mRow('&#127925;', 'My Songs', clickBtn('mySongsBtn')));
    body.appendChild(mRow('&#11014;&#65039;', 'Upload a song', clickBtn('uploadBtn')));
    body.appendChild(mRow('&#128226;', 'Promote my song', clickBtn('promoteBtn'), 'green'));

    body.appendChild(mSection('Listen'));
    body.appendChild(mRow('&#127911;', 'Library', go('library.html')));
    body.appendChild(mRow('&#128229;', 'My Downloads', go('downloads.html')));
    body.appendChild(mRow('&#128176;', 'Packages and prices', go('packages.html')));

    if (isOwner) {
      body.appendChild(mSection('Owner'));
      body.appendChild(mRow('&#128202;', 'Owner dashboard', go('admin.html'), 'green'));
      body.appendChild(mRow('&#128221;', 'Orders', go('orders.html')));
      body.appendChild(mRow('&#128737;&#65039;', 'Moderation', go('moderation.html')));
    }

    body.appendChild(mSection('Settings and help'));
    body.appendChild(mRow('&#128241;', 'Install SoundBoost app', installApp));
    body.appendChild(mRow('&#9993;&#65039;', 'Contact us', go('legal.html#contact')));
    body.appendChild(mRow('&#128196;', 'Terms of use', go('legal.html#terms')));
    body.appendChild(mRow('&#128274;', 'Privacy policy', go('legal.html#privacy')));

    if (logged) {
      body.appendChild(mSection('Account'));
      body.appendChild(mRow('&#128682;', 'Log out', clickBtn('loginBtn'), 'red'));
    }
  }

  function fillHeader() {
    var av = $id('sbmAv'), nm = $id('sbmName'), sb = $id('sbmSub');
    av.textContent = '\uD83D\uDC64';
    nm.textContent = 'Welcome to SoundBoost';
    sb.textContent = 'Log in to upload and promote your songs';
    if (typeof db === 'undefined' || !db) return;
    db.auth.getSession().then(function (r) {
      var s = r.data && r.data.session;
      if (s && s.user && s.user.email) {
        av.textContent = s.user.email.charAt(0).toUpperCase();
        nm.textContent = s.user.email;
        sb.textContent = isOwner ? 'Owner account' : 'Logged in';
      }
    }, function () {});
  }

  function openMenu() {
    buildMenu();
    fillHeader();
    overlay.classList.add('open');
    panel.classList.add('open');
    document.body.classList.add('noscroll');
  }
  function closeMenu() {
    overlay.classList.remove('open');
    panel.classList.remove('open');
    document.body.classList.remove('noscroll');
  }
  menuBtn.addEventListener('click', openMenu);
  overlay.addEventListener('click', closeMenu);
  $id('sbmX').addEventListener('click', closeMenu);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  // ===== Keep the buttons in step with the chosen song =====
  var _select = selectSong;
  selectSong = function (index) {
    _select(index);
    dlBtn.style.display = 'none';   // the old "download to phone" button stays hidden
    refreshOffBtn();
    refreshManageBtn();
  };

  // If this file loaded after the songs were already drawn, draw them again
  if (typeof songs !== 'undefined' && songs.length) {
    renderReleases();
    renderArtists();
    refreshLikes();
  }
})();
