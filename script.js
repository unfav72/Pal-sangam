/* =============================================
   பால் சங்க விவசாயி வருகை பதிவேடு - script.js
   ============================================= */

// ============================================================
// SECTION 1: INITIAL DATA & STATE
// ============================================================

// Sample Tamil farmer data
const SAMPLE_FARMERS = [
  { id: 'F001', name: 'முருகேசன் பாண்டியன்',  phone: '9876543210', village: 'மேலப்பட்டி' },
  { id: 'F002', name: 'செல்வராஜ் கிருஷ்ணன்',  phone: '9865321470', village: 'கீழப்பட்டி' },
  { id: 'F003', name: 'ஆண்டிசாமி வேலுசாமி',   phone: '9754123680', village: 'மேலப்பட்டி' },
  { id: 'F004', name: 'கண்ணன் தமிழ்வேல்',      phone: '9943210876', village: 'நாஞ்சில்நாடு' },
  { id: 'F005', name: 'பொன்னுசாமி ராஜன்',      phone: '9786543210', village: 'பெரியகுளம்' },
  { id: 'F006', name: 'இளங்கோவன் சுந்தரம்',    phone: '9654321098', village: 'கீழப்பட்டி' },
  { id: 'F007', name: 'துரைராஜ் நாடார்',        phone: '9543210987', village: 'ஆழ்வார்குறிச்சி' },
  { id: 'F008', name: 'சுப்பிரமணியன் பிள்ளை',  phone: '9432109876', village: 'நாஞ்சில்நாடு' },
  { id: 'F009', name: 'மாரிமுத்து வேல்',        phone: '9321098765', village: 'மேலப்பட்டி' },
  { id: 'F010', name: 'பழனிசாமி கோவிந்தன்',    phone: '9210987654', village: 'பெரியகுளம்' },
  { id: 'F011', name: 'ரமேஷ் குமார்',           phone: '9109876543', village: 'கீழப்பட்டி' },
  { id: 'F012', name: 'தனபாலன் நடராஜன்',       phone: '8998765432', village: 'ஆழ்வார்குறிச்சி' },
];

// Status maps
const STATUS_LABEL = { present: 'வந்தார்', absent: 'வரவில்லை', late: 'தாமதம்', '': 'பதிவு இல்லை' };
const SESSION_LABEL = { morning: 'காலை', evening: 'மாலை' };
const STATUS_CLASS  = { present: 'badge-present', absent: 'badge-absent', late: 'badge-late', '': 'badge-none' };

// ============================================================
// SECTION 2: LOCALSTORAGE HELPERS
// ============================================================

const LS = {
  get: (k, def = null) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

function getFarmers()    { return LS.get('pal_farmers', []); }
function saveFarmers(f)  { LS.set('pal_farmers', f); }
function getAttendance() { return LS.get('pal_attendance', {}); }
function saveAttendance(a){ LS.set('pal_attendance', a); }
function getSMSLog()     { return LS.get('pal_sms_log', []); }
function saveSMSLog(s)   { LS.set('pal_sms_log', s); }
function getSettings()   { return LS.get('pal_settings', { morningCutoff:'07:00', eveningCutoff:'18:00', autoSMS:true, societyName:'ஆதி பால் உற்பத்தியாளர் கூட்டுறவு சங்கம்', societyVillage:'மேலப்பட்டி', societyPhone:'9876543210' }); }
function saveSettings(s) { LS.set('pal_settings', s); }

// Attendance key: "YYYY-MM-DD_session_farmerID"
function attKey(date, session, fid) { return `${date}_${session}_${fid}`; }
function getAttStatus(date, session, fid) { return getAttendance()[attKey(date, session, fid)] || ''; }
function setAttStatus(date, session, fid, status) {
  const a = getAttendance();
  a[attKey(date, session, fid)] = status;
  saveAttendance(a);
}

// ============================================================
// SECTION 3: UTILITY FUNCTIONS
// ============================================================

function todayStr() { return new Date().toISOString().slice(0,10); }
function formatDate(d) {
  if (!d) return '-';
  const dt = new Date(d + 'T00:00:00');
  return dt.toLocaleDateString('ta-IN', { year:'numeric', month:'long', day:'numeric' });
}
function nowTimeStr() {
  const n = new Date();
  return String(n.getHours()).padStart(2,'0') + ':' + String(n.getMinutes()).padStart(2,'0');
}
function initials(name) {
  if (!name) return '?';
  const parts = name.trim().split(' ');
  return parts.length >= 2 ? (parts[0][0] + parts[1][0]).toUpperCase() : parts[0][0].toUpperCase();
}
function currentSession() {
  const h = new Date().getHours();
  return h < 12 ? 'morning' : 'evening';
}

// Toast notification
function showToast(msg, type = 'success') {
  const t = document.getElementById('appToast');
  const b = document.getElementById('toastBody');
  t.className = `toast align-items-center border-0 text-white bg-${type}`;
  b.textContent = msg;
  const bt = new bootstrap.Toast(t, { delay: 3000 });
  bt.show();
}

// ============================================================
// SECTION 4: CLOCK & SESSION
// ============================================================

function startClock() {
  function tick() {
    const now = new Date();
    const h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
    const ampm = h >= 12 ? 'மாலை' : 'காலை';
    const hh = h % 12 || 12;
    document.getElementById('liveClock').textContent =
      `${String(hh).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')} ${ampm}`;
    // Update session badge
    const ses = currentSession();
    document.getElementById('currentSessionText').textContent = ses === 'morning' ? 'காலை அமர்வு' : 'மாலை அமர்வு';
    const icon = document.querySelector('#currentSessionBadge i');
    if (icon) icon.className = ses === 'morning' ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  }
  tick();
  setInterval(tick, 1000);
}

// ============================================================
// SECTION 5: PAGE NAVIGATION
// ============================================================

function initNav() {
  document.querySelectorAll('.nav-link[data-page]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const page = link.dataset.page;
      navigateTo(page);
      // Close sidebar on mobile
      if (window.innerWidth < 992) closeSidebar();
    });
  });
}

