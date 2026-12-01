/* ─────────────────────────────────────────────
   RentEase – app.js  (Cloud Sync Edition)
   ⬢ Primary:  JSONBlob.com  — zero setup, works instantly
   ⬢ Optional: Firebase RTDB — configure firebase-config.js
───────────────────────────────────────────── */


const TOTAL_ROOMS = 18;
const STORAGE_KEY = 'rentease_data';   // local offline cache key
const FB_PATH     = 'rentease/rooms';  // Firebase path (if used)

const emptyTenant = () => ({
  name: '', phone: '', aadhar: '',
  occupation: '', moveIn: '', rent: '',
  emergency: '', email: '', notes: '',
  addService: '', parking: 'none',
  rentHistory: []
});

// ── App state ──
let rooms = [];
let activeRoom = null;
let currentFilter = 'all';
let searchQuery = '';
let confirmCallback = null;

// ── Sync mode flags ──
let _fbReady    = false;  // Firebase connected
let _blobReady  = false;  // JSONBlob connected
let _ignoreNext = false;  // suppress echo of our own Firebase write

// ── Theme & PWA ──
const THEME_KEY = 'rentease_theme';
let _deferredInstallPrompt = null;

// ── DOM refs ──
const $grid       = document.getElementById('roomsGrid');
const $overlay    = document.getElementById('modalOverlay');
const $modal      = document.getElementById('modal');
const $form       = document.getElementById('tenantForm');
const $modalTitle = document.getElementById('modalTitle');
const $roomBadge  = document.getElementById('modalRoomBadge');
const $searchInput   = document.getElementById('searchInput');
const $roomJumpInput = document.getElementById('roomJumpInput');
const $toast      = document.getElementById('toast');
const $confirmOverlay = document.getElementById('confirmOverlay');
const $confirmMsg = document.getElementById('confirmMsg');

// ──────────────── INIT ────────────────

async function init() {
  SEC.printConsoleWarning();

  // PWA: register service worker + apply saved theme before anything renders
  registerServiceWorker();
  initTheme();

  // Step 1: Try Firebase (optional, requires firebase-config.js setup)
  const fbOk = initFirebase();

  // Step 2: Always init JSONBlob sync (works with zero setup)
  await initCloudSync(fbOk);

  // Step 3: If neither is ready yet, load from localStorage immediately
  if (!fbOk && !_blobReady) {
    await initFromLocalStorage();
  }

  bindEvents();
  initInstallBanner();

  // Pause polling when tab is hidden; resume when visible
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) CLOUDSYNC.stopPolling();
    else CLOUDSYNC.resumePolling();
  });
}

// ──────────────── MIGRATION LOGIC ────────────────

function _migrateRooms(roomList) {
  roomList.forEach((r, i) => {
    if (r.occupied && r.tenant) {
      if (!r.tenant.rentHistory) {
        r.tenant.rentHistory = [];
        // Convert legacy billStatus to a current month bill
        if (r.tenant.rent && r.tenant.billStatus) {
           const yyyyMm = new Date().toISOString().substring(0, 7);
           r.tenant.rentHistory.push({
             id: Date.now().toString() + '_' + i,
             month: yyyyMm,
             amount: Number(r.tenant.rent),
             status: r.tenant.billStatus === 'paid' ? 'paid' : 'pending'
           });
        }
      }
      delete r.tenant.billStatus;
    }
  });
  return roomList;
}

// ──────────────── JSONBLOB CLOUD SYNC ────────────────

async function initCloudSync(firebaseAlreadyReady) {
  // Firebase takes priority if configured — skip blob init
  if (firebaseAlreadyReady) return;

  try {
    const existingBlobId = await CLOUDSYNC.init(
      _onRemoteChange,   // called when another device changes data
      updateSyncUI       // called when connection state changes
    );

    if (existingBlobId) {
      // Returning device or shared URL — pull current data
      updateSyncUI('syncing');
      const data = await CLOUDSYNC.pull();
      if (data && Array.isArray(data.rooms)) {
        _applyRemoteRooms(data.rooms);
        _blobReady = true;
        CLOUDSYNC.resumePolling();
        updateSyncUI('live');
      } else {
        // Blob missing/expired — re-create it
        await _createNewBlob();
      }
    } else {
      // First ever launch — create a new cloud blob
      await initFromLocalStorage();   // load local data first
      await _createNewBlob();
    }
  } catch (e) {
    console.warn('[SYNC] initCloudSync error:', e);
    updateSyncUI('offline');
  }
}

async function _createNewBlob() {
  const blobId = await CLOUDSYNC.createBlob(rooms);
  if (blobId) {
    _blobReady = true;
    renderAll();
    // Automatically show share toast on first creation
    showToast('☁ Cloud sync active — tap "🔗 Share Link" to sync other devices!', 'success');
  }
}

