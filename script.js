// ===== SoundBoost: home page =====
const artistColors = ['#1ed760', '#ff7a18', '#a855f7', '#3b82f6', '#ec4899', '#eab308'];
let songs = [];

// ===== Saved data on this phone =====
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {}
}
let liked = load('likedSongs', []);

// ===== State =====
let currentIndex = -1;
let isPlaying = false;
let shuffleOn = false;
let repeatOn = false;
let counted = false;
let loggedIn = false;
let fakeTimer = null;
let fakeTime = 0;
const FAKE_DURATION = 30;
const audio = new Audio();
let toastTimer = null;
let genreFilter = 'All';
let searchQuery = '';

// ===== Helpers =====
function $(id) { return document.getElementById(id); }
function on(id, event, fn) { const el = $(id); if (el) el.addEventListener(event, fn); }
function esc(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}
function formatPlays(n) { return n >= 1000 ? (n / 1000).toFixed(1) + 'K plays' : n + ' plays'; }
function formatTime(sec) {
  sec = Math.floor(sec || 0);
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function coverBg(s) { return s.cover ? "url('" + s.cover + "') center/cover" : s.color; }
function coverIcon(s) { return s.cover ? '' : '&#9835;'; }
function copyText(text, msg) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => toast(msg)).catch(() => window.prompt('Copy this', text));
  } else {
    window.prompt('Copy this', text);
  }
}

// ===== Promoted songs (Audiomack links) =====
function embedSrc(s) {
  const m = (s.source || '').match(/audiomack\.com\/([\w.~%-]+)\/song\/([\w.~%-]+)/);
  return m ? 'https://audiomack.com/embed/song/' + m[1] + '/' + m[2] : '';
}
function isPromo(s) { return !!embedSrc(s); }

// ===== Extra pieces made by code =====
const fpEmbed = document.createElement('div');
fpEmbed.className = 'fp-embed';
$('fpCover').parentNode.insertBefore(fpEmbed, $('fpCover'));

const amBtn = document.createElement('a');
amBtn.className = 'act';
amBtn.textContent = 'Audiomack';
amBtn.target = '_blank';
amBtn.rel = 'noopener';
amBtn.style.display = 'none';
amBtn.style.textDecoration = 'none';
$('shareBtn').parentNode.appendChild(amBtn);

const dlBtn = document.createElement('button');
dlBtn.className = 'act';
dlBtn.textContent = 'Download';
dlBtn.style.display = 'none';
$('shareBtn').parentNode.appendChild(dlBtn);

const promoBtn = document.createElement('button');
promoBtn.className = 'btn btn-ghost';
promoBtn.id = 'promoteBtn';
promoBtn.textContent = 'Promote';
$('uploadBtn').parentNode.insertBefore(promoBtn, $('uploadBtn'));

// ===== Share sheet =====
const sheet = document.createElement('div');
sheet.className = 'sheet';
sheet.innerHTML =
  '<div class="sheet-panel">' +
  '<button class="sheet-close" id="shClose">&#10005;</button>' +
  '<h3>Promote this song</h3>' +
  '<div class="sh-card"><div class="sh-cover" id="shCover"></div>' +
  '<div><strong id="shTitle"></strong><small id="shArtist"></small><em>Listen now on SoundBoost</em></div></div>' +
  '<label class="sh-label">Caption (you can edit it)</label>' +
  '<textarea id="shCaption" rows="3"></textarea>' +
  '<div class="sh-link"><input id="shLink" readonly><button class="sh-small" id="shCopyLink">Copy link</button></div>' +
  '<div class="sh-grid">' +
  '<button class="sh-btn wa" id="shWa">WhatsApp</button>' +
  '<button class="sh-btn fb" id="shFb">Facebook</button>' +
  '<button class="sh-btn x" id="shX">X</button>' +
  '<button class="sh-btn tg" id="shTg">Telegram</button>' +
    '<button class="sh-btn ig" id="shIg">Instagram</button>' +
  '<button class="sh-btn tk" id="shTk">TikTok</button>' +
  '<button class="sh-btn" id="shCap">Copy caption</button>' +
  '<button class="sh-btn" id="shMore">More...</button>' +
  '</div>' +
  '<p class="sh-tip">Instagram and TikTok: copy the caption, then paste it in your story, post or bio.</p>' +
  '</div>';
