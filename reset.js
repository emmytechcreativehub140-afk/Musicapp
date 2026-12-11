const $ = (id) => document.getElementById(id);

function showMsg(text, ok) {
  $('msg').textContent = text;
  $('msg').classList.toggle('ok', !!ok);
}

$('saveBtn').addEventListener('click', async () => {
  if (!db) return showMsg('Add your Supabase keys in config.js first.');
  const a = $('pw1').value;
  const b = $('pw2').value;
  if (a.length < 6) return showMsg('Use at least 6 characters.');
  if (a !== b) return showMsg('The two passwords do not match.');

  $('saveBtn').disabled = true;
  const res = await db.auth.updateUser({ password: a });
  $('saveBtn').disabled = false;

  if (res.error) {
    const m = res.error.message || '';
    return showMsg(m.toLowerCase().indexOf('session') > -1
      ? 'This link has expired. Go back and tap Forgot password again.'
      : m);
  }
  showMsg('Password changed. Taking you home...', true);
  setTimeout(() => { location.href = 'index.html'; }, 1400);
});
// ===== Show / hide password =====
function addEye(input) {
  const wrap = document.createElement('div');
  wrap.style.position = 'relative';
  input.parentNode.insertBefore(wrap, input);
  wrap.appendChild(input);
  input.style.paddingRight = '70px';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'Show';
  btn.style.cssText = 'position:absolute;right:8px;top:50%;transform:translateY(-50%);margin-top:3px;background:none;border:none;color:#1ed760;font-weight:700;font-size:0.85rem;cursor:pointer;padding:8px;';
  btn.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
  });
  wrap.appendChild(btn);
}
addEye($('pw1'));
addEye($('pw2'));