// Called by CLOUDSYNC polling when a newer version arrives from another device
function _onRemoteChange(remoteRooms) {
  if (!SEC.validateRoomData(remoteRooms)) {
    console.warn('[SYNC] Remote data failed schema validation — ignored');
    return;
  }
  _applyRemoteRooms(remoteRooms);
  showToast('🔄 Dashboard updated from another device.', 'info');
  SEC.logAction('REMOTE_UPDATE', 'Data received from cloud');
}

function _applyRemoteRooms(remoteRooms) {
  rooms = _migrateRooms(remoteRooms);
  while (rooms.length < TOTAL_ROOMS) rooms.push({ occupied: false, tenant: emptyTenant() });
  rooms = rooms.slice(0, TOTAL_ROOMS);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  renderAll();
}

// ──────────────── FIREBASE (OPTIONAL) ────────────────

function initFirebase() {
  if (
    typeof FIREBASE_CONFIG === 'undefined' ||
    !FIREBASE_CONFIG.apiKey ||
    FIREBASE_CONFIG.apiKey === 'YOUR_API_KEY'
  ) return false;

  try {
    const _db      = firebase.initializeApp(FIREBASE_CONFIG);
    const _roomsRef = firebase.database().ref(FB_PATH);
    _fbReady = true;

    firebase.database().ref('.info/connected').on('value', snap =>
      updateSyncUI(snap.val() === true ? 'live' : 'offline')
    );

    updateSyncUI('syncing');
    _roomsRef.once('value').then(snap => {
      if (snap.val() === null) _seedFirebase(_roomsRef);
      _roomsRef.on('value', snapshot => {
        if (_ignoreNext) { _ignoreNext = false; return; }
        const raw = snapshot.val();
        if (!raw) return;
        const parsed = Array.isArray(raw)
          ? raw
          : Object.keys(raw).sort((a,b) => +a - +b).map(k => raw[k]);
        if (!SEC.validateRoomData(parsed)) return;
        _applyRemoteRooms(parsed);
      });
    }).catch(err => {
      console.warn('Firebase read failed:', err);
      updateSyncUI('offline');
      initFromLocalStorage();
    });
    return true;
  } catch (err) {
    console.warn('Firebase init failed:', err.message);
    return false;
  }
}

function _seedFirebase(ref) {
  const saved = localStorage.getItem(STORAGE_KEY);
  let data = _freshRooms();
  if (saved) { try { const p = JSON.parse(saved); if (SEC.validateRoomData(p)) data = p; } catch {} }
  data = _migrateRooms(data);
  _ignoreNext = true;
  ref.set(data);
}

// ──────────────── LOCAL STORAGE FALLBACK ────────────────

async function initFromLocalStorage() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) {
    let parsed;
    try { parsed = JSON.parse(saved); }
    catch {
      showToast('⚠ Local data corrupted. Resetting.', 'error');
      SEC.logAction('DATA_ERROR', 'JSON parse failed — reset');
      rooms = _freshRooms(); save(); renderAll(); return;
    }
    const intact = await SEC.checkIntegrity(saved);
    if (!intact) showToast('⚠ Data integrity mismatch!', 'error');
    rooms = SEC.validateRoomData(parsed) ? parsed : _freshRooms();
    rooms = _migrateRooms(rooms);
    while (rooms.length < TOTAL_ROOMS) rooms.push({ occupied: false, tenant: emptyTenant() });
    rooms = rooms.slice(0, TOTAL_ROOMS);
  } else {
    rooms = _freshRooms();
  }
  renderAll();
}

function _freshRooms() {
  return Array.from({ length: TOTAL_ROOMS }, () => ({ occupied: false, tenant: emptyTenant() }));
}

// ──────────────── PWA & SERVICE WORKER ────────────────

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('./sw.js')
    .then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) {
            showToast('🔄 App updated! Refresh to get the latest version.', 'info');
          }
        });
      });
    })
    .catch(err => console.warn('[SW] Registration failed:', err));
}

function initInstallBanner() {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    _deferredInstallPrompt = e;
    const banner = document.getElementById('installBanner');
    if (banner) banner.classList.remove('hidden');
  });
  window.addEventListener('appinstalled', () => {
    const banner = document.getElementById('installBanner');
    if (banner) banner.classList.add('hidden');
    _deferredInstallPrompt = null;
    showToast('✅ RentEase installed! Open from your home screen anytime.', 'success');
  });
}

// ──────────────── DARK MODE ────────────────

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || 'light';
  applyTheme(saved, false);
}

