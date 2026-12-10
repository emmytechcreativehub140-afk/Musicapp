const $ = (id) => document.getElementById(id);
let items = [];
let editingId = null;
let toastTimer = null;

function esc(t) {
  return String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function money(n) { return '\u20A6' + Number(n || 0).toLocaleString('en-US'); }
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
  await load();
}

async function load() {
  const r = await db.from('packages').select('*').order('sort', { ascending: true });
  if (r.error) {
    $('msg').textContent = 'Could not load packages: ' + r.error.message + ' (run the Supabase step first)';
    return;
  }
  $('msg').textContent = '';
  items = r.data || [];
  render();
}

function render() {
  const box = $('list');
  box.innerHTML = '';
  if (!items.length) { box.innerHTML = '<div class="empty">No packages yet. Tap + Add package.</div>'; return; }
  items.forEach((it, i) => {
    const lines = String(it.features || '').split('\n').filter((x) => x.trim()).length;
    const el = document.createElement('div');
    el.className = 'order';
    el.style.animationDelay = Math.min(i, 8) * 0.06 + 's';
    el.innerHTML =
      '<div class="order-top"><div><h4>' + esc(it.name) + (it.best ? ' &#9733;' : '') + '</h4>' +
      '<small>' + esc(it.period) + ' - ' + it.days + ' days featured</small>' +
      '<small>' + lines + ' benefits' + (it.pay_link ? ' - Pay online is ON' : '') + '</small>' +
      '<span class="status ' + (it.active ? 'on' : 'off') + '">' + (it.active ? 'Showing' : 'Hidden') + '</span></div>' +
      '<div class="amt">' + money(it.price) + '</div></div>' +
      '<div class="order-actions">' +
      '<button class="mini-btn" data-a="edit">Edit</button>' +
      '<button class="mini-btn" data-a="toggle">' + (it.active ? 'Hide' : 'Show') + '</button>' +
      '<button class="mini-btn del" data-a="del">Delete</button></div>';
    el.querySelectorAll('[data-a]').forEach((b) => {
      b.addEventListener('click', () => act(it, b.dataset.a));
    });
    box.appendChild(el);
  });
}

function openForm(it) {
  editingId = it ? it.id : null;
  $('fName').value = it ? it.name : '';
  $('fPrice').value = it ? it.price : '';
  $('fPeriod').value = it ? it.period : '';
  $('fDays').value = it ? it.days : 0;
  $('fFeatures').value = it ? it.features : '';
  $('fLink').value = it && it.pay_link ? it.pay_link : '';
  $('fSort').value = it ? it.sort : items.length + 1;
  $('fBest').checked = it ? !!it.best : false;
  $('fActive').checked = it ? !!it.active : true;
  $('formError').textContent = '';
  $('form').classList.add('open');
  $('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function closeForm() { $('form').classList.remove('open'); editingId = null; }

async function act(it, what) {
  if (what === 'edit') return openForm(it);
  if (what === 'toggle') {
    const r = await db.from('packages').update({ active: !it.active }).eq('id', it.id).select();
    if (r.error || !r.data || !r.data.length) return toast('Could not update');
    toast(it.active ? 'Package hidden' : 'Package is showing');
    return load();
  }
  if (what === 'del') {
    if (!confirm('Delete "' + it.name + '"? Old orders keep their amounts.')) return;
    const r = await db.from('packages').delete().eq('id', it.id).select();
    if (r.error || !r.data || !r.data.length) return toast('Could not delete');
    toast('Package deleted');
    load();
  }
}

$('newBtn').addEventListener('click', () => openForm(null));
$('cancelBtn').addEventListener('click', closeForm);

$('saveBtn').addEventListener('click', async () => {
  const name = $('fName').value.trim();
  const price = Number($('fPrice').value);
  const link = $('fLink').value.trim();
  if (!name) { $('formError').textContent = 'Please enter the package name.'; return; }
  if ($('fPrice').value === '' || !(price >= 0)) { $('formError').textContent = 'Enter the price as a number, for example 5000.'; return; }
  if (link && !/^https:\/\//i.test(link)) { $('formError').textContent = 'The payment link must start with https://'; return; }
  $('formError').textContent = '';

  const row = {
    name: name,
    price: price,
    period: $('fPeriod').value.trim(),
    days: parseInt($('fDays').value, 10) || 0,
    features: $('fFeatures').value.trim(),
    best: $('fBest').checked,
    active: $('fActive').checked,
    pay_link: link || null,
    sort: parseInt($('fSort').value, 10) || 0
  };

  const r = editingId
    ? await db.from('packages').update(row).eq('id', editingId).select()
    : await db.from('packages').insert(row).select();

  if (r.error) {
    $('formError').textContent = /duplicate|unique/i.test(r.error.message)
      ? 'A package with this name already exists.'
      : r.error.message;
    return;
  }
  if (!r.data || !r.data.length) { $('formError').textContent = 'Not saved. Run the Supabase step first.'; return; }
  toast('Saved');
  closeForm();
  load();
});

init();