document.body.appendChild(sheet);

const imgBtn = document.createElement('button');
imgBtn.className = 'sh-btn wa';
imgBtn.id = 'shImg';
imgBtn.textContent = 'Share as image (best for Status)';
imgBtn.style.gridColumn = '1 / -1';
document.querySelector('.sh-grid').prepend(imgBtn);

// ===== Load songs from Supabase =====
async function loadSongs() {
  if (typeof db !== 'undefined' && db) {
    try {
            const res = await db.from('songs').select('*').eq('hidden', false).order('created_at', { ascending: false });
      if (res.error) throw res.error;
      songs = res.data.map((r) => ({
        id: r.id,
        title: r.title,
        artist: r.artist,
        genre: r.genre || '',
        plays: r.plays || 0,
        color: r.color || '#1ed760',
        url: r.audio_url || '',
        source: r.source_url || '',
        cover: r.cover_url || '',
        featured: !!r.featured && (!r.featured_until || new Date(r.featured_until) > new Date()),
        allowDownload: !!r.allow_download,
        fromDb: true
      }));
    } catch (e) { console.log('Could not load songs', e); }
  }
}

// ===== Login state =====
async function refreshAuth() {
  if (typeof db === 'undefined' || !db) return;
  const res = await db.auth.getSession();
  loggedIn = !!res.data.session;
  $('loginBtn').textContent = loggedIn ? 'Logout' : 'Login';
}

// ===== Search and genre filter =====
function matches(s) {
  const q = searchQuery.trim().toLowerCase();
  const okGenre = genreFilter === 'All' || (s.genre || '').toLowerCase() === genreFilter.toLowerCase();
  const okText = !q || (s.title + ' ' + s.artist + ' ' + (s.genre || '')).toLowerCase().includes(q);
  return okGenre && okText;
}

function renderGenres() {
  let box = $('genreChips');
  if (!box) {
    box = document.createElement('div');
    box.id = 'genreChips';
    box.className = 'gchips';
    $('trendingRow').parentNode.insertBefore(box, $('trendingRow'));
  }
  const genres = ['All'];
  songs.forEach((s) => { if (s.genre && !genres.includes(s.genre)) genres.push(s.genre); });
  if (genres.length < 3) { box.style.display = 'none'; return; }
  box.style.display = '';
  box.innerHTML = '';
  genres.forEach((g) => {
    const b = document.createElement('button');
    b.className = 'gchip' + (g === genreFilter ? ' active' : '');
    b.textContent = g;
    b.addEventListener('click', () => {
      genreFilter = g;
      renderGenres();
      renderTrending();
      renderReleases();
      refreshLikes();
    });
    box.appendChild(b);
  });
}

// ===== Build the page =====
function buildCard(s, i, delay, featured) {
  const card = document.createElement('div');
  card.className = 'song-card';
  card.style.animationDelay = Math.min(delay, 8) * 0.1 + 's';
  card.innerHTML =
    (featured ? '<span class="badge">Featured</span>' : '') +
    '<div class="cover" style="background:' + coverBg(s) + '">' + coverIcon(s) + '</div>' +
    '<div class="song-title">' + esc(s.title) + '</div>' +
    '<div class="song-artist">' + esc(s.artist) + '</div>' +
    '<div class="song-meta"><span class="plays" data-id="' + s.id + '">' + formatPlays(s.plays) + '</span>' +
    '<button class="like-btn" data-id="' + s.id + '">&#9825;</button></div>';
  card.addEventListener('click', () => playSong(i));
  card.querySelector('.like-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    toggleLike(s.id);
  });
  return card;
}

function renderTrending() {
  const row = $('trendingRow');
  row.innerHTML = '';
  const list = songs.filter(matches);
  if (!list.length) {
    row.innerHTML = '<div class="empty">' + (songs.length ? 'No songs match your search.' : 'No songs yet. Upload the first one!') + '</div>';
    return;
  }
  list.forEach((s, n) => row.appendChild(buildCard(s, songs.indexOf(s), n, false)));
}