function applyTheme(theme, animate = true) {
  if (animate) document.documentElement.classList.add('theme-transitioning');
  document.documentElement.setAttribute('data-theme', theme);
  const btn = document.getElementById('themeToggleBtn');
  if (btn) btn.textContent = theme === 'dark' ? '☀️' : '🌙';
  const metaTheme = document.getElementById('themeColor');
  if (metaTheme) metaTheme.content = theme === 'dark' ? '#0f1117' : '#5a6acf';
  localStorage.setItem(THEME_KEY, theme);
  if (animate) setTimeout(() => document.documentElement.classList.remove('theme-transitioning'), 400);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// ──────────────── QR CODE ────────────────

function openQRModal(roomIdx) {
  const room    = rooms[roomIdx];
  if (!room) return;
  const label   = document.getElementById('qrRoomLabel');
  const img     = document.getElementById('qrCodeImg');
  const loader  = document.getElementById('qrLoader');
  const overlay = document.getElementById('qrOverlay');
  const copyBtn = document.getElementById('qrCopyBtn');

  const shareBase = CLOUDSYNC.getShareUrl() || `${location.origin}${location.pathname}`;
  const roomUrl   = `${shareBase}${shareBase.includes('?') ? '&' : '?'}room=${roomIdx + 1}`;

  label.textContent = `Room ${roomIdx + 1}${
    room.occupied && room.tenant.name ? ' – ' + room.tenant.name : ''
  }`;

  img.style.display  = 'none';
  loader.style.display = 'flex';
  loader.textContent = 'Generating QR…';

  img.onload  = () => { loader.style.display = 'none'; img.style.display = 'block'; };
  img.onerror = () => { loader.textContent = '❌ Could not generate QR. Check internet connection.'; };

  const dark = document.documentElement.getAttribute('data-theme') === 'dark';
  img.src = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(roomUrl)}&bgcolor=${dark ? '1e2130' : 'ffffff'}&color=${dark ? 'e4e8f5' : '1a2033'}&margin=12&format=png`;

  copyBtn.dataset.url = roomUrl;
  overlay.classList.add('open');
}

function closeQRModal() {
  document.getElementById('qrOverlay').classList.remove('open');
}

// ──────────────── BULK ACTIONS ────────────────



// ──────────────── PERSIST ────────────────

function save() {
  const json = JSON.stringify(rooms);

  // Firebase (if configured)
  if (_fbReady) {
    updateSyncUI('syncing');
    _ignoreNext = true;
    firebase.database().ref(FB_PATH).set(rooms)
      .then(()  => updateSyncUI('live'))
      .catch(() => updateSyncUI('offline'));
  }

  // JSONBlob (primary zero-setup sync)
  if (_blobReady) {
    CLOUDSYNC.push(rooms);
  }

  // Always cache locally
  localStorage.setItem(STORAGE_KEY, json);
  SEC.saveIntegrity(json);
}

// ──────────────── SYNC UI ────────────────

function updateSyncUI(state) {
  const pill = document.getElementById('syncPill');
  const txt  = document.getElementById('syncText');
  if (!pill || !txt) return;
  pill.className = 'sync-pill ' + state;
  const map = {
    live:    { text: '☁ Live',       title: 'Cloud synced — all devices are up to date' },
    syncing: { text: 'Syncing…',    title: 'Saving to cloud…' },
    offline: { text: '🟥 Offline',   title: 'No connection — changes queued, will sync when back online' },
    local:   { text: '💾 Local',    title: 'Running in local-only mode' },
  };
  const info = map[state] || map.local;
  txt.textContent = info.text;
  pill.title      = info.title;
}

// \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500 RENDER \u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500\u2500

function renderAll() {
  renderStats();
  renderGrid();
}

function renderStats() {
  const occupied = rooms.filter(r => r.occupied).length;
  const vacant   = TOTAL_ROOMS - occupied;

  let totalCollected = 0;
  let totalPending = 0;

  rooms.forEach(r => {
    if (r.occupied && r.tenant && r.tenant.rentHistory) {
      r.tenant.rentHistory.forEach(bill => {
        if (bill.status === 'paid') totalCollected += Number(bill.amount) || 0;
        if (bill.status === 'pending') totalPending += Number(bill.amount) || 0;
      });
    }
  });

  document.getElementById('occupiedCount').textContent = occupied;
  document.getElementById('vacantCount').textContent   = vacant;

  const fmt = (num) => Number(num).toLocaleString('en-IN');
  const elCollected = document.getElementById('totalCollected');
  if (elCollected) elCollected.textContent = fmt(totalCollected);

  const elPending = document.getElementById('totalPending');
  if (elPending) elPending.textContent = fmt(totalPending);
}

function roomMatchesFilter(room, idx) {
  if (currentFilter === 'occupied' && !room.occupied) return false;
  if (currentFilter === 'vacant'   && room.occupied)  return false;
  if (currentFilter === 'unpaid') {
     if (!room.occupied || !room.tenant.rentHistory) return false;
     const hasPending = room.tenant.rentHistory.some(b => b.status === 'pending');
     if (!hasPending) return false;
  }

  if (searchQuery) {
    const q      = searchQuery.toLowerCase();
    const name   = room.tenant.name.toLowerCase();
    const phone  = room.tenant.phone.toLowerCase();
    const occ    = room.tenant.occupation.toLowerCase();
    const email  = room.tenant.email.toLowerCase();
    const roomNo = String(idx + 1);                      // e.g. "5"
    const roomLabel = `room ${roomNo}`;                  // e.g. "room 5"
    if (
      !name.includes(q)  &&
      !phone.includes(q) &&
      !occ.includes(q)   &&
      !email.includes(q) &&
      !roomNo.includes(q) &&
      !roomLabel.includes(q)
    ) return false;
  }

  return true;
}

// ── Room-number jump / highlight ──
let highlightTimer = null;

function jumpToRoom(num) {
  const idx = num - 1;
  if (idx < 0 || idx >= TOTAL_ROOMS) {
    showToast(`Room number must be between 1 and ${TOTAL_ROOMS}.`, 'error');
    return;
  }

  // Reset filters/search so the room is visible
  currentFilter = 'all';
  searchQuery   = '';
  $searchInput.value = '';
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  document.querySelector('.filter-btn[data-filter="all"]').classList.add('active');
  renderGrid();

  // Find and highlight the card
  const card = $grid.querySelector(`.room-card[data-room="${idx}"]`);
  if (!card) return;

  // Clear previous highlight
  clearTimeout(highlightTimer);
  $grid.querySelectorAll('.room-card.highlighted').forEach(c => c.classList.remove('highlighted'));

  // Scroll into view then highlight
  card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  requestAnimationFrame(() => card.classList.add('highlighted'));

  highlightTimer = setTimeout(() => card.classList.remove('highlighted'), 2500);
}

function renderGrid() {
  if (searchQuery && searchQuery.trim()) {
    // ── SEARCH ACTIVE: show all rooms, light up matches ──
    _renderSearchHighlight();
  } else {
    // ── NO SEARCH: normal filter-based render ──
    _clearGuideMode();
    $grid.innerHTML = '';
    rooms.forEach((room, i) => {
      if (!roomMatchesFilter(room, i)) return;
      $grid.appendChild(buildCard(room, i));
    });

    if ($grid.children.length === 0) {
      const empty = document.createElement('div');
      empty.style.cssText = 'grid-column:1/-1;text-align:center;padding:4rem;color:var(--text-3);font-size:0.9rem;';
      empty.innerHTML = '🔍 No rooms match your filter.';
      $grid.appendChild(empty);
    }
  }
}

/* ── Check if a room matches the current search query (all fields + room number) ── */
function _roomMatchesSearch(room, idx) {
  const q = searchQuery.trim().toLowerCase();
  if (!q) return true;
  const name  = room.tenant.name.toLowerCase();
  const phone = room.tenant.phone.toLowerCase();
  const occ   = room.tenant.occupation.toLowerCase();
  const email = room.tenant.email.toLowerCase();
  const notes = room.tenant.notes.toLowerCase();
  const roomNo    = String(idx + 1);
  const roomLabel = `room ${roomNo}`;
  return (
    name.includes(q)  || phone.includes(q) ||
    occ.includes(q)   || email.includes(q) ||
    notes.includes(q) ||
    roomNo.includes(q) || roomLabel.includes(q)
  );
}

/* ── Show all 18 rooms; spotlight matching rooms with light indicator ── */
function _renderSearchHighlight() {
  // Activate dim overlay
  const overlay = document.getElementById('guideOverlay');
  if (overlay) overlay.classList.add('active');
  $grid.classList.add('guide-mode');
  $grid.innerHTML = '';

  let firstMatch  = null;
  let matchCount  = 0;

  rooms.forEach((room, i) => {
    const card    = buildCard(room, i);
    const isMatch = _roomMatchesSearch(room, i);

    if (isMatch) {
      matchCount++;
      card.classList.add('spotlight');

      // ── Inject the specific light indicator ──
      const ind = document.createElement('div');
      ind.className = 'room-indicator';
      ind.innerHTML = `
        <span class="ind-lamp"></span>
        <span class="ind-text">Room ${i + 1} &nbsp;·&nbsp; Found</span>
        <span class="ind-pulse-ring"></span>
      `;
      card.prepend(ind);

      if (!firstMatch) firstMatch = card;
    } else {
      card.classList.add('dimmed');
    }

    $grid.appendChild(card);
  });

  // No matches at all → fall back to normal
  if (matchCount === 0) {
    _clearGuideMode();
    $grid.innerHTML = '';
    const empty = document.createElement('div');
    empty.style.cssText = 'grid-column:1/-1;text-align:center;padding:4rem;color:var(--text-3);font-size:0.9rem;';
    empty.innerHTML = '🔍 No rooms match your search.';
    $grid.appendChild(empty);
    return;
  }

  // Auto-scroll to first matched room
  if (firstMatch) {
    requestAnimationFrame(() =>
      firstMatch.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
  }
}

/* ── Remove guide / search-highlight mode ── */
function _clearGuideMode() {
  const overlay = document.getElementById('guideOverlay');
  if (overlay) overlay.classList.remove('active');
  $grid.classList.remove('guide-mode');
}

function buildCard(room, i) {
  const card = document.createElement('div');
  card.className = `room-card ${room.occupied ? 'occupied' : 'vacant'}`;
  card.dataset.room = i;

  const t = room.tenant;

  card.innerHTML = `
    <div class="card-head">
      <span class="room-num${searchQuery ? ' search-match' : ''}">
        Room ${i + 1}
      </span>
      <span class="occ-badge ${room.occupied ? 'occupied' : 'vacant'}">
        ${room.occupied ? '🔑 Occupied' : '🚪 Vacant'}
      </span>
    </div>

    ${room.occupied
      ? `<div class="tenant-name" title="${escHtml(t.name)}">${escHtml(t.name)}</div>`
      : `<div class="vacant-placeholder">Click to add a tenant</div>`
    }

    ${room.occupied ? (() => {
      const pendingBills = t.rentHistory ? t.rentHistory.filter(b => b.status === 'pending') : [];
      const pendingTotal = pendingBills.reduce((sum, b) => sum + Number(b.amount), 0);
      
      let billingSection = '';
      if (pendingBills.length > 0) {
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const formattedMonths = pendingBills.map(b => {
          const parts = b.month.split('-');
          if (parts.length === 2) {
             const mIdx = parseInt(parts[1], 10) - 1;
             return `${monthNames[mIdx]} ${parts[0]}`;
          }
          return b.month;
        }).join(', ');
        
        const waMsg = encodeURIComponent(`Hi ${t.name},\nThis is a gentle reminder that your rent of ₹${pendingTotal.toLocaleString('en-IN')} for the month(s) of ${formattedMonths} is pending. Please pay at your earliest convenience.`);
        const waLink = `https://wa.me/91${t.phone}?text=${waMsg}`;
        billingSection = `
          <div class="pending-alert">
             <span class="pending-badge">⚠️ ₹${pendingTotal.toLocaleString('en-IN')} Due</span>
             ${t.phone ? `<a href="${waLink}" target="_blank" class="wa-btn" title="Send WhatsApp Reminder">💬 Remind</a>` : ''}
          </div>
        `;
      } else {
        billingSection = `
          <div class="paid-alert">
             <span class="paid-badge">✅ All Dues Clear</span>
          </div>
        `;
      }

      return `
    <div class="card-meta">
      ${t.phone ? `<div class="meta-row"><span class="meta-icon">📞</span><span class="meta-val">${escHtml(t.phone)}</span></div>` : ''}
      ${t.occupation ? `<div class="meta-row"><span class="meta-icon">💼</span><span class="meta-val">${escHtml(t.occupation)}</span></div>` : ''}
      ${t.moveIn ? `<div class="meta-row"><span class="meta-icon">📅</span><span class="meta-val">Since ${formatDate(t.moveIn)}</span></div>` : ''}
    </div>

    ${billingSection}

    ${t.moveIn ? (() => {
      const dur = getTenancyDuration(t.moveIn);
      return `
      <div class="duration-bar">
        <div class="duration-label">
          <span class="dur-icon">⏱</span>
          <span class="dur-title">Tenancy Duration</span>
        </div>
        <div class="dur-value">${dur.text}</div>
        <div class="dur-track"><div class="dur-fill ${dur.fillClass}" style="width:${dur.pct}%"></div></div>
        <div class="dur-sub">${dur.days} day${dur.days !== 1 ? 's' : ''} total</div>
      </div>`;
    })() : ''}`;
    })() : ''}

    <div class="card-footer">
      ${room.occupied
        ? `<div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
             ${t.rent ? `<span class="rent-chip">Base Rent: ₹${Number(t.rent).toLocaleString()}/mo</span>` : ''}
             <div style="display:flex;align-items:center;gap:.4rem;">
               <button class="qr-icon-btn" data-action="showQR" data-room="${i}" title="QR code for this room">📱</button>
               <button class="edit-btn" data-action="edit" data-room="${i}">✏️ Manage</button>
             </div>
           </div>`
        : `<div style="display:flex;align-items:center;justify-content:space-between;width:100%;">
             <button class="qr-icon-btn" data-action="showQR" data-room="${i}" title="QR code">📱</button>
             <button class="edit-btn" data-action="edit" data-room="${i}">➕ Add Tenant</button>
           </div>`
      }
    </div>
  `;

  return card;
}

// ──────────────── MODAL ────────────────

function openModal(roomIdx) {
  activeRoom = roomIdx;
  const room = rooms[roomIdx];
  const t    = room.tenant;

  $roomBadge.textContent  = `Room ${roomIdx + 1}`;
  $modalTitle.textContent = room.occupied ? 'Edit Tenant' : 'Add Tenant';

  // Populate form
  document.getElementById('fName').value       = t.name;
  document.getElementById('fPhone').value      = t.phone;
  document.getElementById('fAadhar').value     = t.aadhar;
  document.getElementById('fOccupation').value = t.occupation;
  document.getElementById('fMoveIn').value     = t.moveIn;
  document.getElementById('fRent').value       = t.rent;
  document.getElementById('fEmergency').value  = t.emergency;
  document.getElementById('fEmail').value      = t.email;
  document.getElementById('fNotes').value      = t.notes;

  const bs = document.getElementById('billingSection');
  if (room.occupied) {
    bs.style.display = 'flex';
    renderBillingList();
  } else {
    bs.style.display = 'none';
  }

  $overlay.classList.add('open');
  document.getElementById('fName').focus();
}

function renderBillingList() {
  const room = rooms[activeRoom];
  const list = document.getElementById('billingList');
  if (!room.tenant.rentHistory || room.tenant.rentHistory.length === 0) {
    list.innerHTML = '<div style="font-size:0.8rem;color:var(--text-3);padding:0.5rem 0;">No bills generated yet.</div>';
    return;
  }
  
  const sorted = [...room.tenant.rentHistory].sort((a,b) => b.month.localeCompare(a.month));
  list.innerHTML = sorted.map(bill => `
    <div class="bill-item ${bill.status}">
      <div>
         <strong>${bill.month}</strong> - ₹${Number(bill.amount).toLocaleString('en-IN')}
      </div>
      <div class="bill-item-actions">
        ${bill.status === 'pending' 
           ? `<button type="button" class="bill-action-btn" onclick="markBillPaid('${bill.id}')">Mark Paid</button>`
           : `<button type="button" class="bill-action-btn" onclick="markBillPending('${bill.id}')">Undo</button>`
        }
        <button type="button" class="bill-action-btn" onclick="deleteBill('${bill.id}')">🗑️</button>
      </div>
    </div>
  `).join('');
}

window.markBillPaid = (id) => {
  const room = rooms[activeRoom];
  const bill = room.tenant.rentHistory.find(b => b.id === id);
  if (bill) bill.status = 'paid';
  save(); renderAll(); renderBillingList();
};

window.markBillPending = (id) => {
  const room = rooms[activeRoom];
  const bill = room.tenant.rentHistory.find(b => b.id === id);
  if (bill) bill.status = 'pending';
  save(); renderAll(); renderBillingList();
};

window.deleteBill = (id) => {
  const room = rooms[activeRoom];
  room.tenant.rentHistory = room.tenant.rentHistory.filter(b => b.id !== id);
  save(); renderAll(); renderBillingList();
};

function closeModal() {
  $overlay.classList.remove('open');
  activeRoom = null;
}

// ──────────────── SAVE ────────────────

function saveTenant(e) {
  e.preventDefault();

  // ── Collect raw values ──
  const raw = {
    name:       document.getElementById('fName').value,
    phone:      document.getElementById('fPhone').value,
    aadhar:     document.getElementById('fAadhar').value,
    occupation: document.getElementById('fOccupation').value,
    moveIn:     document.getElementById('fMoveIn').value,
    rent:       document.getElementById('fRent').value,
    emergency:  document.getElementById('fEmergency').value,
    email:      document.getElementById('fEmail').value,
    notes:      document.getElementById('fNotes').value,
  };

  // ── Validate required fields ──
  let valid = true;

  const setErr = (id, msg) => {
    const el = document.getElementById(id);
    if (el) { el.textContent = msg; el.style.display = msg ? 'block' : 'none'; }
    if (msg) valid = false;
  };

  // Clear previous errors
  ['errName','errPhone','errAadhar','errMoveIn','errRent','errEmail'].forEach(id => setErr(id, ''));

  setErr('errName', SEC.validateField('name', raw.name) || '');
  setErr('errPhone', SEC.validateField('phone', raw.phone) || '');
  if (raw.aadhar.trim()) setErr('errAadhar', SEC.validateField('aadhar', raw.aadhar) || '');
  
  if (!raw.moveIn) {
    setErr('errMoveIn', 'Move-in date is required.');
  } else if (new Date(raw.moveIn) > new Date()) {
    setErr('errMoveIn', 'Move-in date cannot be in the future.');
  }

  setErr('errRent', SEC.validateField('rent', raw.rent) || '');
  if (raw.email.trim()) setErr('errEmail', SEC.validateField('email', raw.email) || '');

  if (!valid) {
    showToast('Please fix the highlighted errors.', 'error');
    return;
  }

  const action = rooms[activeRoom].occupied ? 'EDIT_TENANT' : 'ADD_TENANT';
  const existingHistory = rooms[activeRoom].occupied ? (rooms[activeRoom].tenant.rentHistory || []) : [];

  rooms[activeRoom] = {
    occupied: true,
    tenant: {
      name:       SEC.sanitise(raw.name, 60),
      phone:      SEC.sanitise(raw.phone.replace(/[\s\-+()]/g,''), 15),
      aadhar:     SEC.sanitise(raw.aadhar.replace(/\s/g,''), 12),
      occupation: SEC.sanitise(raw.occupation, 80),
      moveIn:     raw.moveIn,
      rent:       SEC.sanitise(raw.rent, 10),
      emergency:  SEC.sanitise(raw.emergency, 15),
      email:      SEC.sanitise(raw.email, 120),
      notes:      SEC.sanitise(raw.notes, 500),
      rentHistory: existingHistory,
    }
  };

  save();
  SEC.logAction(action, `Room ${activeRoom + 1} — ${rooms[activeRoom].tenant.name}`);
  renderAll();
  closeModal();
  showToast(`✅ Tenant info saved for Room ${activeRoom + 1}`, 'success');
}

// ──────────────── CLEAR ROOM ────────────────

function confirmClearRoom() {
  if (activeRoom === null) return;
  const roomNum = activeRoom + 1;
  openConfirm(
    `Remove tenant from Room ${roomNum}? This will clear all tenant data.`,
    () => {
      SEC.logAction('REMOVE_TENANT', `Room ${roomNum} cleared`);
      rooms[activeRoom] = { occupied: false, tenant: emptyTenant() };
      save();
      renderAll();
      closeModal();
      showToast(`Room ${roomNum} is now vacant.`, 'info');
    }
  );
}

// ──────────────── CONFIRM ────────────────

function openConfirm(msg, cb) {
  $confirmMsg.textContent = msg;
  confirmCallback = cb;
  $confirmOverlay.classList.add('open');
}

function closeConfirm() {
  $confirmOverlay.classList.remove('open');
  confirmCallback = null;
}

// ──────────────── TOAST ────────────────

let toastTimer = null;
function showToast(msg, type = 'info') {
  $toast.textContent = msg;
  $toast.className = `toast show ${type}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $toast.classList.remove('show'), 3000);
}

