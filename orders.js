const $ = (id) => document.getElementById(id);

// Keep these the same as the packages in packages.html
let PACKAGES = [
  { name: 'Basic Listing', price: 2000, days: 0 },
  { name: 'Featured', price: 5000, days: 7 },
  { name: 'Premium', price: 10000, days: 14 }
];

let orders = [];
let songs = [];
let filter = 'all';
let toastTimer = null;

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function money(n) { return '\u20A6' + Number(n || 0).toLocaleString(); }
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
function waNumber(c) {
  let d = (c || '').replace(/\D/g, '');
  if (d.charAt(0) === '0') d = '234' + d.slice(1);
  return d;
}

async function init() {
  if (!db) { $('msg').textContent = 'Add your Supabase keys in config.js first.'; return; }
  const sess = await db.auth.getSession();
  if (!sess.data.session) { location.href = 'login.html'; return; }
  const adm = await db.rpc('is_admin');
  if (adm.data !== true) { location.href = 'index.html'; return; }
  $('who').textContent = 'Owner: ' + sess.data.session.user.email;

  const s = await db.from('songs').select('id,title,artist').order('created_at', { ascending: false });
  songs = s.data || [];
    // Use the packages from the Prices page
  const pk = await db.from('packages').select('name,price,days').eq('active', true).order('sort', { ascending: true });
  if (pk.data && pk.data.length) {
    PACKAGES = pk.data.map((x) => ({ name: x.name, price: Number(x.price), days: x.days }));
  }
  fillForm();
  await loadOrders();
}

function fillForm() {
  $('oPackage').innerHTML = PACKAGES.map((p) =>
    '<option value="' + esc(p.name) + '">' + esc(p.name) + ' - ' + money(p.price) + '</option>').join('');
  $('oAmount').value = PACKAGES[0].price;
  $('oSong').innerHTML = '<option value="">No song linked yet</option>' + songs.map((s) =>
    '<option value="' + s.id + '">' + esc(s.title) + ' - ' + esc(s.artist) + '</option>').join('');
}

$('oPackage').addEventListener('change', () => {
  const p = PACKAGES.find((x) => x.name === $('oPackage').value);
  if (p) $('oAmount').value = p.price;
});
$('newBtn').addEventListener('click', () => $('orderForm').classList.toggle('open'));

$('saveBtn').addEventListener('click', async () => {
  const name = $('oName').value.trim();
  if (!name) { $('formError').textContent = 'Please enter the customer name.'; return; }
  $('formError').textContent = '';
  const songId = $('oSong').value ? Number($('oSong').value) : null;
  const song = songs.find((s) => s.id === songId);
  const res = await db.from('orders').insert({
    customer_name: name,
    contact: $('oContact').value.trim(),
    package: $('oPackage').value,
    amount: Number($('oAmount').value) || 0,
    song_id: songId,
    song_title: song ? song.title : null,
    note: $('oNote').value.trim() || null,
    status: 'pending'
  });
  if (res.error) { $('formError').textContent = res.error.message; return; }
  $('oName').value = '';
  $('oContact').value = '';
  $('oNote').value = '';
  $('orderForm').classList.remove('open');
  toast('Order saved');
  loadOrders();
});

async function loadOrders() {
  const res = await db.from('orders').select('*').order('created_at', { ascending: false });
  if (res.error) { $('msg').textContent = 'Could not load orders: ' + res.error.message; return; }
  $('msg').textContent = '';
  orders = res.data;
  render();
}

