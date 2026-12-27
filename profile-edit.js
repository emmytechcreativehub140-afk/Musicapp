(function () {
  var $ = function (id) { return document.getElementById(id); };
  var uid = '';
  var photoBlob = null;
  var photoUrl = '';

  function showError(m) { $('error').textContent = m; $('ok').textContent = ''; }

  function resizeImage(file, size) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      var url = URL.createObjectURL(file);
      img.onload = function () {
        var side = Math.min(img.width, img.height);
        var c = document.createElement('canvas');
        c.width = size; c.height = size;
        c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, size, size);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('Could not read the image')); }, 'image/jpeg', 0.85);
      };
      img.onerror = function () { reject(new Error('Could not read the image')); };
      img.src = url;
    });
  }

  function setPic(url, letter) {
    var p = $('pic');
    if (url) { p.style.backgroundImage = "url('" + url + "')"; p.textContent = ''; }
    else { p.style.backgroundImage = ''; p.textContent = (letter || '?').charAt(0).toUpperCase(); }
  }

  async function init() {
    if (typeof db === 'undefined' || !db) { showError('Add your Supabase keys in config.js first.'); return; }
    var sess = await db.auth.getSession();
    if (!sess.data.session) { location.href = 'login.html?next=profile-edit.html'; return; }
    uid = sess.data.session.user.id;

    var r = await db.from('profiles').select('*').eq('user_id', uid).maybeSingle();
    if (r.data) {
      $('pName').value = r.data.display_name || '';
      $('pBio').value = r.data.bio || '';
      $('pLink').value = r.data.link || '';
      photoUrl = r.data.photo_url || '';
      setPic(photoUrl, r.data.display_name);
      $('viewBtn').href = 'profile.html?u=' + uid;
      $('viewBtn').style.display = '';
    } else {
      // Suggest the artist name from the latest song
      var s = await db.from('songs').select('artist').eq('user_id', uid).order('created_at', { ascending: false }).limit(1);
      if (s.data && s.data.length) { $('pName').value = s.data[0].artist; setPic('', s.data[0].artist); }
    }
    updateCounter();
  }

  function updateCounter() { $('counter').textContent = $('pBio').value.length + ' / 600'; }
  $('pBio').addEventListener('input', updateCounter);
  $('pName').addEventListener('input', function () { if (!photoUrl && !photoBlob) setPic('', $('pName').value); });

  $('photoBtn').addEventListener('click', function () { $('photoInput').click(); });
  $('photoInput').addEventListener('change', async function () {
    var f = $('photoInput').files[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) { showError('Please choose a picture.'); return; }
    try {
      photoBlob = await resizeImage(f, 400);
      setPic(URL.createObjectURL(photoBlob));
      showError('');
    } catch (e) { showError('Could not read that picture.'); }
  });

  $('saveBtn').addEventListener('click', async function () {
    var name = $('pName').value.trim();
    var bio = $('pBio').value.trim();
    var link = $('pLink').value.trim();
    if (!name) return showError('Please enter your name.');
    if (link && !/^https?:\/\//i.test(link)) return showError('The link must start with https://');
    showError('');
    $('saveBtn').disabled = true;
    $('saveBtn').textContent = 'Saving...';
    try {
      if (photoBlob) {
        var path = uid + '/profile-' + Date.now() + '.jpg';
        var up = await db.storage.from('covers').upload(path, photoBlob, { contentType: 'image/jpeg' });
        if (up.error) throw up.error;
        photoUrl = db.storage.from('covers').getPublicUrl(path).data.publicUrl;
        photoBlob = null;
      }
      var res = await db.from('profiles').upsert({
        user_id: uid,
        display_name: name,
        bio: bio || null,
        link: link || null,
        photo_url: photoUrl || null,
        updated_at: new Date().toISOString()
      }).select();
      if (res.error) throw res.error;
      $('ok').textContent = 'Profile saved.';
      $('viewBtn').href = 'profile.html?u=' + uid;
      $('viewBtn').style.display = '';
    } catch (e) {
      showError('Could not save: ' + (e.message || 'try again'));
    }
    $('saveBtn').disabled = false;
    $('saveBtn').textContent = 'Save profile';
  });

  init();
})();