function navigateTo(page) {
  document.querySelectorAll('.nav-link[data-page]').forEach(l => l.classList.remove('active'));
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const link = document.querySelector(`.nav-link[data-page="${page}"]`);
  const pg   = document.getElementById(`page-${page}`);
  if (link) link.classList.add('active');
  if (pg) pg.classList.add('active');
  // Refresh page-specific content
  if (page === 'dashboard')  renderDashboard();
  if (page === 'attendance') renderAttendancePage();
  if (page === 'farmers')    renderFarmersPage();
  if (page === 'history')    renderHistoryPage();
  if (page === 'reports')    refreshReportSelects();
  if (page === 'sms')        renderSMSPage();
  if (page === 'settings')   renderSettingsPage();
}

// ============================================================
// SECTION 6: SIDEBAR (MOBILE)
// ============================================================

function initSidebar() {
  document.getElementById('sidebarToggleBtn').addEventListener('click', () => {
    const s = document.getElementById('sidebar');
    s.classList.toggle('open');
    document.getElementById('sidebarOverlay').classList.toggle('active');
  });
  document.getElementById('sidebarOverlay').addEventListener('click', closeSidebar);
}
function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');
}

// ============================================================
// SECTION 7: DARK MODE
// ============================================================

function initDarkMode() {
  const isDark = LS.get('pal_dark', false);
  if (isDark) document.body.classList.add('dark-mode');
  document.getElementById('darkModeToggle').addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    LS.set('pal_dark', document.body.classList.contains('dark-mode'));
    const icon = document.querySelector('#darkModeToggle i');
    icon.className = document.body.classList.contains('dark-mode') ? 'bi bi-sun-fill' : 'bi bi-moon-stars-fill';
  });
}

// ============================================================
// SECTION 8: DASHBOARD
// ============================================================

function renderDashboard() {
  const farmers   = getFarmers();
  const today     = todayStr();
  const att       = getAttendance();

  // Date display
  document.getElementById('dashDate').textContent = formatDate(today);
  document.getElementById('sumDate').textContent  = formatDate(today);

  // Count stats
  let morningPresent = 0, eveningPresent = 0, absentCount = 0, lateCount = 0;
  const absentFarmers = [], lateFarmers = [];

  farmers.forEach(f => {
    const ms = getAttStatus(today, 'morning', f.id);
    const es = getAttStatus(today, 'evening', f.id);
    if (ms === 'present') morningPresent++;
    if (es === 'present') eveningPresent++;
    if (ms === 'late' || es === 'late') { lateCount++; lateFarmers.push({ ...f, session: ms === 'late' ? 'morning' : 'evening' }); }
    if (ms === 'absent' || es === 'absent' || (ms === '' && es === '')) {
      if (ms === 'absent' || es === 'absent') { absentCount++; absentFarmers.push(f); }
    }
  });

  document.getElementById('statTotal').textContent          = farmers.length;
  document.getElementById('statMorningPresent').textContent = morningPresent;
  document.getElementById('statEveningPresent').textContent = eveningPresent;
  document.getElementById('statAbsent').textContent         = absentCount;
  document.getElementById('sumMorning').textContent         = `${morningPresent} / ${farmers.length}`;
  document.getElementById('sumEvening').textContent         = `${eveningPresent} / ${farmers.length}`;
  document.getElementById('sumLate').textContent            = lateCount;
  document.getElementById('sumAbsent').textContent          = absentCount;

  // Attendance percentage gauge
  const totalPossible = farmers.length * 2;
  const totalPresent  = morningPresent + eveningPresent;
  const pct = totalPossible > 0 ? Math.round((totalPresent / totalPossible) * 100) : 0;
  const circumference = 2 * Math.PI * 50; // r=50
  const dash = (pct / 100) * circumference;
  document.getElementById('gaugeFill').setAttribute('stroke-dasharray', `${dash} ${circumference}`);
  document.getElementById('gaugeText').textContent = `${pct}%`;

  // Absent list
  const abEl = document.getElementById('absentListDash');
  abEl.innerHTML = absentFarmers.length ? absentFarmers.map(f => `
    <div class="mini-list-item">
      <div class="mini-avatar">${initials(f.name)}</div>
      <div><div style="font-weight:600">${f.name}</div><div style="font-size:0.78rem;color:var(--text-muted)">${f.village} · ${f.id}</div></div>
    </div>`).join('') : `<div class="mini-list-empty"><i class="bi bi-check-circle-fill text-success"></i> அனைவரும் வந்தார்கள்!</div>`;

  // Late list
  const ltEl = document.getElementById('lateListDash');
  ltEl.innerHTML = lateFarmers.length ? lateFarmers.map(f => `
    <div class="mini-list-item">
      <div class="mini-avatar late">${initials(f.name)}</div>
      <div><div style="font-weight:600">${f.name}</div><div style="font-size:0.78rem;color:var(--text-muted)">${SESSION_LABEL[f.session]} · ${f.village}</div></div>
    </div>`).join('') : `<div class="mini-list-empty"><i class="bi bi-check-circle-fill text-success"></i> தாமதம் இல்லை</div>`;

  // Weekly bar chart
  renderWeeklyChart();
}

