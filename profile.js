(function () {
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var uidParam = q.get('u');
  var nameParam = (q.get('name') || '').replace(/[%_]/g, '').trim();
  var toastTimer = null;

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  async function init() {
    if (typeof db === 'undefined' || !db) { $('msg').textContent = 'Add your Supabase keys in config.js first.'; return; }

    var uid = null;
    if (uidParam && /^[0-9a-fA-F-]{36}$/.test(uidParam)) {
      uid = uidParam;
    } else if (nameParam) {
      var f = await db.from('songs').select('user_id').ilike('artist', nameParam).eq('hidden', false).limit(1);
      if (f.data && f.data.length) uid = f.data[0].user_id;
    }
    if (!uid && !nameParam) { $('msg').textContent = 'No profile chosen.'; return; }

    var prof = null;
    if (uid) {
      var pr = await db.from('profiles').select('*').eq('user_id', uid).maybeSingle();
      prof = pr.data || null;
    }
    // When opened by artist name, only trust a profile whose name matches
    if (nameParam && prof && String(prof.display_name).trim().toLowerCase() !== nameParam.toLowerCase()) prof = null;

    var sq = db.from('songs').select('id,title,artist,genre,cover_url,color,created_at')
      .eq('hidden', false).order('created_at', { ascending: false });
    if (nameParam) {
      sq = sq.ilike('artist', nameParam);
      if (uid) sq = sq.eq('user_id', uid);
    } else {
      sq = sq.eq('user_id', uid);
    }
    var s = await sq;
    var songs = s.data || [];

    var name = prof ? prof.display_name : (nameParam || (songs[0] ? songs[0].artist : 'Artist'));
    document.title = name + ' - SoundBoost';
    $('pname').textContent = name;
    $('bio').textContent = prof && prof.bio ? prof.bio : (prof ? '' : 'This artist has not written a profile yet.');

    var av = $('avatar');
    if (prof && prof.photo_url) {
      av.style.backgroundImage = "url('" + prof.photo_url + "')";
      av.textContent = '';
    } else {
      av.textContent = name.charAt(0).toUpperCase();
    }

    if (prof && prof.link && /^https?:\/\//i.test(prof.link)) {
      var a = $('plink');
      a.href = prof.link;
      a.textContent = prof.link.replace(/^https?:\/\//i, '');
      a.style.display = '';
    }

    $('count').textContent = songs.length + ' song' + (songs.length === 1 ? '' : 's');
    var box = $('list');
    if (!songs.length) box.innerHTML = '<div class="empty">No songs yet.</div>';
    songs.forEach(function (x, i) {
      var bg = x.cover_url ? "url('" + esc(x.cover_url) + "') center/cover" : (x.color || '#1ed760');
      var el = document.createElement('a');
      el.className = 'release';
      el.href = 'index.html?song=' + x.id;
      el.style.cssText = 'text-decoration:none;color:inherit;animation-delay:' + Math.min(i, 10) * 0.04 + 's';
      el.innerHTML =
        '<div class="cover" style="background:' + bg + '">' + (x.cover_url ? '' : '&#9835;') + '</div>' +
        '<div class="release-info"><div class="song-title">' + esc(x.title) + '</div>' +
        '<div class="song-artist">' + (x.genre ? esc(x.genre) : 'Song') + '</div></div>';
      box.appendChild(el);
    });

    // Edit button for the owner of this profile
    try {
      var sess = await db.auth.getSession();
      if (sess.data.session && uid && sess.data.session.user.id === uid && (uidParam || prof)) {
        $('editBtn').style.display = '';
      }
    } catch (e) {}

    $('shareBtn').addEventListener('click', async function () {
      var url = location.href;
      if (navigator.share) { try { await navigator.share({ title: name + ' on SoundBoost', url: url }); } catch (e) {} return; }
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(function () { toast('Link copied'); }, function () { window.prompt('Copy this link', url); });
      } else { window.prompt('Copy this link', url); }
    });
  }

  init();
})();
