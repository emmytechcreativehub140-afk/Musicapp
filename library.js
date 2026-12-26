(function () {
  var $ = function (id) { return document.getElementById(id); };
  var songs = [];
  var people = [];
  var tab = 'songs';
  var genre = 'All';
  var sort = 'new';
  var q = '';
  var shown = 30;

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  async function init() {
    if (typeof db === 'undefined' || !db) { $('msg').textContent = 'Add your Supabase keys in config.js first.'; return; }
    var s = await db.from('songs')
      .select('id,title,artist,genre,cover_url,color,created_at')
      .eq('hidden', false).order('created_at', { ascending: false });
    if (s.error) { $('msg').textContent = 'Could not load songs: ' + s.error.message; return; }
    songs = s.data || [];

    var profs = [];
    try {
      var p = await db.from('profiles').select('user_id,display_name,bio,photo_url');
      if (!p.error) profs = p.data || [];
    } catch (e) {}

    // People: everyone with a profile, plus artist names that have no profile yet
    var seen = {};
    profs.forEach(function (x) {
      seen[String(x.display_name).trim().toLowerCase()] = true;
      people.push({ name: x.display_name, bio: x.bio || '', photo: x.photo_url, href: 'profile.html?u=' + x.user_id });
    });
    songs.forEach(function (x) {
      var k = String(x.artist).trim().toLowerCase();
      if (!seen[k]) {
        seen[k] = true;
        people.push({ name: x.artist, bio: '', photo: null, href: 'profile.html?name=' + encodeURIComponent(x.artist) });
      }
    });
    people.sort(function (a, b) { return a.name.localeCompare(b.name); });
    render();
  }

  function genres() {
    var g = ['All'];
    songs.forEach(function (x) { if (x.genre && g.indexOf(x.genre) === -1) g.push(x.genre); });
    return g;
  }

  function render() {
    var box = $('list');
    box.innerHTML = '';
    var term = q.trim().toLowerCase();

    if (tab === 'songs') {
      $('songBar').style.display = '';
      var chips = $('chips');
      chips.innerHTML = '';
      var gl = genres();
      if (gl.length > 2) {
        gl.forEach(function (g) {
          var b = document.createElement('button');
          b.className = 'gchip' + (g === genre ? ' active' : '');
          b.textContent = g;
          b.addEventListener('click', function () { genre = g; shown = 30; render(); });
          chips.appendChild(b);
        });
      }
      var list = songs.filter(function (x) {
        var okG = genre === 'All' || (x.genre || '').toLowerCase() === genre.toLowerCase();
        var okQ = !term || (x.title + ' ' + x.artist + ' ' + (x.genre || '')).toLowerCase().indexOf(term) > -1;
        return okG && okQ;
      });
      if (sort === 'az') list.sort(function (a, b) { return a.title.localeCompare(b.title); });
      if (sort === 'artist') list.sort(function (a, b) { return a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title); });
      $('count').textContent = list.length + ' song' + (list.length === 1 ? '' : 's');
      if (!list.length) box.innerHTML = '<div class="empty">' + (songs.length ? 'No songs match your search.' : 'No songs yet.') + '</div>';
      list.slice(0, shown).forEach(function (x, i) {
        var bg = x.cover_url ? "url('" + esc(x.cover_url) + "') center/cover" : (x.color || '#1ed760');
        var a = document.createElement('a');
        a.className = 'release';
        a.href = 'index.html?song=' + x.id;
        a.style.cssText = 'text-decoration:none;color:inherit;animation-delay:' + Math.min(i, 10) * 0.03 + 's';
        a.innerHTML =
          '<div class="cover" style="background:' + bg + '">' + (x.cover_url ? '' : '&#9835;') + '</div>' +
          '<div class="release-info"><div class="song-title">' + esc(x.title) + '</div>' +
          '<div class="song-artist">' + esc(x.artist) + (x.genre ? ' - ' + esc(x.genre) : '') + '</div></div>';
        box.appendChild(a);
      });
      $('more').style.display = list.length > shown ? '' : 'none';
    } else {
      $('songBar').style.display = 'none';
      var pl = people.filter(function (x) { return !term || (x.name + ' ' + x.bio).toLowerCase().indexOf(term) > -1; });
      $('count').textContent = pl.length + ' ' + (pl.length === 1 ? 'person' : 'people');
      if (!pl.length) box.innerHTML = '<div class="empty">No one found.</div>';
      pl.slice(0, shown).forEach(function (x, i) {
        var bg = x.photo ? "url('" + esc(x.photo) + "') center/cover" : '#1ed760';
        var a = document.createElement('a');
        a.className = 'release person';
        a.href = x.href;
        a.style.cssText = 'text-decoration:none;color:inherit;animation-delay:' + Math.min(i, 10) * 0.03 + 's';
        a.innerHTML =
          '<div class="cover" style="background:' + bg + ';color:#000;font-weight:800">' + (x.photo ? '' : esc(x.name.charAt(0).toUpperCase())) + '</div>' +
          '<div class="release-info"><div class="song-title">' + esc(x.name) + '</div>' +
          '<div class="song-artist">' + esc(x.bio ? x.bio.slice(0, 60) : 'Artist on SoundBoost') + '</div></div>';
        box.appendChild(a);
      });
      $('more').style.display = pl.length > shown ? '' : 'none';
    }
  }

  $('q').addEventListener('input', function (e) { q = e.target.value; shown = 30; render(); });
  $('sort').addEventListener('change', function (e) { sort = e.target.value; render(); });
  $('more').addEventListener('click', function () { shown += 30; render(); });
  $('tSongs').addEventListener('click', function () { tab = 'songs'; shown = 30; $('tSongs').classList.add('active'); $('tPeople').classList.remove('active'); render(); });
  $('tPeople').addEventListener('click', function () { tab = 'people'; shown = 30; $('tPeople').classList.add('active'); $('tSongs').classList.remove('active'); render(); });

  init();
})();