function renderWeeklyChart() {
  const farmers = getFarmers();
  const days    = [];
  const today   = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    days.push(d.toISOString().slice(0,10));
  }
  const DAY_NAMES = ['ஞா','தி','செ','பு','வி','வெ','ச'];
  const container = document.getElementById('weekBarChart');
  container.innerHTML = '';
  days.forEach(day => {
    const dt  = new Date(day + 'T00:00:00');
    const dn  = DAY_NAMES[dt.getDay()];
    let pres  = 0, total = farmers.length * 2;
    farmers.forEach(f => {
      if (getAttStatus(day,'morning',f.id) === 'present') pres++;
      if (getAttStatus(day,'evening',f.id) === 'present') pres++;
    });
    const pct = total > 0 ? Math.round((pres/total)*100) : 0;
    container.innerHTML += `
      <div class="week-bar-col">
        <div class="week-bar-pct">${pct}%</div>
        <div class="week-bar-track"><div class="week-bar-fill" style="height:${pct}%"></div></div>
        <div class="week-bar-label">${dn}</div>
      </div>`;
  });
}

// ============================================================
// SECTION 9: ATTENDANCE PAGE
// ============================================================

function renderAttendancePage() {
  const dp  = document.getElementById('attendanceDatePicker');
  const sp  = document.getElementById('attendanceSessionPicker');
  if (!dp.value) dp.value = todayStr();
  renderAttendanceTable(dp.value, sp.value);
  checkCutoff(dp.value, sp.value);
}

