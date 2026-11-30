const $ = (id) => document.getElementById(id);
let toastTimer = null;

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

  const [s, r, o] = await Promise.all([
    db.from('songs').select('id', { count: 'exact', head: true }),
    db.from('reports').select('id', { count: 'exact', head: true }).eq('status', 'open'),
    db.from('orders').select('id', { count: 'exact', head: true }).eq('status', 'pending')
  ]);
  $('nSongs').textContent = s.count || 0;
  $('nReports').textContent = r.count || 0;
  $('nPending').textContent = o.count || 0;
  showLast();
}

function showLast() {
  let last = '';
  try { last = localStorage.getItem('lastBackup') || ''; } catch (e) {}
  $('last').textContent = last
    ? 'Last backup on this phone: ' + new Date(last).toLocaleDateString()
    : 'No backup saved from this phone yet.';
}

// Turn the rows into a spreadsheet file (CSV)
function toCsv(rows) {
  const cols = Object.keys(rows[0]);
  const cell = (v) => {
    if (v == null) return '';
    const t = String(v).replace(/"/g, '""');
    return /[",\n]/.test(t) ? '"' + t + '"' : t;
  };
  return [cols.join(',')]
    .concat(rows.map((r) => cols.map((c) => cell(r[c])).join(',')))
    .join('\n');
}

function saveFile(name, text) {
  const blob = new Blob(['\uFEFF' + text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function backup(table) {
  const res = await db.from(table).select('*').order('id', { ascending: true }).limit(5000);
  if (res.error) { toast('Could not read: ' + res.error.message); return; }
  if (!res.data.length) { toast('Nothing to save yet in ' + table); return; }
  const day = new Date().toISOString().slice(0, 10);
  saveFile('soundboost-' + table + '-' + day + '.csv', toCsv(res.data));
  try { localStorage.setItem('lastBackup', new Date().toISOString()); } catch (e) {}
  showLast();
  toast('Saved ' + res.data.length + ' rows');
}

document.querySelectorAll('[data-t]').forEach((b) => {
  b.addEventListener('click', () => backup(b.dataset.t));
});

init();