// ──────────────── EVENTS ────────────────


function bindEvents() {

  // ── Share sync link button ──
  const $shareBtn = document.getElementById('shareBtn');
  if ($shareBtn) {
    $shareBtn.addEventListener('click', async () => {
      const url = CLOUDSYNC.getShareUrl();
      if (!url) {
        showToast('⚠️ Sync not ready yet. Please wait a moment.', 'error');
        return;
      }
      try {
        await navigator.clipboard.writeText(url);
        showToast('🔗 Share link copied! Paste it in any browser to sync.', 'success');
      } catch {
        // Fallback: show the URL
        prompt('Copy this sync link:', url);
      }
    });
  }

  // Grid click delegation
  $grid.addEventListener('click', e => {
    const card = e.target.closest('.room-card');
    if (!card) return;
    const roomIdx = parseInt(card.dataset.room, 10);

    const action = e.target.closest('[data-action]')?.dataset.action;

    if (action === 'showQR') {
      e.stopPropagation();
      openQRModal(roomIdx);
    } else if (action === 'edit' || !action) {
      openModal(roomIdx);
    }
  });

  // Modal close
  document.getElementById('modalClose').addEventListener('click', closeModal);
  $overlay.addEventListener('click', e => { if (e.target === $overlay) closeModal(); });

  // Form submit
  $form.addEventListener('submit', saveTenant);

  // Clear room
  document.getElementById('clearTenantBtn').addEventListener('click', confirmClearRoom);

  // Add individual bill
  const $genBtn = document.getElementById('generateBillBtn');
  if ($genBtn) {
    $genBtn.addEventListener('click', () => {
      const room = rooms[activeRoom];
      if (!room.occupied) return;
      const yyyyMm = new Date().toISOString().substring(0, 7);
      const amount = room.tenant.rent ? Number(room.tenant.rent) : 0;
      if (!room.tenant.rentHistory) room.tenant.rentHistory = [];
      room.tenant.rentHistory.push({
        id: Date.now().toString(),
        month: yyyyMm,
        amount,
        status: 'pending'
      });
      save(); renderAll(); renderBillingList();
      showToast('📄 Bill added.', 'success');
    });
  }

  // Confirm dialog
  document.getElementById('confirmYes').addEventListener('click', () => {
    if (confirmCallback) confirmCallback();
    closeConfirm();
  });
  document.getElementById('confirmNo').addEventListener('click', closeConfirm);
  $confirmOverlay.addEventListener('click', e => { if (e.target === $confirmOverlay) closeConfirm(); });

  // Keyword search
  $searchInput.addEventListener('input', e => {
    searchQuery = e.target.value.trim();
    renderGrid();
  });

  // Room-number jump — trigger on Enter or when value is valid
  $roomJumpInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      const val = parseInt($roomJumpInput.value, 10);
      if (!isNaN(val)) { jumpToRoom(val); $roomJumpInput.blur(); }
    }
  });
  $roomJumpInput.addEventListener('change', e => {
    const val = parseInt(e.target.value, 10);
    if (!isNaN(val) && val >= 1 && val <= TOTAL_ROOMS) jumpToRoom(val);
  });

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderGrid();
    });
  });

  // Dark mode toggle
  const $themeBtn = document.getElementById('themeToggleBtn');
  if ($themeBtn) $themeBtn.addEventListener('click', toggleTheme);

  // Bulk generate bills
  const $genAllBtn = document.getElementById('generateAllBillsBtn');
  if ($genAllBtn) {
    $genAllBtn.addEventListener('click', () => {
      openConfirm("Generate a new bill for the current month for all occupied rooms?", () => {
        let count = 0;
        const yyyyMm = new Date().toISOString().substring(0, 7);
        rooms.forEach((r, i) => {
          if (r.occupied) {
            if (!r.tenant.rentHistory) r.tenant.rentHistory = [];
            r.tenant.rentHistory.push({
              id: Date.now().toString() + '_' + i,
              month: yyyyMm,
              amount: r.tenant.rent ? Number(r.tenant.rent) : 0,
              status: 'pending'
            });
            count++;
          }
        });
        save(); renderAll();
        showToast(`✅ Generated ${count} new bills.`, 'success');
      });
    });
  }

  // PWA install banner
  const $installYes = document.getElementById('installYesBtn');
  const $installNo  = document.getElementById('installNoBtn');
  if ($installYes) {
    $installYes.addEventListener('click', async () => {
      if (!_deferredInstallPrompt) return;
      _deferredInstallPrompt.prompt();
      const { outcome } = await _deferredInstallPrompt.userChoice;
      if (outcome === 'accepted') {
        document.getElementById('installBanner').classList.add('hidden');
      }
      _deferredInstallPrompt = null;
    });
  }
  if ($installNo) {
    $installNo.addEventListener('click', () => {
      document.getElementById('installBanner').classList.add('hidden');
    });
  }

  // QR modal
  const $qrClose = document.getElementById('qrClose');
  if ($qrClose) $qrClose.addEventListener('click', closeQRModal);
  const $qrOverlay = document.getElementById('qrOverlay');
  if ($qrOverlay) $qrOverlay.addEventListener('click', e => { if (e.target === $qrOverlay) closeQRModal(); });
  const $qrCopyBtn = document.getElementById('qrCopyBtn');
  if ($qrCopyBtn) {
    $qrCopyBtn.addEventListener('click', async () => {
      const url = $qrCopyBtn.dataset.url || '';
      try {
        await navigator.clipboard.writeText(url);
        showToast('📋 Room link copied to clipboard!', 'success');
      } catch {
        prompt('Copy this link:', url);
      }
    });
  }

  // Keyboard: Escape closes modals
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      if (document.getElementById('qrOverlay').classList.contains('open')) closeQRModal();
      else if ($confirmOverlay.classList.contains('open')) closeConfirm();
      else if ($overlay.classList.contains('open')) closeModal();
    }
  });
}

