/**
 * RentEase – sync.js
 * ─────────────────────────────────────────────────────────────
 * Zero-setup cloud sync. No account. No API key. Completely free.
 *
 * PRIMARY:  restful-api.dev  (free open API for testing)
 *           https://api.restful-api.dev/objects
 *
 * How it works:
 *   1. On first open, creates a cloud object and stores its ID in localStorage.
 *   2. Polls every 8 seconds — any change from another device triggers a
 *      full re-render with a toast notification.
 *   3. The "Share Link" button copies a URL with the object ID in the hash.
 *      Anyone who opens that URL joins the same live session.
 * ─────────────────────────────────────────────────────────────
 */

const CLOUDSYNC = (() => {

  const API_URL = 'https://api.restful-api.dev/objects';

  /* ── Storage keys ── */
  const BLOB_KEY   = 'rentease_blob_id';

  /* ── Polling interval ── */
  const POLL_MS = 8000;

  /* ── Internal state ── */
  let _blobId   = null;
  let _version  = 0;      // version counter for change detection
  let _pollTimer = null;
  let _isBusy   = false;
  let _onRemote = null;   // fn(rooms[])
  let _onStatus = null;   // fn('live'|'syncing'|'offline')

  /* ═══════════════════════════ PUBLIC API ═══════════════════════════ */

  async function init(onRemoteChange, onStatusChange) {
    _onRemote = onRemoteChange;
    _onStatus = onStatusChange;

    _status('syncing');

    // URL hash takes priority (someone opened a shared link)
    const urlId = _readHashId();
    if (urlId) {
      _blobId  = urlId;
      localStorage.setItem(BLOB_KEY, _blobId);
      history.replaceState(null, '', location.pathname + location.search);
    } else {
      _blobId  = localStorage.getItem(BLOB_KEY);
    }

    return _blobId || null;
  }

  async function createBlob(rooms) {
    _status('syncing');

    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'RentEaseSync',
          data: { version: 1, ts: Date.now(), rooms }
        }),
      });
      if (!res.ok) throw new Error(`Create HTTP ${res.status}`);
      const data = await res.json();
      
      if (data && data.id) {
        _blobId = data.id;
        _version = 1;
        localStorage.setItem(BLOB_KEY, _blobId);
        _status('live');
        _startPolling();
        return _blobId;
      }
    } catch (e) {
      console.warn('[SYNC] Create failed:', e.message);
    }

    _status('offline');
    return null;
  }

  async function push(rooms) {
    if (!_blobId || _isBusy) return false;
    _isBusy = true;
    _status('syncing');
    _version++;
    
    try {
      const res = await fetch(`${API_URL}/${_blobId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'RentEaseSync',
          data: { version: _version, ts: Date.now(), rooms }
        }),
      });
      
      _isBusy = false;
      const ok = res.ok;
      _status(ok ? 'live' : 'offline');
      return ok;
    } catch (e) {
      console.warn('[SYNC] Update failed:', e.message);
      _isBusy = false;
      _status('offline');
      return false;
    }
  }

  async function pull() {
    if (!_blobId) return null;
    try {
      const res = await fetch(`${API_URL}/${_blobId}`);
      if (!res.ok) throw new Error(`Read HTTP ${res.status}`);
      const response = await res.json();
      return response.data || null;
    } catch (e) {
      console.warn('[SYNC] Read failed:', e.message);
      return null;
    }
  }

  function getShareUrl() {
    if (!_blobId) return null;
    return `${location.origin}${location.pathname}#sync=${_blobId}`;
  }

  function getBlobId() { return _blobId; }
  function isReady()   { return !!_blobId; }

  function stopPolling()   { clearInterval(_pollTimer); }
  function resumePolling() { if (_blobId) _startPolling(); }


  /* ═════════════════════════ INTERNALS ═════════════════════════ */

  function _status(state) {
    if (_onStatus) _onStatus(state);
  }

  function _readHashId() {
    const raw = location.hash.replace(/^#/, '');
    const params = new URLSearchParams(raw);
    const id = params.get('sync');
    return id && id.length > 3 ? id : null;
  }

  function _startPolling() {
    clearInterval(_pollTimer);
    _pollTimer = setInterval(_doPoll, POLL_MS);
  }

  async function _doPoll() {
    if (_isBusy) return;
    const data = await pull();
    if (!data) { _status('offline'); return; }
    _status('live');

    if (typeof data.version === 'number' && data.version > _version) {
      _version = data.version;
      if (_onRemote && Array.isArray(data.rooms)) {
        _onRemote(data.rooms);
      }
    }
  }

  /* ══════════════════════ EXPORT ══════════════════════ */
  return {
    init, createBlob, push, pull,
    getShareUrl, getBlobId, isReady,
    stopPolling, resumePolling,
  };
})();