function renderFeatured() {
  let sec = $('featuredSection');
  const list = [];
  songs.forEach((s, i) => { if (s.featured) list.push({ s: s, i: i }); });
  if (!list.length) { if (sec) sec.remove(); return; }
  if (!sec) {
    sec = document.createElement('section');
    sec.className = 'section';
    sec.id = 'featuredSection';
    sec.innerHTML = '<h2>Featured</h2><div class="card-row" id="featuredRow"></div>';
    const trending = $('trendingRow').closest('section');
    trending.parentNode.insertBefore(sec, trending);
  }
  const row = $('featuredRow');
  row.innerHTML = '';
  list.forEach((x, n) => row.appendChild(buildCard(x.s, x.i, n, true)));
}

async function renderArtists() {
  const row = $('artistRow');
  row.innerHTML = '';
  const names = [];
  songs.forEach((s) => { if (!names.includes(s.artist)) names.push(s.artist); });

  const photos = {};
  if (typeof db !== 'undefined' && db) {
    try {
      const res = await db.from('artist_photos').select('artist_key, photo_url');
      if (!res.error) res.data.forEach((r) => { photos[r.artist_key] = r.photo_url; });
    } catch (e) {}
  }

  names.slice(0, 10).forEach((name, i) => {
    const photo = photos[name.trim().toLowerCase()];
    const bg = photo ? "url('" + esc(photo) + "') center/cover" : artistColors[i % artistColors.length];
    const el = document.createElement('div');
    el.className = 'artist';
    el.style.animationDelay = (i * 0.1) + 's';
    el.innerHTML =
      '<div class="artist-pic" style="background:' + bg + '">' +
      (photo ? '' : esc(name.charAt(0).toUpperCase())) + '</div><span>' + esc(name) + '</span>';
    el.addEventListener('click', () => { location.href = 'artist.html?name=' + encodeURIComponent(name); });
    row.appendChild(el);
  });
}

function renderReleases() {
  const list = $('releaseList');
  list.innerHTML = '';
  songs.filter(matches).slice(0, 10).forEach((s, i) => {
    const item = document.createElement('div');
    item.className = 'release';
    item.style.animationDelay = (i * 0.1) + 's';
    item.innerHTML =
      '<div class="cover" style="background:' + coverBg(s) + '">' + coverIcon(s) + '</div>' +
      '<div class="release-info"><div class="song-title">' + esc(s.title) + '</div>' +
      '<div class="song-artist">' + esc(s.artist) + '</div></div>' +
      '<div class="release-plays plays" data-id="' + s.id + '">' + formatPlays(s.plays) + '</div>';
    item.addEventListener('click', () => playSong(songs.indexOf(s)));
    list.appendChild(item);
  });
}

// ===== Likes =====
function toggleLike(id) {
  id = Number(id);
  liked = liked.includes(id) ? liked.filter((x) => x !== id) : liked.concat(id);
  save('likedSongs', liked);
  refreshLikes();
}
function refreshLikes() {
  document.querySelectorAll('.like-btn').forEach((btn) => {
    const isOn = liked.includes(Number(btn.dataset.id));
    btn.classList.toggle('liked', isOn);
    btn.innerHTML = isOn ? '&#9829;' : '&#9825;';
  });
}

// ===== Play counts (once per phone for each song) =====
function countPlay(s) {
  const done = load('countedSongs', []);
  if (done.includes(s.id)) return;
  done.push(s.id);
  save('countedSongs', done);
  s.plays += 1;
  if (typeof db !== 'undefined' && db && s.fromDb) {
    db.rpc('increment_plays', { song_id: s.id }).then(() => {}, () => {});
  }
  refreshPlays();
}
function refreshPlays() {
  document.querySelectorAll('.plays').forEach((el) => {
    const s = songs.find((x) => String(x.id) === el.dataset.id);
    if (s) el.textContent = formatPlays(s.plays);
  });
  if (currentIndex !== -1) $('fpPlays').textContent = formatPlays(songs[currentIndex].plays);
}