function escHtml(str) {
  // Covers all 5 dangerous characters — prevents XSS via innerHTML
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
}

function formatDate(str) {
  if (!str) return '';
  const d = new Date(str);
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Returns how long a tenant has occupied the room.
 * @param {string} moveInStr  – ISO date string (YYYY-MM-DD)
 * @returns {{ text, days, pct }}
 *   text – human-friendly string  e.g. "2 yrs 4 mo 12 days"
 *   days – total elapsed days
 *   pct  – 0-100 fill for the progress bar (caps at 3 years = 100%)
 */
function getTenancyDuration(moveInStr) {
  if (!moveInStr) return { text: '—', days: 0, pct: 0 };

  const start = new Date(moveInStr);
  const now   = new Date();

  if (start > now) return { text: 'Future date', days: 0, pct: 0 };

  const totalMs  = now - start;
  const totalDays = Math.floor(totalMs / 864e5);

  let years  = 0, months = 0, days = 0;
  const cur  = new Date(start);

  // Count full years
  while (true) {
    const next = new Date(cur);
    next.setFullYear(next.getFullYear() + 1);
    if (next > now) break;
    years++;
    cur.setFullYear(cur.getFullYear() + 1);
  }
  // Count full months
  while (true) {
    const next = new Date(cur);
    next.setMonth(next.getMonth() + 1);
    if (next > now) break;
    months++;
    cur.setMonth(cur.getMonth() + 1);
  }
  // Remaining days
  days = Math.floor((now - cur) / 864e5);

  const parts = [];
  if (years)  parts.push(`${years} yr${years  !== 1 ? 's' : ''}`);
  if (months) parts.push(`${months} mo`);
  if (days || parts.length === 0) parts.push(`${days} day${days !== 1 ? 's' : ''}`);

  const text = parts.join(' ');

  // Progress bar: 0 → 0 days, 100 → 3 years (1095 days)
  const pct = Math.min(100, Math.round((totalDays / 1095) * 100));

  // Colour tier
  let fillClass = 'fresh';
  if (totalDays >= 730)      fillClass = 'long';      // 2+ years
  else if (totalDays >= 365) fillClass = 'veteran';   // 1–2 years
  else if (totalDays >= 90)  fillClass = 'settling';  // 3–12 months

  return { text, days: totalDays, pct, fillClass };
}

// ── Boot ──
init();

// Auto-refresh duration counters every 60 seconds
setInterval(renderGrid, 60_000);
