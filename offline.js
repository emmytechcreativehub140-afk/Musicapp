// SoundBoost offline storage: songs saved inside the app (not in the phone gallery)
var SBOffline = (function () {
  var DB_NAME = 'soundboost-offline';
  var STORE = 'songs';

  function open() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) { reject(new Error('This browser cannot save songs offline.')); return; }
      var req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  }

  function run(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, mode);
        var req = fn(t.objectStore(STORE));
        t.oncomplete = function () { var out = req ? req.result : undefined; db.close(); resolve(out); };
        t.onerror = function () { reject(t.error); };
        t.onabort = function () { reject(t.error); };
      });
    });
  }

  function get(id) { return run('readonly', function (s) { return s.get(id); }); }
  function all() { return run('readonly', function (s) { return s.getAll(); }); }
  function put(rec) { return run('readwrite', function (s) { return s.put(rec); }); }
  function remove(id) { return run('readwrite', function (s) { return s.delete(id); }); }

  async function fetchBlob(url, onProgress) {
    var res = await fetch(url);
    if (!res.ok) throw new Error('Could not download this song (' + res.status + ')');
    var total = Number(res.headers.get('content-length')) || 0;
    if (!onProgress || !total || !res.body || !res.body.getReader) return await res.blob();
    var reader = res.body.getReader();
    var chunks = [];
    var got = 0;
    while (true) {
      var r = await reader.read();
      if (r.done) break;
      chunks.push(r.value);
      got += r.value.length;
      onProgress(Math.min(99, Math.round(got / total * 100)));
    }
    return new Blob(chunks, { type: res.headers.get('content-type') || 'audio/mpeg' });
  }

  // Download once with data, keep inside SoundBoost
  async function saveSong(song, onProgress) {
    if (navigator.storage && navigator.storage.persist) {
      try { await navigator.storage.persist(); } catch (e) {}
    }
    var audio = await fetchBlob(song.url, onProgress);
    var cover = null;
    if (song.cover) { try { cover = await fetchBlob(song.cover); } catch (e) {} }
    var rec = {
      id: song.id, title: song.title, artist: song.artist, genre: song.genre || '',
      color: song.color || '#1ed760', audio: audio, cover: cover,
      size: audio.size, savedAt: Date.now()
    };
    await put(rec);
    if (onProgress) onProgress(100);
    return rec;
  }

  async function usage() {
    try { return await navigator.storage.estimate(); } catch (e) { return null; }
  }

  return { get: get, all: all, put: put, remove: remove, saveSong: saveSong, usage: usage };
})();
