// Starts the install feature and shows an "Install" button
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

let installEvent = null;
const installBtn = document.createElement('button');
installBtn.className = 'btn btn-green';
installBtn.textContent = 'Install SoundBoost';
installBtn.style.cssText =
  'display:none;position:fixed;left:50%;transform:translateX(-50%);bottom:84px;z-index:80;box-shadow:0 8px 24px rgba(0,0,0,0.5);';
document.body.appendChild(installBtn);

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
  installBtn.style.display = 'block';
});

installBtn.addEventListener('click', async () => {
  if (!installEvent) return;
  installEvent.prompt();
  await installEvent.userChoice;
  installEvent = null;
  installBtn.style.display = 'none';
});

window.addEventListener('appinstalled', () => { installBtn.style.display = 'none'; });
// ===== iPhone and iPad: how to add to the home screen =====
setTimeout(function () {
  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var standalone = window.navigator.standalone === true ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
  var seen = false;
  try { seen = localStorage.getItem('iosTip') === '1'; } catch (e) {}
  if (!isIOS || standalone || seen) return;

  var tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:85;background:#161616;border:1px solid #1ed760;color:#fff;border-radius:16px;padding:14px 16px;font-size:0.9rem;line-height:1.5;box-shadow:0 10px 30px rgba(0,0,0,.6);';
  tip.innerHTML = '<b style="color:#1ed760">Install SoundBoost</b><br>Tap the <b>Share</b> button in Safari, then <b>Add to Home Screen</b>.' +
    '<div style="text-align:right;margin-top:8px"><button id="iosTipClose" style="background:none;border:none;color:#1ed760;font-weight:700;padding:6px">Got it</button></div>';
  document.body.appendChild(tip);
  document.getElementById('iosTipClose').addEventListener('click', function () {
    tip.remove();
    try { localStorage.setItem('iosTip', '1'); } catch (e) {}
  });
}, 4000);