// ===== Player: choose a song =====
function selectSong(index) {
  const s = songs[index];
  if (!s) return;
  stopFake();
  audio.pause();
  currentIndex = index;
  counted = false;
  fakeTime = 0;
  const embed = embedSrc(s);

  if (s.url) { audio.src = s.url; } else { audio.removeAttribute('src'); audio.load(); }

  if (embed) {
    fpEmbed.innerHTML = '<iframe src="' + esc(embed) + '" height="252" scrolling="no" frameborder="0" allow="autoplay"></iframe>';
    amBtn.href = s.source;
    amBtn.style.display = '';
  } else {
    fpEmbed.innerHTML = '';
    amBtn.style.display = 'none';
  }
  dlBtn.style.display = (s.url && s.allowDownload) ? '' : 'none';
  $('fullPlayer').classList.toggle('embed-mode', !!embed);

  $('player').classList.add('active');
  $('playerTitle').textContent = s.title;
  $('playerArtist').textContent = s.artist;
  $('playerCover').style.background = coverBg(s);
  $('fpTitle').textContent = s.title;
  $('fpArtist').textContent = s.artist;
  $('fpCover').style.background = coverBg(s);
  $('fpCover').innerHTML = coverIcon(s);
  $('fullPlayer').style.background = 'linear-gradient(180deg, ' + s.color + '66, #0a0a0a 65%)';
  $('fpLike').dataset.id = s.id;
  $('fpPlays').textContent = formatPlays(s.plays);
  updateProgress(0, s.url ? 0 : FAKE_DURATION);
  refreshLikes();
  setPlaying(false);
}

// ===== Player: play, pause, next, previous =====
function startPlayback() {
  const s = songs[currentIndex];
  if (!counted) { counted = true; countPlay(s); }
  if (s.url) { audio.play().catch(() => {}); } else { startFake(); }
  setPlaying(true);
}
function pausePlayback() {
  audio.pause();
  stopFake();
  setPlaying(false);
}
function playSong(index) {
  if (!songs[index]) return;
  selectSong(index);
  if (isPromo(songs[index])) {
    counted = true;
    countPlay(songs[index]);
    openFull();
    return;
  }
  startPlayback();
}
function togglePlay() {
  if (!songs.length) return;
  if (currentIndex === -1) { playSong(0); return; }
  if (isPromo(songs[currentIndex])) { openFull(); return; }
  if (isPlaying) pausePlayback(); else startPlayback();
}
function nextSong() {
  if (!songs.length) return;
  let i;
  if (shuffleOn && songs.length > 1) {
    do { i = Math.floor(Math.random() * songs.length); } while (i === currentIndex);
  } else {
    i = (currentIndex + 1) % songs.length;
  }
  playSong(i);
}
function prevSong() {
  if (!songs.length) return;
  playSong((currentIndex - 1 + songs.length) % songs.length);
}

function handleEnded() {
  stopFake();
  if (repeatOn) { playSong(currentIndex); return; }
  nextSong();
}

function setPlaying(state) {
  isPlaying = state;
  const icon = state ? '&#10074;&#10074;' : '&#9658;';
  $('playBtn').innerHTML = icon;
  $('fpPlay').innerHTML = icon;
  $('player').classList.toggle('playing', state);
  $('fullPlayer').classList.toggle('playing', state);
}

// ===== Progress =====
function updateProgress(cur, dur) {
  const pct = dur ? Math.min(cur / dur * 100, 100) : 0;
  $('progressFill').style.width = pct + '%';
  $('fpFill').style.width = pct + '%';
  $('fpCur').textContent = formatTime(cur);
  $('fpDur').textContent = formatTime(dur);
}
function startFake() {
  stopFake();
  fakeTimer = setInterval(() => {
    fakeTime += 0.25;
    updateProgress(fakeTime, FAKE_DURATION);
    if (fakeTime >= FAKE_DURATION) handleEnded();
  }, 250);
}
function stopFake() { clearInterval(fakeTimer); }

audio.addEventListener('timeupdate', () => updateProgress(audio.currentTime, audio.duration || 0));
audio.addEventListener('loadedmetadata', () => updateProgress(0, audio.duration || 0));
audio.addEventListener('ended', handleEnded);
audio.addEventListener('error', () => { if (audio.src) toast('Could not play this song'); });

function seek(pct) {
  if (currentIndex === -1) return;
  const s = songs[currentIndex];
  if (s.url && audio.duration) {
    audio.currentTime = pct * audio.duration;
  } else {
    fakeTime = pct * FAKE_DURATION;
    updateProgress(fakeTime, FAKE_DURATION);
  }
}
['progress', 'fpProgress'].forEach((id) => {
  on(id, 'click', (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    seek((e.clientX - r.left) / r.width);
  });
});

