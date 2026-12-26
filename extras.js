// SoundBoost extras: All Songs list, Save offline, profile links, owner Manage button.
// Loaded after script.js, so it can use the same songs and functions.
(function () {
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

  // ===== Keep the buttons in step with the chosen song =====
  var _select = selectSong;
  selectSong = function (index) {
    _select(index);
    dlBtn.style.display = 'none';   // the old "download to phone" button stays hidden
    refreshOffBtn();
    refreshManageBtn();
  };
})();