function render() {
  const pending = orders.filter((o) => o.status === 'pending').reduce((s, o) => s + Number(o.amount || 0), 0);
  const paid = orders.filter((o) => o.status !== 'pending').reduce((s, o) => s + Number(o.amount || 0), 0);
  $('statPending').textContent = money(pending);
  $('statPaid').textContent = money(paid);
  $('statCount').textContent = orders.length;

  const list = orders.filter((o) => filter === 'all' || o.status === filter);
  const box = $('orderList');
  box.innerHTML = '';
  if (!list.length) { box.innerHTML = '<div class="empty">No orders here yet.</div>'; return; }

  list.forEach((o, i) => {
    const pkg = PACKAGES.find((p) => p.name === o.package);
    const el = document.createElement('div');
    el.className = 'order';
    el.style.animationDelay = Math.min(i, 8) * 0.06 + 's';
    let buttons = '';
    if (o.status === 'pending') buttons += '<button class="mini-btn" data-act="paid">Mark paid</button>';
    if (o.status === 'paid') buttons += '<button class="mini-btn" data-act="done">Mark done</button>';
    if (o.song_id && o.status !== 'pending') buttons += '<button class="mini-btn" data-act="unfeature">Stop featuring</button>';
    if (o.contact) buttons += '<button class="mini-btn" data-act="wa">WhatsApp</button>';
    buttons += '<button class="mini-btn del" data-act="del">Delete</button>';

    el.innerHTML =
      '<div class="order-top"><div><h4>' + esc(o.customer_name) + '</h4>' +
      '<small>' + esc(o.package) + (pkg && pkg.days ? ' (' + pkg.days + ' days featured)' : '') + '</small>' +
      (o.song_title ? '<small>Song: ' + esc(o.song_title) + '</small>' : '') +
      (o.note ? '<small>Note: ' + esc(o.note) + '</small>' : '') +
      '<small>' + new Date(o.created_at).toLocaleDateString() +
      (o.paid_at ? ' - paid ' + new Date(o.paid_at).toLocaleDateString() : '') + '</small>' +
      '<span class="status ' + o.status + '">' + o.status + '</span></div>' +
      '<div class="amt">' + money(o.amount) + '</div></div>' +
      '<div class="order-actions">' + buttons + '</div>';

    el.querySelectorAll('[data-act]').forEach((b) => {
      b.addEventListener('click', () => act(o, b.dataset.act));
    });
    box.appendChild(el);
  });
}

async function act(o, what) {
  if (what === 'paid') return markPaid(o);
  if (what === 'done') {
    const r = await db.from('orders').update({ status: 'done' }).eq('id', o.id);
    if (r.error) return toast('Could not update');
    toast('Marked as done');
    return loadOrders();
  }
  if (what === 'unfeature') {
    const r = await db.rpc('unfeature_song', { p_song: o.song_id });
    return toast(r.error ? 'Could not remove: ' + r.error.message : 'Song is no longer featured');
  }
  if (what === 'wa') {
    const msg = o.status === 'pending'
      ? 'Hello ' + o.customer_name + ', thanks for ordering the ' + o.package + ' package on SoundBoost (' + money(o.amount) + '). Please send your payment and the proof so I can start your promotion.'
      : 'Hello ' + o.customer_name + ', your payment is received, thank you! Your ' + o.package + ' promotion on SoundBoost is now running.';
    window.open('https://wa.me/' + waNumber(o.contact) + '?text=' + encodeURIComponent(msg), '_blank');
    return;
  }
  if (what === 'del') {
    if (!confirm('Delete the order for ' + o.customer_name + '?')) return;
    const r = await db.from('orders').delete().eq('id', o.id);
    if (r.error) return toast('Could not delete');
    toast('Order deleted');
    loadOrders();
  }
}

// Marking an order paid also starts the Featured spot, when the package has one
async function markPaid(o) {
  const up = await db.from('orders').update({ status: 'paid', paid_at: new Date().toISOString() }).eq('id', o.id);
  if (up.error) return toast('Could not update: ' + up.error.message);
  const pkg = PACKAGES.find((p) => p.name === o.package);
  if (o.song_id && pkg && pkg.days > 0) {
    const f = await db.rpc('feature_song', { p_song: o.song_id, p_days: pkg.days });
    toast(f.error ? 'Paid, but could not feature: ' + f.error.message : 'Paid. Featured for ' + pkg.days + ' days');
  } else {
    toast('Marked as paid');
  }
  loadOrders();
}

$('chips').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  filter = b.dataset.f;
  document.querySelectorAll('.chip').forEach((c) => c.classList.toggle('active', c === b));
  render();
});

init();