function renderAttendanceTable(date, session) {
  const farmers = getFarmers();
  const search  = (document.getElementById('attSearch').value || '').toLowerCase();
  const tbody   = document.getElementById('attendanceTableBody');
  const filtered= farmers.filter(f =>
    f.name.toLowerCase().includes(search) ||
    f.id.toLowerCase().includes(search) ||
    f.village.toLowerCase().includes(search) ||
    f.phone.includes(search)
  );
  if (!filtered.length) {
    tbody.innerHTML = `<tr class="no-data-row"><td colspan="6"><i class="bi bi-inbox"></i> விவசாயிகள் இல்லை</td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map(f => {
    const status = getAttStatus(date, session, f.id);
    const badgeHtml = `<span class="status-badge ${STATUS_CLASS[status] || 'badge-none'}">${STATUS_LABEL[status] || 'பதிவு இல்லை'}</span>`;
    return `
      <tr>
        <td><span style="font-weight:700;color:var(--primary)">${f.id}</span></td>
        <td><div style="display:flex;align-items:center;gap:8px">
          <div class="mini-avatar" style="width:30px;height:30px;font-size:0.75rem">${initials(f.name)}</div>
          <span style="font-weight:600">${f.name}</span>
        </div></td>
        <td>${f.village}</td>
        <td><a href="tel:${f.phone}" style="color:var(--primary);text-decoration:none"><i class="bi bi-telephone-fill"></i> ${f.phone}</a></td>
        <td>${badgeHtml}</td>
        <td>
          <div class="att-actions">
            <button class="btn-att btn-present" onclick="markAtt('${f.id}','present','${date}','${session}')">✓ வந்தார்</button>
            <button class="btn-att btn-absent"  onclick="markAtt('${f.id}','absent','${date}','${session}')">✗ வரவில்லை</button>
            <button class="btn-att btn-late"    onclick="markAtt('${f.id}','late','${date}','${session}')">⏰ தாமதம்</button>
          </div>
        </td>
      </tr>`;
  }).join('');
}

function markAtt(fid, status, date, session) {
  setAttStatus(date, session, fid, status);
  renderAttendanceTable(date, session);
  renderDashboard();
  const f = getFarmers().find(x => x.id === fid);
  showToast(`${f ? f.name : fid}: ${STATUS_LABEL[status]}`, status === 'absent' ? 'danger' : status === 'late' ? 'warning' : 'success');
  // Auto SMS if absent and autoSMS on
  const settings = getSettings();
  if (status === 'absent' && settings.autoSMS && f) {
    const msg = session === 'morning'
      ? `அன்பார்ந்த ${f.name}, இன்று காலை பால் ஊற்ற வரவில்லை. தயவுசெய்து உடனே தொடர்பு கொள்ளவும்.`
      : `அன்பார்ந்த ${f.name}, இன்று மாலை பால் ஊற்ற வரவில்லை. தயவுசெய்து உடனே தொடர்பு கொள்ளவும்.`;
    logSMS(f.phone, f.name, msg);
  }
}

function checkCutoff(date, session) {
  if (date !== todayStr()) { document.getElementById('cutoffAlert').classList.add('d-none'); return; }
  const settings = getSettings();
  const cutoff   = session === 'morning' ? settings.morningCutoff : settings.eveningCutoff;
  const now      = nowTimeStr();
  const el       = document.getElementById('cutoffAlert');
  if (now > cutoff) {
    el.classList.remove('d-none');
    el.classList.add('alert-cutoff');
    document.getElementById('cutoffAlertText').textContent =
      `⚠️ ${SESSION_LABEL[session]} அமர்வு நேர வரம்பு (${cutoff}) கடந்தது! வரவில்லாதவர்களுக்கு தானியங்கி SMS அனுப்பப்படும்.`;
    // Auto-send SMS to unmarked farmers
    if (settings.autoSMS) autoSendCutoffSMS(date, session, cutoff);
  } else {
    el.classList.add('d-none');
  }
}

function autoSendCutoffSMS(date, session, cutoff) {
  const farmers = getFarmers();
  farmers.forEach(f => {
    const s = getAttStatus(date, session, f.id);
    if (s === '' || s === 'absent') {
      const msg = session === 'morning'
        ? `அன்பார்ந்த ${f.name}, இன்று காலை ${cutoff} மணிவரை பால் ஊற்ற வரவில்லை. தயவுசெய்து உடனே தொடர்பு கொள்ளவும்.`
        : `அன்பார்ந்த ${f.name}, இன்று மாலை ${cutoff} மணிவரை பால் ஊற்ற வரவில்லை. தயவுசெய்து உடனே தொடர்பு கொள்ளவும்.`;
      logSMS(f.phone, f.name, msg);
    }
  });
}

// ============================================================
// SECTION 10: FARMERS PAGE
// ============================================================

function renderFarmersPage() {
  const farmers = getFarmers();
  const search  = (document.getElementById('farmerSearch').value || '').toLowerCase();
  const vfilt   = document.getElementById('villageFilter').value;
  // Populate village filter
  const villages = [...new Set(farmers.map(f => f.village))].sort();
  const vf = document.getElementById('villageFilter');
  const cur = vf.value;
  vf.innerHTML = '<option value="">அனைத்து கிராமங்களும்</option>' + villages.map(v => `<option value="${v}" ${cur===v?'selected':''}>${v}</option>`).join('');

  const filtered = farmers.filter(f => {
    const matchSearch = !search || f.name.toLowerCase().includes(search) || f.id.toLowerCase().includes(search) || f.village.toLowerCase().includes(search) || f.phone.includes(search);
    const matchVillage = !vfilt || f.village === vfilt;
    return matchSearch && matchVillage;
  });

  const grid = document.getElementById('farmerCardGrid');
  if (!filtered.length) {
    grid.innerHTML = `<div class="col-12 text-center py-5" style="color:var(--text-muted)"><i class="bi bi-inbox" style="font-size:2.5rem"></i><p class="mt-2">விவசாயிகள் இல்லை</p></div>`;
    return;
  }
  const today = todayStr();
  grid.innerHTML = filtered.map(f => {
    const ms = getAttStatus(today,'morning',f.id);
    const es = getAttStatus(today,'evening',f.id);
    return `
      <div class="col-12 col-sm-6 col-lg-4">
        <div class="farmer-card">
          <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px">
            <div class="farmer-avatar">${initials(f.name)}</div>
            <div style="flex:1;min-width:0">
              <div class="farmer-name">${f.name}</div>
              <span class="farmer-id">${f.id}</span>
            </div>
          </div>
          <div class="farmer-meta"><i class="bi bi-geo-alt-fill" style="color:var(--primary)"></i> ${f.village}</div>
          <div class="farmer-meta"><i class="bi bi-telephone-fill" style="color:var(--primary)"></i> ${f.phone}</div>
          <div class="att-today-badges">
            <span class="status-badge ${STATUS_CLASS[ms]||'badge-none'}" style="font-size:0.75rem"><i class="bi bi-sunrise"></i> ${STATUS_LABEL[ms]||'காலை: -'}</span>
            <span class="status-badge ${STATUS_CLASS[es]||'badge-none'}" style="font-size:0.75rem"><i class="bi bi-sunset"></i> ${STATUS_LABEL[es]||'மாலை: -'}</span>
          </div>
          <div class="farmer-actions">
            <div class="btn-edit-farmer" onclick="editFarmer('${f.id}')"><i class="bi bi-pencil-fill"></i> திருத்து</div>
            <div class="btn-del-farmer" onclick="deleteFarmer('${f.id}')"><i class="bi bi-trash3-fill"></i></div>
          </div>
        </div>
      </div>`;
  }).join('');
}

function editFarmer(id) {
  const f = getFarmers().find(x => x.id === id);
  if (!f) return;
  document.getElementById('farmerModalTitle').textContent = 'விவசாயி திருத்து';
  document.getElementById('farmerIdHidden').value = f.id;
  document.getElementById('fid').value      = f.id;
  document.getElementById('fname').value    = f.name;
  document.getElementById('fphone').value   = f.phone;
  document.getElementById('fvillage').value = f.village;
  document.getElementById('fid').disabled   = true;
  new bootstrap.Modal(document.getElementById('farmerModal')).show();
}

function deleteFarmer(id) {
  if (!confirm(`இந்த விவசாயியை நீக்கவா?\n(${id})`)) return;
  const farmers = getFarmers().filter(f => f.id !== id);
  saveFarmers(farmers);
  renderFarmersPage();
  showToast('விவசாயி நீக்கப்பட்டார்', 'danger');
}

function initFarmerModal() {
  document.getElementById('addFarmerBtn').addEventListener('click', () => {
    document.getElementById('farmerModalTitle').textContent = 'புதிய விவசாயி சேர்';
    document.getElementById('farmerIdHidden').value = '';
    document.getElementById('fid').value = '';
    document.getElementById('fname').value = '';
    document.getElementById('fphone').value = '';
    document.getElementById('fvillage').value = '';
    document.getElementById('fid').disabled = false;
    new bootstrap.Modal(document.getElementById('farmerModal')).show();
  });

  document.getElementById('saveFarmerBtn').addEventListener('click', () => {
    const editId  = document.getElementById('farmerIdHidden').value;
    const id      = document.getElementById('fid').value.trim().toUpperCase();
    const name    = document.getElementById('fname').value.trim();
    const phone   = document.getElementById('fphone').value.trim();
    const village = document.getElementById('fvillage').value.trim();
    if (!id || !name || !phone || !village) { showToast('அனைத்து புலங்களும் தேவை!', 'danger'); return; }
    if (!/^\d{10}$/.test(phone)) { showToast('தொலைபேசி எண் 10 இலக்கமாக இருக்க வேண்டும்!', 'danger'); return; }
    let farmers = getFarmers();
    if (editId) {
      farmers = farmers.map(f => f.id === editId ? { id, name, phone, village } : f);
      showToast('விவசாயி திருத்தப்பட்டார்!', 'success');
    } else {
      if (farmers.find(f => f.id === id)) { showToast('இந்த ID ஏற்கனவே உள்ளது!', 'danger'); return; }
      farmers.push({ id, name, phone, village });
      showToast('புதிய விவசாயி சேர்க்கப்பட்டார்!', 'success');
    }
    saveFarmers(farmers);
    bootstrap.Modal.getInstance(document.getElementById('farmerModal')).hide();
    renderFarmersPage();
  });
}

// ============================================================
// SECTION 11: HISTORY PAGE
// ============================================================

function renderHistoryPage(filtered = null) {
  const today = todayStr();
  const fromEl = document.getElementById('histFromDate');
  const toEl   = document.getElementById('histToDate');
  if (!fromEl.value) { const d = new Date(); d.setDate(d.getDate()-6); fromEl.value = d.toISOString().slice(0,10); }
  if (!toEl.value)   { toEl.value = today; }

  if (!filtered) filtered = buildHistoryData(fromEl.value, toEl.value, document.getElementById('histSession').value, document.getElementById('histStatus').value);

  const tbody = document.getElementById('historyTableBody');
  if (!filtered.length) {
    tbody.innerHTML = `<tr class="no-data-row"><td colspan="6"><i class="bi bi-inbox"></i> பதிவுகள் இல்லை</td></tr>`;
    return;
  }
  tbody.innerHTML = filtered.map(r => `
    <tr>
      <td>${formatDate(r.date)}</td>
      <td><span style="font-weight:700;color:var(--primary)">${r.fid}</span></td>
      <td>${r.name}</td>
      <td>${r.village}</td>
      <td>${SESSION_LABEL[r.session]}</td>
      <td><span class="status-badge ${STATUS_CLASS[r.status]}">${STATUS_LABEL[r.status]}</span></td>
    </tr>`).join('');
}

function buildHistoryData(from, to, session, status) {
  const farmers = getFarmers();
  const att     = getAttendance();
  const rows    = [];
  const f1 = new Date(from + 'T00:00:00'), f2 = new Date(to + 'T23:59:59');
  Object.keys(att).forEach(key => {
    const parts = key.split('_');
    if (parts.length < 3) return;
    const date = parts[0], ses = parts[1], fid = parts[2];
    const s = att[key];
    if (!s) return;
    const d = new Date(date + 'T00:00:00');
    if (d < f1 || d > f2) return;
    if (session && ses !== session) return;
    if (status && s !== status) return;
    const f = farmers.find(x => x.id === fid);
    rows.push({ date, session: ses, fid, name: f ? f.name : fid, village: f ? f.village : '-', status: s });
  });
  return rows.sort((a,b) => b.date.localeCompare(a.date) || a.fid.localeCompare(b.fid));
}

// ============================================================
// SECTION 12: SMS PAGE
// ============================================================

function renderSMSPage() {
  const settings = getSettings();
  document.getElementById('morningCutoff').value = settings.morningCutoff || '07:00';
  document.getElementById('eveningCutoff').value = settings.eveningCutoff || '18:00';
  document.getElementById('autoSMSToggle').checked = settings.autoSMS !== false;
  updateSMSTemplate();
  renderSMSLog();
}

function updateSMSTemplate() {
  const session = document.getElementById('smsSession').value;
  const tmpl = session === 'morning'
    ? 'அன்பார்ந்த விவசாயி, இன்று காலை பால் ஊற்ற வரவில்லை. தயவுசெய்து உடனே தொடர்பு கொள்ளவும். - பால் சங்கம்'
    : 'அன்பார்ந்த விவசாயி, இன்று மாலை பால் ஊற்ற வரவில்லை. தயவுசெய்து உடனே தொடர்பு கொள்ளவும். - பால் சங்கம்';
  document.getElementById('smsTemplate').value = tmpl;
}

function renderSMSLog() {
  const log = getSMSLog();
  const el  = document.getElementById('smsLog');
  if (!log.length) { el.innerHTML = `<div class="sms-empty"><i class="bi bi-chat-dots" style="font-size:2rem;opacity:0.3"></i><p>SMS பதிவு இல்லை</p></div>`; return; }
  el.innerHTML = [...log].reverse().map(entry => `
    <div class="sms-log-item">
      <div class="sms-log-icon ${entry.type === 'late' ? 'warning' : ''}"><i class="bi bi-chat-dots-fill"></i></div>
      <div class="sms-log-body">
        <div class="sms-log-number">${entry.name} · ${entry.phone}</div>
        <div class="sms-log-msg">${entry.msg}</div>
      </div>
      <div class="sms-log-time">${entry.time}</div>
    </div>`).join('');
}

function logSMS(phone, name, msg, type = 'absent') {
  const log = getSMSLog();
  const now = new Date();
  const time = now.toLocaleTimeString('ta-IN', { hour:'2-digit', minute:'2-digit' });
  log.push({ phone, name, msg, type, time });
  saveSMSLog(log);
  // Refresh log if on SMS page
  if (document.getElementById('page-sms').classList.contains('active')) renderSMSLog();
}

function showSMSModal(entries, tmpl) {
  const body = document.getElementById('smsModalBody');
  if (!entries.length) { body.innerHTML = `<div class="text-center py-3" style="color:var(--text-muted)"><i class="bi bi-check-circle-fill text-success" style="font-size:2rem"></i><p class="mt-2">SMS அனுப்ப யாரும் இல்லை!</p></div>`; }
  else {
    body.innerHTML = `
      <p style="font-size:0.9rem;color:var(--text-muted);margin-bottom:12px"><b>${entries.length}</b> பேருக்கு SMS அனுப்பப்படுகிறது:</p>
      <div style="max-height:320px;overflow-y:auto">
        ${entries.map(e => `
          <div class="sms-sim-phone mb-2">
            <div class="sms-sim-header">
              <i class="bi bi-telephone-fill"></i>
              <div><div class="sms-sim-name">${e.name}</div><div class="sms-sim-number">${e.phone}</div></div>
            </div>
            <div class="sms-bubble">${tmpl.replace('விவசாயி', e.name)}</div>
            <div class="sms-sim-time">இப்போது அனுப்பப்பட்டது ✓</div>
          </div>`).join('')}
      </div>
      <div class="text-center mt-2"><span class="sms-count-badge"><i class="bi bi-check-all"></i> ${entries.length} SMS அனுப்பப்பட்டது</span></div>`;
  }
  new bootstrap.Modal(document.getElementById('smsModal')).show();
}

// ============================================================
// SECTION 13: SETTINGS PAGE
// ============================================================

function renderSettingsPage() {
  const s = getSettings();
  document.getElementById('societyName').value    = s.societyName    || '';
  document.getElementById('societyVillage').value = s.societyVillage || '';
  document.getElementById('societyPhone').value   = s.societyPhone   || '';
}

// ============================================================
// SECTION 14: REPORT SELECT REFRESH
// ============================================================

function refreshReportSelects() {
  const today = todayStr();
  if (!document.getElementById('dailyReportDate').value) document.getElementById('dailyReportDate').value = today;
  const sel = document.getElementById('indivFarmerSelect');
  const farmers = getFarmers();
  sel.innerHTML = farmers.map(f => `<option value="${f.id}">${f.id} – ${f.name}</option>`).join('');
}

// ============================================================
// SECTION 15: EXCEL EXPORT (SheetJS)
// ============================================================

function exportToExcel(data, headers, filename, sheetName = 'வருகை') {
  const ws_data = [headers, ...data.map(r => headers.map((_,i) => Object.values(r)[i]))];
  const ws = XLSX.utils.aoa_to_sheet(ws_data);
  // Style header row
  const range = XLSX.utils.decode_range(ws['!ref']);
  for (let C = range.s.c; C <= range.e.c; C++) {
    const cell = ws[XLSX.utils.encode_cell({ r:0, c:C })];
    if (cell) { cell.s = { font: { bold:true }, fill: { fgColor: { rgb:'1a7a3e' } } }; }
  }
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
  showToast('Excel பதிவிறக்கம் தொடங்கியது!', 'success');
}

function buildAttRows(from, to, session='', status='') {
  return buildHistoryData(from, to, session, status).map(r => ({
    தேதி: formatDate(r.date),
    ID: r.fid,
    பெயர்: r.name,
    கிராமம்: r.village,
    அமர்வு: SESSION_LABEL[r.session],
    நிலை: STATUS_LABEL[r.status],
  }));
}

function exportDailyReport() {
  const date = document.getElementById('dailyReportDate').value || todayStr();
  const rows = buildAttRows(date, date);
  exportToExcel(rows, ['தேதி','ID','பெயர்','கிராமம்','அமர்வு','நிலை'], `வருகை_${date}.xlsx`, 'தினசரி வருகை');
}

function exportWeeklyReport() {
  const w = document.getElementById('weeklyReportDate').value;
  if (!w) { showToast('வாரம் தேர்வு செய்யவும்!','warning'); return; }
  const [year, week] = w.split('-W');
  const jan4 = new Date(year, 0, 4);
  const startDay = new Date(jan4.setDate(jan4.getDate() - ((jan4.getDay()+6)%7) + (week-1)*7));
  const endDay   = new Date(startDay); endDay.setDate(endDay.getDate()+6);
  const from = startDay.toISOString().slice(0,10);
  const to   = endDay.toISOString().slice(0,10);
  const rows = buildAttRows(from, to);
  exportToExcel(rows, ['தேதி','ID','பெயர்','கிராமம்','அமர்வு','நிலை'], `வாராந்திர_வருகை_${w}.xlsx`, 'வாராந்திர வருகை');
}

function exportMonthlyReport() {
  const m = document.getElementById('monthlyReportDate').value;
  if (!m) { showToast('மாதம் தேர்வு செய்யவும்!','warning'); return; }
  const from = m + '-01';
  const end  = new Date(m.split('-')[0], m.split('-')[1], 0);
  const to   = m + '-' + String(end.getDate()).padStart(2,'0');
  const rows = buildAttRows(from, to);
  exportToExcel(rows, ['தேதி','ID','பெயர்','கிராமம்','அமர்வு','நிலை'], `மாதாந்திர_வருகை_${m}.xlsx`, 'மாதாந்திர வருகை');
}

function exportIndividualReport() {
  const fid  = document.getElementById('indivFarmerSelect').value;
  if (!fid) { showToast('விவசாயி தேர்வு செய்யவும்!','warning'); return; }
  const f    = getFarmers().find(x => x.id === fid);
  const att  = getAttendance();
  const rows = [];
  Object.keys(att).filter(k => k.includes(`_${fid}`)).sort().forEach(key => {
    const [date, session] = key.split('_');
    const status = att[key];
    if (status) rows.push({ தேதி: formatDate(date), அமர்வு: SESSION_LABEL[session], நிலை: STATUS_LABEL[status] });
  });
  const headers = ['தேதி','அமர்வு','நிலை'];
  exportToExcel(rows, headers, `${f?.name || fid}_வருகை.xlsx`, f?.name || fid);
}

// ============================================================
// SECTION 16: PRINT
// ============================================================

function printAttendanceSheet() {
  window.print();
}

window.exportDailyReport    = exportDailyReport;
window.exportWeeklyReport   = exportWeeklyReport;
window.exportMonthlyReport  = exportMonthlyReport;
window.exportIndividualReport = exportIndividualReport;
window.printAttendanceSheet = printAttendanceSheet;
window.markAtt = markAtt;
window.editFarmer = editFarmer;
window.deleteFarmer = deleteFarmer;

// ============================================================
// SECTION 17: EVENT LISTENERS SETUP
// ============================================================

function initAttendancePage() {
  document.getElementById('attendanceDatePicker').addEventListener('change', function() {
    renderAttendanceTable(this.value, document.getElementById('attendanceSessionPicker').value);
    checkCutoff(this.value, document.getElementById('attendanceSessionPicker').value);
  });
  document.getElementById('attendanceSessionPicker').addEventListener('change', function() {
    renderAttendanceTable(document.getElementById('attendanceDatePicker').value, this.value);
    checkCutoff(document.getElementById('attendanceDatePicker').value, this.value);
  });
  document.getElementById('attSearch').addEventListener('input', function() {
    renderAttendanceTable(document.getElementById('attendanceDatePicker').value, document.getElementById('attendanceSessionPicker').value);
  });
  document.getElementById('markAllPresentBtn').addEventListener('click', () => {
    const date = document.getElementById('attendanceDatePicker').value;
    const session = document.getElementById('attendanceSessionPicker').value;
    getFarmers().forEach(f => setAttStatus(date, session, f.id, 'present'));
    renderAttendanceTable(date, session);
    renderDashboard();
    showToast('அனைவரும் வந்தார் என பதிவு செய்யப்பட்டது!', 'success');
  });
  document.getElementById('printAttBtn').addEventListener('click', () => window.print());
}

function initFarmersPageEvents() {
  document.getElementById('farmerSearch').addEventListener('input', renderFarmersPage);
  document.getElementById('villageFilter').addEventListener('change', renderFarmersPage);
}

function initHistoryPage() {
  document.getElementById('histSearchBtn').addEventListener('click', () => renderHistoryPage());
}

function initSMSPage() {
  document.getElementById('smsSession').addEventListener('change', updateSMSTemplate);

  document.getElementById('sendAbsentSMSBtn').addEventListener('click', () => {
    const session = document.getElementById('smsSession').value;
    const tmpl    = document.getElementById('smsTemplate').value;
    const today   = todayStr();
    const farmers = getFarmers();
    const targets = farmers.filter(f => {
      const s = getAttStatus(today, session, f.id);
      return s === 'absent' || s === '';
    });
    targets.forEach(f => logSMS(f.phone, f.name, tmpl.replace('விவசாயி', f.name)));
    showSMSModal(targets, tmpl);
  });

  document.getElementById('sendLateSMSBtn').addEventListener('click', () => {
    const session = document.getElementById('smsSession').value;
    const tmpl    = `அன்பார்ந்த விவசாயி, இன்று ${SESSION_LABEL[session]} தாமதமாக வந்தீர்கள். தயவுசெய்து நேரத்தில் வருமாறு கேட்டுக்கொள்கிறோம். - பால் சங்கம்`;
    const today   = todayStr();
    const farmers = getFarmers();
    const targets = farmers.filter(f => getAttStatus(today, session, f.id) === 'late');
    targets.forEach(f => logSMS(f.phone, f.name, tmpl.replace('விவசாயி', f.name), 'late'));
    showSMSModal(targets, tmpl);
  });

  document.getElementById('saveCutoffBtn').addEventListener('click', () => {
    const s = getSettings();
    s.morningCutoff = document.getElementById('morningCutoff').value;
    s.eveningCutoff = document.getElementById('eveningCutoff').value;
    s.autoSMS       = document.getElementById('autoSMSToggle').checked;
    saveSettings(s);
    showToast('அமைப்புகள் சேமிக்கப்பட்டது!', 'success');
  });
}

function initSettingsPage() {
  document.getElementById('saveSettingsBtn').addEventListener('click', () => {
    const s = getSettings();
    s.societyName    = document.getElementById('societyName').value;
    s.societyVillage = document.getElementById('societyVillage').value;
    s.societyPhone   = document.getElementById('societyPhone').value;
    saveSettings(s);
    showToast('சங்க தகவல் சேமிக்கப்பட்டது!', 'success');
  });

  document.getElementById('clearAttendanceBtn').addEventListener('click', () => {
    if (confirm('அனைத்து வருகை தரவும் நீக்கப்படும். நிச்சயமா?')) {
      saveAttendance({});
      saveSMSLog([]);
      showToast('வருகை தரவு நீக்கப்பட்டது!', 'danger');
    }
  });

  document.getElementById('exportAllBtn').addEventListener('click', () => {
    const d = new Date(); d.setDate(d.getDate()-30);
    const rows = buildAttRows(d.toISOString().slice(0,10), todayStr());
    exportToExcel(rows, ['தேதி','ID','பெயர்','கிராமம்','அமர்வு','நிலை'], `முழு_வருகை_${todayStr()}.xlsx`, 'வருகை');
  });

  document.getElementById('loadSampleBtn').addEventListener('click', () => {
    if (!getFarmers().length || confirm('தற்போதைய விவசாயி பட்டியலை மாற்றவா?')) {
      saveFarmers(SAMPLE_FARMERS);
      loadSampleAttendance();
      showToast('மாதிரி தரவு ஏற்றப்பட்டது!', 'success');
      renderFarmersPage();
    }
  });
}

// Load sample attendance for last 7 days
function loadSampleAttendance() {
  const farmers = getFarmers();
  const statuses = ['present','present','present','present','absent','late','present'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate()-i);
    const date = d.toISOString().slice(0,10);
    farmers.forEach((f, idx) => {
      const ms = statuses[(idx + i) % statuses.length];
      const es = statuses[(idx + i + 2) % statuses.length];
      setAttStatus(date,'morning',f.id, ms);
      setAttStatus(date,'evening',f.id, es);
    });
  }
}

// ============================================================
// SECTION 18: INITIAL DATA BOOTSTRAP
// ============================================================

function bootstrapData() {
  if (!getFarmers().length) {
    saveFarmers(SAMPLE_FARMERS);
    loadSampleAttendance();
  }
}

// ============================================================
// SECTION 19: APP INIT
// ============================================================

document.addEventListener('DOMContentLoaded', () => {
  bootstrapData();
  startClock();
  initDarkMode();
  initNav();
  initSidebar();
  initFarmerModal();
  initAttendancePage();
  initFarmersPageEvents();
  initHistoryPage();
  initSMSPage();
  initSettingsPage();

  // Set today's date
  document.getElementById('dashDate').textContent = formatDate(todayStr());

  // Auto-set session picker
  document.getElementById('attendanceSessionPicker').value = currentSession();

  // Initial page
  navigateTo('dashboard');

  // Refresh dashboard every minute
  setInterval(() => {
    if (document.getElementById('page-dashboard').classList.contains('active')) renderDashboard();
  }, 60000);
});
