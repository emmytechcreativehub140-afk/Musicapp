(function () {
  var $ = function (id) { return document.getElementById(id); };
  var items = [];
  var idx = -1;
  var currentUrl = null;
  var coverUrls = [];

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function mb(n) { return (n / 1048576).toFixed(1) + ' MB'; }

  async function load() {
    try {
      items = (await SBOffline.all()).sort(function (a, b) { return b.savedAt - a.savedAt; });
    } catch (e) {
      $('list').innerHTML = '<div class="empty">' + esc(e.message || 'Could not open your downloads.') + '</div>';
      return;
    }
    render();
    showInfo();
  }

  async function showInfo() {
    var total = items.reduce(function (s, x) { return s + (x.size || 0); }, 0);
    var u = await SBOffline.usage();
    var extra = (u && u.quota) ? ' of about ' + Math.round(u.quota / 1048576) + ' MB available' : '';
    $('info').textContent = items.length + ' saved song' + (items.length === 1 ? '' : 's') + ' - ' + mb(total) + ' used' + extra;
  }

  function render() {
    coverUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    coverUrls = [];
    var box = $('list');
    box.innerHTML = '';
    if (!items.length) {
      box.innerHTML = '<div class="empty">No saved songs yet. Open a song on SoundBoost and tap <b>Save offline</b>.</div>';
      return;
    }
    items.forEach(function (it, i) {
      var bg = it.color || '#1ed760';
      var inner = '&#9835;';
      if (it.cover) {
        var u = URL.createObjectURL(it.cover);
        coverUrls.push(u);
        bg = "url('" + u + "') center/cover";
        inner = '';
      }
      var el = document.createElement('div');
      el.className = 'item' + (i === idx ? ' now' : '');
      el.innerHTML =
        '<div class="cv" style="background:' + bg + '">' + inner + '</div>' +
        '<div class="meta"><div class="t">' + esc(it.title) + '</div><small>' + esc(it.artist) + ' - ' + mb(it.size || 0) + '</small></div>' +
        '<div><button class="play">Play</button><button class="del">Remove</button></div>';
      el.querySelector('.play').addEventListener('click', function () { play(i); });
      el.querySelector('.del').addEventListener('click', function () { removeItem(it); });
      box.appendChild(el);
    });
  }

  function play(i) {
    var it = items[i];
    if (!it) return;
    idx = i;
    if (currentUrl) URL.revokeObjectURL(currentUrl);
    currentUrl = URL.createObjectURL(it.audio);
    var a = $('player');
    a.src = currentUrl;
    a.play().catch(function () {});
    $('np').textContent = it.title + ' - ' + it.artist;
    if ('mediaSession' in navigator && window.MediaMetadata) {
      navigator.mediaSession.metadata = new MediaMetadata({ title: it.title, artist: it.artist });
    }
    document.querySelectorAll('.item').forEach(function (el, n) { el.classList.toggle('now', n === i); });
  }

  async function removeItem(it) {
    if (!confirm('Remove "' + it.title + '" from your downloads?')) return;
    try { await SBOffline.remove(it.id); } catch (e) { alert('Could not remove it.'); return; }
    if (idx >= 0 && items[idx] && items[idx].id === it.id) {
      $('player').pause();
      $('np').textContent = 'Pick a saved song';
      idx = -1;
    }
    load();
  }

  $('player').addEventListener('ended', function () {
    if (idx >= 0 && idx + 1 < items.length) play(idx + 1);
  });

  load();
})();
