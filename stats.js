const $ = (id) => document.getElementById(id);
const DAY = 86400000;

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function money(n) { return '\u20A6' + Math.round(Number(n || 0)).toLocaleString(); }

async function init() {
  if (!db) { $('msg').textContent = 'Add your Supabase keys in config.js first.'; return; }
  const sess = await db.auth.getSession();
  if (!sess.data.session) { location.href = 'login.html'; return; }
  const adm = await db.rpc('is_admin');
  if (adm.data !== true) { location.href = 'index.html'; return; }
  $('who').textContent = 'Owner: ' + sess.data.session.user.email;

  const since = new Date(Date.now() - 7 * DAY).toISOString();
  const [ev, sg, od] = await Promise.all([
    db.from('play_events').select('song_id,created_at').gte('created_at', since).order('created_at', { ascending: false }),
    db.from('songs').select('id,title,artist,plays,created_at'),
    db.from('orders').select('amount,status,created_at,paid_at')
  ]);
  if (sg.error) { $('msg').textContent = 'Could not load: ' + sg.error.message; return; }

  const events = ev.data || [];
  const songs = sg.data || [];
  const orders = od.data || [];
  const weekAgo = Date.now() - 7 * DAY;

  // Top numbers
  $('sPlays7').textContent = events.length;
  $('sSongs').textContent = songs.length;
  $('sNew').textContent = songs.filter((s) => new Date(s.created_at).getTime() >= weekAgo).length;

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const paid = orders
    .filter((o) => o.status !== 'pending' && o.paid_at && new Date(o.paid_at).getTime() >= monthStart)
    .reduce((s, o) => s + Number(o.amount || 0), 0);
  const pending = orders.filter((o) => o.status === 'pending').reduce((s, o) => s + Number(o.amount || 0), 0);
  $('sPaid').textContent = money(paid);
  $('sPending').textContent = money(pending);
  $('sOrders').textContent = orders.filter((o) => new Date(o.created_at).getTime() >= weekAgo).length;

  // Plays per day
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * DAY);
    days.push({ key: d.toDateString(), label: d.toLocaleDateString(undefined, { weekday: 'short' }), n: 0 });
  }
  events.forEach((e) => {
    const k = new Date(e.created_at).toDateString();
    const day = days.find((d) => d.key === k);
    if (day) day.n++;
  });
  const max = Math.max.apply(null, days.map((d) => d.n).concat([1]));
  $('bars').innerHTML = days.map((d) =>
    '<div class="col"><b>' + d.n + '</b><div class="bar" style="height:' + Math.round(d.n / max * 100) + '%"></div><span>' + esc(d.label) + '</span></div>'
  ).join('');

  // Top songs this week
  const count = {};
  events.forEach((e) => { count[e.song_id] = (count[e.song_id] || 0) + 1; });
  const top = Object.keys(count)
    .map((id) => ({ id: id, n: count[id], s: songs.find((x) => String(x.id) === id) }))
    .filter((x) => x.s)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5);
  $('top').innerHTML = top.length
    ? top.map((x) =>
        '<div class="top-row"><div>' + esc(x.s.title) + '<small>' + esc(x.s.artist) + '</small></div><b>' + x.n + ' plays</b></div>'
      ).join('')
    : '<div class="empty">No plays recorded yet this week.</div>';
}

init();