// ===== Full player open and close =====
function openFull() {
  if (currentIndex === -1) return;
  $('fullPlayer').classList.add('open');
  document.body.classList.add('noscroll');
}
function closeFull() {
  $('fullPlayer').classList.remove('open');
  document.body.classList.remove('noscroll');
}
on('openFull', 'click', openFull);
on('fpClose', 'click', closeFull);

// ===== Share =====
function songLink(s) {
  return location.href.split('?')[0].split('#')[0] + '?song=' + s.id;
}
function shareText(s) { return 'Listen to "' + s.title + '" by ' + s.artist + ' on SoundBoost'; }

function openSheet() {
  if (currentIndex === -1) return;
  const s = songs[currentIndex];
  $('shCover').style.background = coverBg(s);
  $('shCover').innerHTML = coverIcon(s);
  $('shTitle').textContent = s.title;
  $('shArtist').textContent = s.artist;
  $('shCaption').value = '\uD83D\uDD25 Now playing: "' + s.title + '" by ' + s.artist + '. Listen free on SoundBoost \uD83C\uDFA7';
  $('shLink').value = songLink(s);
  sheet.classList.add('open');
}
function closeSheet() { sheet.classList.remove('open'); }
function captionOnly() { return $('shCaption').value.trim(); }
function fullText() { return captionOnly() + ' ' + $('shLink').value; }

on('shClose', 'click', closeSheet);
sheet.addEventListener('click', (e) => { if (e.target === sheet) closeSheet(); });
on('shCopyLink', 'click', () => copyText($('shLink').value, 'Link copied'));
on('shCap', 'click', () => copyText(fullText(), 'Caption copied'));
on('shWa', 'click', () => window.open('https://wa.me/?text=' + encodeURIComponent(fullText()), '_blank'));
on('shFb', 'click', () => window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent($('shLink').value), '_blank'));
on('shX', 'click', () => window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(captionOnly()) + '&url=' + encodeURIComponent($('shLink').value), '_blank'));
on('shTg', 'click', () => window.open('https://t.me/share/url?url=' + encodeURIComponent($('shLink').value) + '&text=' + encodeURIComponent(captionOnly()), '_blank'));
on('shIg', 'click', () => {
  copyText(fullText(), 'Caption copied. Paste it in Instagram');
  setTimeout(() => window.open('https://www.instagram.com/', '_blank'), 800);
});
on('shTk', 'click', () => {
  copyText(fullText(), 'Caption copied. Paste it in TikTok');
  setTimeout(() => window.open('https://www.tiktok.com/', '_blank'), 800);
});
on('shMore', 'click', async () => {
  if (navigator.share) {
    try { await navigator.share({ title: 'SoundBoost', text: captionOnly(), url: $('shLink').value }); } catch (e) {}
  } else {
    copyText(fullText(), 'Caption copied');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { closeSheet(); closeFull(); }
});

function shareWhatsApp() {
  if (currentIndex === -1) return;
  const s = songs[currentIndex];
  window.open('https://wa.me/?text=' + encodeURIComponent(shareText(s) + ' ' + songLink(s)), '_blank');
}

// ===== Share as image (for WhatsApp Status) =====
function loadImage(url) {
  return new Promise((resolve) => {
    if (!url) return resolve(null);
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => resolve(im);
    im.onerror = () => resolve(null);
    im.src = url;
  });
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function wrapLines(g, text, maxW, maxLines) {
  const words = text.split(' ');
  let lines = [];
  let line = '';
  words.forEach((w) => {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else { line = t; }
  });
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    let last = lines[maxLines - 1];
    while (g.measureText(last + '\u2026').width > maxW && last.length) last = last.slice(0, -1);
    lines[maxLines - 1] = last + '\u2026';
  }
  return lines;
}

async function makeCard(s) {
  const W = 1080, H = 1920;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const accent = s.color || '#1ed760';
  const FONT = 'Segoe UI, Roboto, Arial, sans-serif';

  g.fillStyle = '#0a0a0a';
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W / 2, 800, 40, W / 2, 800, 950);
  glow.addColorStop(0, accent + '99');
  glow.addColorStop(1, 'rgba(10,10,10,0)');
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  const bw = 40, gap = 22, hs = [70, 120, 92, 56];
  let x = (W - (4 * bw + 3 * gap)) / 2;
  g.fillStyle = '#1ed760';
  hs.forEach((h) => { roundRect(g, x, 250 - h, bw, h, 20); g.fill(); x += bw + gap; });

  g.font = 'bold 96px ' + FONT;
  g.textBaseline = 'alphabetic';
  g.textAlign = 'left';
  const w1 = g.measureText('Sound').width;
  const w2 = g.measureText('Boost').width;
  const wx = (W - (w1 + w2)) / 2;
  g.fillStyle = '#ffffff';
  g.fillText('Sound', wx, 380);
  g.fillStyle = '#1ed760';
  g.fillText('Boost', wx + w1, 380);

  const size = 780, cx = (W - size) / 2, cy = 470;
  const img = await loadImage(s.cover);
  g.save();
  roundRect(g, cx, cy, size, size, 56);
  g.clip();
  if (img) {
    const side = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, cx, cy, size, size);
  } else {
    g.fillStyle = accent;
    g.fillRect(cx, cy, size, size);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.font = 'bold 340px ' + FONT;
    g.textAlign = 'center';
    g.fillText('\u266B', W / 2, cy + size / 2 + 120);
  }
  g.restore();

  g.textAlign = 'center';
  g.fillStyle = '#ffffff';
  g.font = 'bold 80px ' + FONT;
  const lines = wrapLines(g, s.title, 900, 2);
  let ty = 1370;
  lines.forEach((l) => { g.fillText(l, W / 2, ty); ty += 92; });
  g.fillStyle = '#1ed760';
  g.font = '600 52px ' + FONT;
  g.fillText(s.artist, W / 2, ty + 10);

  roundRect(g, 160, 1640, 760, 110, 55);
  g.fillStyle = '#1ed760';
  g.fill();
  g.fillStyle = '#0a0a0a';
  g.font = 'bold 46px ' + FONT;
  g.fillText('Listen free on SoundBoost', W / 2, 1710);

  g.fillStyle = '#9a9a9a';
  g.font = '34px ' + FONT;
  g.fillText(location.host + location.pathname.replace(/index\.html$/, '').replace(/\/$/, ''), W / 2, 1815);

  return new Promise((resolve) => c.toBlob(resolve, 'image/png'));
}

