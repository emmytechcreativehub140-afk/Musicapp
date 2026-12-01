const $ = (id) => document.getElementById(id);
let songs = [];
let reports = [];
let filter = 'all';
let approveOn = false;
let toastTimer = null;

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

async function init() {
  if (!db) { $('msg').textContent = 'Add your Supabase keys in config.js first.'; return; }
  const sess = await db.auth.getSession();
  if (!sess.data.session) { location.href = 'login.html'; return; }
  const adm = await db.rpc('is_admin');
  if (adm.data !== true) { location.href = 'index.html'; return; }
  $('who').textContent = 'Owner: ' + sess.data.session.user.email;
  await loadAll();
}

async function loadAll() {
  const s = await db.from('songs')
    .select('id,title,artist,genre,cover_url,color,plays,hidden,source_url,created_at')
    .order('created_at', { ascending: false });
  if (s.error) { $('msg').textContent = 'Could not load songs: ' + s.error.message; return; }
  songs = s.data || [];
  const pl = await db.from('song_plays').select('song_id,plays');
  const counts = {};
  (pl.data || []).forEach((p) => { counts[p.song_id] = p.plays; });
  songs.forEach((x) => { x.plays = counts[x.id] || 0; });
  const r = await db.from('reports').select('*').eq('status', 'open').order('created_at', { ascending: false });
  reports = r.data || [];

  const st = await db.from('settings').select('value').eq('key', 'approve_new').maybeSingle();
  approveOn = !!(st.data && st.data.value === 'on');
  render();
}

function coverStyle(s) {
  return s.cover_url ? "url('" + s.cover_url + "') center/cover" : (s.color || '#1ed760');
}

function render() {
  $('statSongs').textContent = songs.length;
  $('statHidden').textContent = songs.filter((s) => s.hidden).length;
  $('statReports').textContent = reports.length;
  $('approveBtn').textContent = approveOn ? 'ON - new uploads wait for you (tap to turn off)' : 'OFF - new uploads go live at once (tap to turn on)';
  $('approveBtn').classList.toggle('on', approveOn);

  // Reports
  const rb = $('reportList');
  rb.innerHTML = '';
  if (!reports.length) rb.innerHTML = '<div class="empty">No open reports.</div>';
  reports.forEach((rp, i) => {
    const s = songs.find((x) => x.id === rp.song_id);
    const el = document.createElement('div');
    el.className = 'order';
    el.style.animationDelay = Math.min(i, 8) * 0.06 + 's';
    el.innerHTML =
      '<h4>' + (s ? esc(s.title) : 'Song removed') + '</h4>' +
      (s ? '<small>' + esc(s.artist) + '</small>' : '') +
      '<div class="reason">' + esc(rp.reason || '(no reason)') + '</div>' +
      '<small>' + new Date(rp.created_at).toLocaleString() + '</small>' +
      '<div class="order-actions">' +
      (s && !s.hidden ? '<button class="mini-btn" data-a="hide">Hide song</button>' : '') +
      (s ? '<button class="mini-btn del" data-a="delsong">Delete song</button>' : '') +
      '<button class="mini-btn" data-a="dismiss">Dismiss</button></div>';
    el.querySelectorAll('[data-a]').forEach((b) => {
      b.addEventListener('click', () => reportAct(rp, s, b.dataset.a));
    });
    rb.appendChild(el);
  });

  // Songs
  const sb = $('songList');
  sb.innerHTML = '';
  const list = songs.filter((s) => filter === 'all' || (filter === 'hidden' ? s.hidden : !s.hidden));
  if (!list.length) sb.innerHTML = '<div class="empty">No songs here.</div>';
  list.forEach((s, i) => {
    const el = document.createElement('div');
    el.className = 'order';
    el.style.animationDelay = Math.min(i, 8) * 0.05 + 's';
    el.innerHTML =
      '<div style="display:flex;gap:12px;align-items:center">' +
      '<div class="cover" style="width:54px;margin:0;flex-shrink:0;background:' + coverStyle(s) + '">' + (s.cover_url ? '' : '&#9835;') + '</div>' +
      '<div style="min-width:0"><h4>' + esc(s.title) + '</h4>' +
      '<small>' + esc(s.artist) + ' - ' + (s.plays || 0) + ' plays' + (s.source_url ? ' - Audiomack link' : '') + '</small>' +
      '<span class="status ' + (s.hidden ? 'hidden' : 'visible') + '">' + (s.hidden ? 'Hidden' : 'Visible') + '</span></div></div>' +
      '<div class="order-actions">' +
      (s.hidden ? '<button class="mini-btn" data-a="show">Approve / Show</button>' : '<button class="mini-btn" data-a="hide">Hide</button>') +
      (!s.hidden ? '<button class="mini-btn" data-a="open">Open</button>' : '') +
      '<button class="mini-btn del" data-a="del">Delete</button></div>';
    el.querySelectorAll('[data-a]').forEach((b) => {
      b.addEventListener('click', () => songAct(s, b.dataset.a));
    });
    sb.appendChild(el);
  });
}

async function setHidden(s, hide) {
  const r = await db.rpc('set_song_hidden', { p_song: s.id, p_hidden: hide });
  if (r.error) { toast('Could not update: ' + r.error.message); return false; }
  toast(hide ? 'Song hidden' : 'Song is live');
  return true;
}

async function deleteSong(s) {
  if (!confirm('Delete "' + s.title + '" for good? This cannot be undone.')) return false;
  const r = await db.from('songs').delete().eq('id', s.id).select();
  if (r.error || !r.data || !r.data.length) {
    toast('Could not delete. Run the Supabase step first.');
    return false;
  }
  toast('Song deleted');
  return true;
}

async function songAct(s, what) {
  if (what === 'open') { location.href = 'index.html?song=' + s.id; return; }
  let done = false;
  if (what === 'hide') done = await setHidden(s, true);
  if (what === 'show') done = await setHidden(s, false);
  if (what === 'del') done = await deleteSong(s);
  if (done) loadAll();
}

async function reportAct(rp, s, what) {
  let done = false;
  if (what === 'hide' && s) done = await setHidden(s, true);
  if (what === 'delsong' && s) done = await deleteSong(s);
  if (what === 'dismiss') {
    const r = await db.from('reports').update({ status: 'resolved' }).eq('id', rp.id);
    if (r.error) { toast('Could not update'); return; }
    toast('Report dismissed');
    done = true;
  }
  if (done) {
    if (what !== 'dismiss' && s) await db.from('reports').update({ status: 'resolved' }).eq('song_id', s.id);
    loadAll();
  }
}

$('approveBtn').addEventListener('click', async () => {
  const r = await db.from('settings').upsert({ key: 'approve_new', value: approveOn ? 'off' : 'on' });
  if (r.error) { toast('Could not change: ' + r.error.message); return; }
  toast(approveOn ? 'Approval is now OFF' : 'Approval is now ON');
  loadAll();
});

$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  filter = b.dataset.f;
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b));
  render();
});

init();