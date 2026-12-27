(function () {
  var $ = function (id) { return document.getElementById(id); };
  var q = new URLSearchParams(location.search);
  var songId = parseInt(q.get('song'), 10);
  var pkgName = q.get('pkg') || '';
  var song = null, packages = [], existing = [], ownerEmail = '', toastTimer = null;

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }
  function money(n) { return '\u20A6' + Number(n || 0).toLocaleString('en-US'); }
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function waNumber(c) {
    var d = (c || '').replace(/\D/g, '');
    if (d.charAt(0) === '0') d = '234' + d.slice(1);
    return d;
  }
  function publicLink() {
    return location.href.split('?')[0].replace(/manage\.html$/, 'index.html') + '?song=' + songId;
  }
  function pkgByName(n) { return packages.find(function (p) { return p.name === n; }); }
  function currentPkg() { return pkgByName($('pkgSel').value); }

  async function init() {
    if (!songId) { location.href = 'index.html'; return; }
    if (typeof db === 'undefined' || !db) { $('msg').textContent = 'Add your Supabase keys in config.js first.'; return; }
    var sess = await db.auth.getSession();
    if (!sess.data.session) {
      $('gate').style.display = '';
      $('gateLogin').href = 'login.html?next=' + encodeURIComponent('manage.html?song=' + songId + '&pkg=' + encodeURIComponent(pkgName));
      $('gateSong').href = 'index.html?song=' + songId;
      return;
    }
    var adm = await db.rpc('is_admin');
    if (adm.data !== true) { location.href = 'index.html?song=' + songId; return; }
    await load();
  }

  async function load() {
    var s = await db.from('songs').select('*').eq('id', songId).maybeSingle();
    if (!s.data) { $('main').style.display = 'none'; $('msg').textContent = 'This song was not found. It may have been deleted.'; return; }
    song = s.data;
    var e = await db.rpc('song_owner_email', { p_song: songId });
    ownerEmail = e.data || '';
    var p = await db.from('packages').select('*').order('sort', { ascending: true });
    packages = p.data || [];
    var o = await db.from('orders').select('*').eq('song_id', songId).order('created_at', { ascending: false });
    existing = o.data || [];
    render();
  }

  function render() {
    $('main').style.display = '';
    var bg = song.cover_url ? "url('" + esc(song.cover_url) + "') center/cover" : (song.color || '#1ed760');
    var status = song.hidden ? 'Hidden' : 'Live';
    if (song.featured) {
      status += ' - Featured' + (song.featured_until ? ' until ' + new Date(song.featured_until).toLocaleDateString() : '');
    }
    $('scard').innerHTML =
      '<div class="cv" style="background:' + bg + '">' + (song.cover_url ? '' : '&#9835;') + '</div>' +
      '<div><h2>' + esc(song.title) + '</h2>' +
      '<small>' + esc(song.artist) + (song.genre ? ' - ' + esc(song.genre) : '') + '</small>' +
      '<small>Uploaded by: ' + esc(ownerEmail || 'unknown') + '</small>' +
      '<small>Status: ' + esc(status) + '</small></div>';

    // Package list
    var sel = $('pkgSel');
    sel.innerHTML = packages.map(function (p) {
      return '<option value="' + esc(p.name) + '">' + esc(p.name) + ' - ' + money(p.price) + (p.days ? ' (' + p.days + ' days featured)' : '') + '</option>';
    }).join('') || '<option value="">No packages found</option>';
    if (pkgName && pkgByName(pkgName)) sel.value = pkgName;
    if (!$('cName').value) $('cName').value = song.artist;
    syncPackage();

    $('openSong').href = 'index.html?song=' + songId;
    $('hideBtn').textContent = song.hidden ? 'Show song' : 'Hide song';
    $('unfeatBtn').style.display = song.featured ? '' : 'none';

    // Existing orders
    $('ordersBox').style.display = existing.length ? '' : 'none';
    var ob = $('orders');
    ob.innerHTML = '';
    existing.forEach(function (o) {
      var el = document.createElement('div');
      el.className = 'ord';
      var btns = '';
      if (o.status === 'pending') btns += '<button class="mb green" data-a="paid">Mark paid and feature</button>';
      if (o.status === 'paid') btns += '<button class="mb" data-a="done">Mark done</button>';
      el.innerHTML =
        '<b>' + esc(o.package) + '</b> - ' + money(o.amount) + ' - ' + esc(o.status) +
        '<small>' + esc(o.customer_name) + ' - ' + new Date(o.created_at).toLocaleDateString() + '</small>' +
        '<div class="row3">' + btns + '</div>';
      el.querySelectorAll('[data-a]').forEach(function (b) {
        b.addEventListener('click', function () { existingAct(o, b.dataset.a); });
      });
      ob.appendChild(el);
    });
  }

  function syncPackage() {
    var pk = currentPkg();
    if (pk) {
      $('cAmt').value = pk.price;
      $('paidBtn').textContent = pk.days > 0 ? 'Mark PAID and feature for ' + pk.days + ' days' : 'Mark PAID';
    } else {
      $('paidBtn').textContent = 'Mark PAID';
    }
  }
  $('pkgSel').addEventListener('change', syncPackage);

  function showAfter(text, phone, msg) {
    var box = $('after');
    box.style.display = '';
    box.innerHTML = '<p><b>' + esc(text) + '</b></p><div class="row3" id="afterBtns"></div>';
    var btns = $('afterBtns');
    if (phone) {
      var a = document.createElement('a');
      a.className = 'mb green';
      a.target = '_blank';
      a.rel = 'noopener';
      a.href = 'https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(msg);
      a.textContent = 'Message the customer on WhatsApp';
      btns.appendChild(a);
    } else {
      var c = document.createElement('button');
      c.className = 'mb green';
      c.textContent = 'Copy message for the customer';
      c.addEventListener('click', function () {
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(msg).then(function () { toast('Message copied'); });
        else window.prompt('Copy this message', msg);
      });
      btns.appendChild(c);
    }
    box.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function createOrder(status) {
    $('err').textContent = '';
    $('ok').textContent = '';
    var pk = currentPkg();
    var row = {
      customer_name: $('cName').value.trim() || song.artist,
      contact: $('cPhone').value.trim() || null,
      package: pk ? pk.name : (pkgName || 'Custom'),
      amount: Number($('cAmt').value) || 0,
      song_id: song.id,
      song_title: song.title,
      note: $('cNote').value.trim() || null,
      status: status
    };
    if (status === 'paid') row.paid_at = new Date().toISOString();
    var r = await db.from('orders').insert(row).select();
    if (r.error) { $('err').textContent = 'Could not save: ' + r.error.message; return; }

    var done = status === 'paid' ? 'Saved as paid.' : 'Saved. Waiting for payment.';
    if (status === 'paid' && pk && pk.days > 0) {
      var f = await db.rpc('feature_song', { p_song: song.id, p_days: pk.days });
      done = f.error ? 'Paid, but could not feature: ' + f.error.message : 'Done. Paid and featured for ' + pk.days + ' days.';
    }
    var msg = status === 'paid'
      ? 'Hello ' + row.customer_name + ', your payment is received, thank you! Your ' + row.package + ' promotion for "' + song.title + '" is now live on SoundBoost: ' + publicLink()
      : 'Hello ' + row.customer_name + ', thanks for ordering the ' + row.package + ' package on SoundBoost (' + money(row.amount) + ') for "' + song.title + '". Please send your payment and the proof so I can start your promotion.';
    showAfter(done, row.contact, msg);
    await load();
  }

  async function existingAct(o, what) {
    if (what === 'done') {
      var r = await db.from('orders').update({ status: 'done' }).eq('id', o.id);
      if (r.error) return toast('Could not update');
      toast('Marked as done');
      return load();
    }
    if (what === 'paid') {
      var up = await db.from('orders').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', o.id);
      if (up.error) return toast('Could not update: ' + up.error.message);
      var pk = pkgByName(o.package);
      var text = 'Marked as paid.';
      if (pk && pk.days > 0) {
        var f = await db.rpc('feature_song', { p_song: song.id, p_days: pk.days });
        text = f.error ? 'Paid, but could not feature: ' + f.error.message : 'Done. Paid and featured for ' + pk.days + ' days.';
      }
      showAfter(text, o.contact,
        'Hello ' + o.customer_name + ', your payment is received, thank you! Your ' + o.package + ' promotion for "' + song.title + '" is now live on SoundBoost: ' + publicLink());
      load();
    }
  }

  $('paidBtn').addEventListener('click', function () { createOrder('paid'); });
  $('pendingBtn').addEventListener('click', function () { createOrder('pending'); });

  $('copyBtn').addEventListener('click', function () {
    var url = publicLink();
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(url).then(function () { toast('Link copied'); });
    else window.prompt('Copy this link', url);
  });

  $('hideBtn').addEventListener('click', async function () {
    var r = await db.rpc('set_song_hidden', { p_song: song.id, p_hidden: !song.hidden });
    if (r.error) return toast('Could not update: ' + r.error.message);
    toast(song.hidden ? 'Song is live' : 'Song hidden');
    load();
  });

  $('unfeatBtn').addEventListener('click', async function () {
    var r = await db.rpc('unfeature_song', { p_song: song.id });
    if (r.error) return toast('Could not remove: ' + r.error.message);
    toast('No longer featured');
    load();
  });

  $('delBtn').addEventListener('click', async function () {
    if (!confirm('Delete "' + song.title + '" for good? This cannot be undone.')) return;
    var r = await db.from('songs').delete().eq('id', song.id).select();
    if (r.error || !r.data || !r.data.length) return toast('Could not delete');
    alert('Song deleted.');
    location.href = 'moderation.html';
  });

  init();
})();