async function shareImage() {
  if (currentIndex === -1) return;
  const s = songs[currentIndex];
  try {
    toast('Making your image...');
    const blob = await makeCard(s);
    const file = new File([blob], 'soundboost-' + s.id + '.png', { type: 'image/png' });
    const text = fullText();
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: text });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      copyText(text, 'Image saved. Caption copied');
    }
  } catch (e) {
    if (e && e.name !== 'AbortError') toast('Could not share the image');
  }
}
imgBtn.addEventListener('click', shareImage);

// ===== Download (only for uploaded songs that allow it) =====
dlBtn.addEventListener('click', () => {
  const s = songs[currentIndex];
  if (!s || !s.url || !s.allowDownload) return;
  const ext = (s.url.split('?')[0].match(/\.(\w{2,5})$/) || ['', 'mp3'])[1];
  const name = (s.artist + ' - ' + s.title + '.' + ext).replace(/[\\/:*?"<>|]/g, '');
  const a = document.createElement('a');
  a.href = s.url + (s.url.indexOf('?') > -1 ? '&' : '?') + 'download=' + encodeURIComponent(name);
  a.download = name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('Download started');
});

// ===== Button wiring =====
on('playBtn', 'click', togglePlay);
on('fpPlay', 'click', togglePlay);
on('nextBtn', 'click', nextSong);
on('fpNext', 'click', nextSong);
on('prevBtn', 'click', prevSong);
on('fpPrev', 'click', prevSong);
on('fpLike', 'click', () => { if (currentIndex !== -1) toggleLike(songs[currentIndex].id); });
on('shareBtn', 'click', openSheet);
on('waBtn', 'click', shareWhatsApp);
on('shuffleBtn', 'click', () => {
  shuffleOn = !shuffleOn;
  $('shuffleBtn').classList.toggle('active', shuffleOn);
  toast(shuffleOn ? 'Shuffle on' : 'Shuffle off');
});
on('repeatBtn', 'click', () => {
  repeatOn = !repeatOn;
  $('repeatBtn').classList.toggle('active', repeatOn);
  toast(repeatOn ? 'Repeat on' : 'Repeat off');
});

// ===== Search =====
on('search', 'input', (e) => {
  searchQuery = e.target.value;
  renderTrending();
  renderReleases();
  refreshLikes();
});

// ===== Top buttons =====
on('loginBtn', 'click', async () => {
  if (loggedIn) {
    await db.auth.signOut();
    await refreshAuth();
    toast('Logged out');
  } else {
    window.location.href = 'login.html';
  }
});
on('uploadBtn', 'click', () => { window.location.href = 'upload.html'; });
on('mySongsBtn', 'click', () => { window.location.href = 'mysongs.html'; });
// Owner goes to the Promote page, everyone else goes to the paid packages
on('promoteBtn', 'click', async () => {
  let admin = false;
  if (typeof db !== 'undefined' && db) {
    try { const r = await db.rpc('is_admin'); admin = r.data === true; } catch (e) {}
  }
  window.location.href = admin ? 'promote.html' : 'packages.html';
});
on('startBtn', 'click', () => {
  if (songs.length) playSong(0); else toast('No songs yet');
});

// ===== Top bar shadow on scroll =====
window.addEventListener('scroll', () => {
  $('topbar').classList.toggle('scrolled', window.scrollY > 10);
});

// ===== Scroll reveal animation =====
const observer = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add('show');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// ===== Loader =====
window.addEventListener('load', () => {
  setTimeout(() => $('loader').classList.add('hide'), 900);
});

// ===== Start =====
async function init() {
  await loadSongs();
  renderFeatured();
  renderGenres();
  renderTrending();
  renderArtists();
  renderReleases();
  refreshLikes();
  await refreshAuth();

  // Shared link (?song=ID): open that song
  const sharedId = new URLSearchParams(location.search).get('song');
  if (sharedId) {
    const i = songs.findIndex((s) => String(s.id) === sharedId);
    if (i !== -1) {
      if (isPromo(songs[i])) { playSong(i); } else { selectSong(i); openFull(); }
    }
  }
}
init();
// ===== Report a song =====
const reportBtn = document.createElement('button');
reportBtn.className = 'act';
reportBtn.textContent = 'Report';
$('shareBtn').parentNode.appendChild(reportBtn);

reportBtn.addEventListener('click', async () => {
  const s = songs[currentIndex];
  if (!s || typeof db === 'undefined' || !db) return;
  const sent = load('reportedSongs', []);
  if (sent.includes(s.id)) { toast('You already reported this song'); return; }
  const reason = (window.prompt('What is wrong with "' + s.title + '"? (for example: stolen music, bad content)') || '').trim();
  if (!reason) return;
  const res = await db.from('reports').insert({ song_id: s.id, reason: reason.slice(0, 500) });
  if (res.error) { toast('Could not send the report'); return; }
  sent.push(s.id);
  save('reportedSongs', sent);
  toast('Report sent. Thank you');
});
// ===== Owner link in the footer (only the owner sees it) =====
(async function () {
  if (typeof db === 'undefined' || !db) return;
  try {
    const r = await db.rpc('is_admin');
    const foot = document.querySelector('.site-foot');
    if (r.data === true && foot) {
      const a = document.createElement('a');
      a.href = 'admin.html';
      a.textContent = 'Owner dashboard';
      a.style.color = '#1ed760';
      foot.insertBefore(a, foot.querySelector('p'));
    }
  } catch (e) {}
})();
/* ===== Play counts are private ===== */
.plays, #fpPlays { display: none !important; }
.song-meta { justify-content: flex-end; }
// ===== 10 second back and forward buttons =====
function skipBy(sec) {
  if (currentIndex === -1) return;
  const s = songs[currentIndex];
  if (!s || !s.url || !audio.duration) return;
  audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + sec));
}

const back10 = document.createElement('button');
back10.className = 'ctrl skip';
back10.textContent = '-10s';
back10.title = 'Back 10 seconds';
back10.addEventListener('click', () => skipBy(-10));
$('fpPlay').parentNode.insertBefore(back10, $('fpPlay'));

const fwd10 = document.createElement('button');
fwd10.className = 'ctrl skip';
fwd10.textContent = '+10s';
fwd10.title = 'Forward 10 seconds';
fwd10.addEventListener('click', () => skipBy(10));
$('fpPlay').parentNode.insertBefore(fwd10, $('fpNext'));