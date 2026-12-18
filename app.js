/* =====================================================================
   Veritas Academic Registry — Client-Side LMS Engine
   Note: Client-side auth is strictly for static prototypes/demos.
   ===================================================================== */

const STORAGE_KEY = 'veritas_lms_state_v3';
const THEME_KEY = 'veritas_lms_theme_v1';
const PASS_THRESHOLD = 60;
const ATTENDANCE_WARNING_THRESHOLD = 75;

// Graceful fallback seed used if opened directly via file:// where fetch() is blocked
const FALLBACK_SEED = {
  departments: [
    { name: 'Software Engineering', sessions: ['OOP & Design Patterns', 'System Architecture & UML', 'Testing, CI/CD & SSDLC'] },
    { name: 'Cybersecurity', sessions: ['Network Defense & Firewalls', 'Web Security & Vulnerability Assessment', 'Incident Response & Threat Modeling'] },
    { name: 'Computer Science', sessions: ['Data Structures & Algorithms', 'Operating Systems Internals', 'Discrete Math & Theory of Computation'] },
    { name: 'Database Management', sessions: ['Relational Modeling & SQL Tuning', 'Indexing, Transactions & ACID', 'Data Warehousing & Backup Recovery'] },
    { name: 'Pure IT', sessions: ['Enterprise Routing & VLANs', 'Windows/Linux Server Administration', 'Cloud Infrastructure & Service Desk'] }
  ],
  courses: [
    { id: 'C-01', code: 'SE-101', title: 'Software Engineering Fundamentals', department: 'Software Engineering', credits: 3 },
    { id: 'C-02', code: 'SE-202', title: 'Object-Oriented Programming (Java)', department: 'Software Engineering', credits: 4 },
    { id: 'C-03', code: 'SE-301', title: 'Secure Software Development (SSDLC)', department: 'Software Engineering', credits: 3 },
    { id: 'C-04', code: 'CY-201', title: 'Network Security & Cryptography', department: 'Cybersecurity', credits: 3 },
    { id: 'C-05', code: 'CY-302', title: 'Ethical Hacking & Penetration Testing', department: 'Cybersecurity', credits: 4 },
    { id: 'C-06', code: 'CS-201', title: 'Data Structures & Algorithms', department: 'Computer Science', credits: 4 },
    { id: 'C-07', code: 'CS-204', title: 'Operating Systems', department: 'Computer Science', credits: 3 },
    { id: 'C-08', code: 'DB-201', title: 'Database Management Systems (SQL/Oracle)', department: 'Database Management', credits: 4 },
    { id: 'C-09', code: 'DB-302', title: 'Distributed Storage & NoSQL', department: 'Database Management', credits: 3 },
    { id: 'C-10', code: 'IT-201', title: 'Computer Networks & Packet Tracer', department: 'Pure IT', credits: 3 },
    { id: 'C-11', code: 'IT-205', title: 'Cloud & Virtualization (Docker)', department: 'Pure IT', credits: 3 },
    { id: 'C-12', code: 'IT-301', title: 'IT Service Management & Automation', department: 'Pure IT', credits: 3 }
  ],
  users: {
    students: [
      {
        id: '20310',
        password: '20310',
        name: 'Amina Yusuf',
        department: 'Software Engineering',
        classLevel: 'SE-2026A',
        courses: ['Software Engineering Fundamentals', 'Object-Oriented Programming (Java)', 'Secure Software Development (SSDLC)']
      }
    ],
    staff: [
      { id: 'admin', password: 'admin123', name: 'Dr. Farah Warsame', role: 'Registrar & Lead Faculty' }
    ]
  },
  attendance: [
    { studentId: '20310', session: 'OOP & Design Patterns', attended: 10, total: 10 },
    { studentId: '20310', session: 'System Architecture & UML', attended: 8, total: 10 },
    { studentId: '20310', session: 'Testing, CI/CD & SSDLC', attended: 4, total: 10 }
  ],
  feed: [
    {
      id: 'FD-01',
      type: 'Material',
      course: 'Object-Oriented Programming (Java)',
      title: 'Week 06 Lecture Notes: Design Patterns',
      summary: 'Singleton, Factory, and Observer implementations with UML diagrams. Attached: week06_patterns.pdf.',
      date: '2026-12-17 09:30',
      author: 'Dr. Farah Warsame'
    },
    {
      id: 'FD-02',
      type: 'Assignment',
      course: 'Software Engineering Fundamentals',
      title: 'Lab 03: Architecture & Sequence Diagrams',
      summary: 'Submit the complete UML package diagram for the student registration module before Friday 17:00.',
      date: '2026-12-16 14:15',
      author: 'Dr. Farah Warsame'
    },
    {
      id: 'FD-03',
      type: 'Test',
      course: 'Secure Software Development (SSDLC)',
      title: 'Midterm Assessment: Threat Modeling',
      summary: 'Covers STRIDE methodology, input validation, and access control reviews. Duration: 60 minutes.',
      date: '2026-12-15 11:00',
      author: 'Dr. Farah Warsame'
    }
  ],
  results: [
    { studentId: '20310', course: 'Software Engineering Fundamentals', score: 91, grade: 'A' },
    { studentId: '20310', course: 'Object-Oriented Programming (Java)', score: 84, grade: 'B' },
    { studentId: '20310', course: 'Secure Software Development (SSDLC)', score: 95, grade: 'A' }
  ],
  messages: [
    {
      id: 'MSG-01',
      fromId: '20310',
      toId: 'admin',
      text: 'Good morning Dr. Warsame, could you confirm whether Lab 03 requires sequence diagrams for staff login?',
      timestamp: '2026-12-17 10:12'
    },
    {
      id: 'MSG-02',
      fromId: 'admin',
      toId: '20310',
      text: 'Yes, please include both student and staff authentication sequence diagrams.',
      timestamp: '2026-12-17 11:05'
    }
  ]
};

let db = null;
let session = null;

function isStaff() {
  return Boolean(session && session.role === 'staff');
}

function requireStaff(actionLabel) {
  if (!isStaff()) {
    showToast(`Access denied: Staff privileges required for ${actionLabel}.`);
    return false;
  }
  return true;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function scoreToLetter(score) {
  if (score >= 90) return 'A';
  if (score >= 85) return 'B+';
  if (score >= 80) return 'B';
  if (score >= 75) return 'C+';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'F';
}

function saveDb() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  const status = document.getElementById('sync-status');
  if (status) {
    status.textContent = 'SAVED LOCALLY';
    setTimeout(() => { status.textContent = 'SYNCED'; }, 1400);
  }
}

async function loadInitialDb() {
  const cached = localStorage.getItem(STORAGE_KEY);
  if (cached) {
    try {
      return JSON.parse(cached);
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }
  try {
    const res = await fetch('data.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP error loading data.json');
    const json = await res.json();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(json));
    return json;
  } catch {
    const clone = JSON.parse(JSON.stringify(FALLBACK_SEED));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clone));
    return clone;
  }
}

function showToast(msg) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { toast.hidden = true; }, 2800);
}

/* =========================================================
   THEME (DARK / LIGHT MODE) & PASSWORD TOGGLE
   ========================================================= */
function applyTheme(theme) {
  const next = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem(THEME_KEY, next);
  const label = next === 'dark' ? 'Light Mode' : 'Dark Mode';
  const badgeText = next === 'dark' ? 'MODE: DARK' : 'MODE: LIGHT';
  document.querySelectorAll('.theme-toggle-label').forEach((el) => { el.textContent = label; });
  document.querySelectorAll('[data-theme-badge]').forEach((el) => { el.textContent = badgeText; });
}

function bindThemeToggles() {
  applyTheme(localStorage.getItem(THEME_KEY) || 'light');
  document.querySelectorAll('[data-theme-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  });
}

function bindPasswordToggles() {
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.togglePassword);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? 'Hide' : 'Show';
      btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    });
  });
}

function resetPasswordVisibility() {
  document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
    const input = document.getElementById(btn.dataset.togglePassword);
    if (!input) return;
    input.type = 'password';
    btn.textContent = 'Show';
  });
}

/* =========================================================
   AUTH & SHELL
   ========================================================= */
function bindAuthTabs() {
  const authScreen = document.getElementById('auth-screen');
  const tabStudent = document.getElementById('tab-student');
  const tabStaff = document.getElementById('tab-staff');
  const formStudent = document.getElementById('form-student-login');
  const formStaff = document.getElementById('form-staff-login');

  tabStudent.addEventListener('click', () => {
    authScreen.setAttribute('data-role-bg', 'student');
    tabStudent.classList.add('is-active');
    tabStudent.setAttribute('aria-selected', 'true');
    tabStaff.classList.remove('is-active');
    tabStaff.setAttribute('aria-selected', 'false');
    formStudent.hidden = false;
    formStaff.hidden = true;
  });

  tabStaff.addEventListener('click', () => {
    authScreen.setAttribute('data-role-bg', 'staff');
    tabStaff.classList.add('is-active');
    tabStaff.setAttribute('aria-selected', 'true');
    tabStudent.classList.remove('is-active');
    tabStudent.setAttribute('aria-selected', 'false');
    formStaff.hidden = false;
    formStudent.hidden = true;
  });
}

function enterWorkspace(role, user) {
  session = { role, user };
  document.getElementById('auth-screen').hidden = true;
  document.getElementById('app-shell').hidden = false;

  const badge = document.getElementById('mode-indicator');
  badge.textContent = role === 'staff' ? 'STAFF / REGISTRAR MODE' : 'STUDENT MODE';
  badge.classList.toggle('is-staff', role === 'staff');

  document.getElementById('user-name').textContent = user.name;
  document.getElementById('user-id').textContent = user.id;
  document.getElementById('user-class').textContent = role === 'staff' ? user.role : user.classLevel;
  document.getElementById('user-dept').textContent = role === 'staff' ? 'All Departments' : user.department;

  document.querySelectorAll('.staff-only').forEach((el) => { el.hidden = !isStaff(); });
  document.querySelectorAll('.staff-col').forEach((el) => { el.hidden = !isStaff(); });

  populateAllSelects();
  renderAll();
  switchView('feed');
}

function logout() {
  session = null;
  document.getElementById('app-shell').hidden = true;
  document.getElementById('auth-screen').hidden = false;
  document.getElementById('student-password').value = '';
  document.getElementById('staff-password').value = '';
  resetPasswordVisibility();
}

function switchView(viewId) {
  const staffViews = ['register', 'curriculum', 'publish'];
  if (staffViews.includes(viewId) && !requireStaff('staff console')) return;

  const meta = {
    feed: ['Academic Stream', 'News Feed'],
    courses: ['Curriculum', 'Courses & Sessions'],
    attendance: ['Presence Tracking', 'Attendance'],
    results: ['Performance', 'Results & Academic Standing'],
    messages: ['Correspondence', 'Messages'],
    register: ['Registrar', 'Student Registration & Roster'],
    curriculum: ['Academic Setup', 'Manage Departments & Courses'],
    publish: ['Faculty Tools', 'Publish & Grade Editor']
  };

  document.querySelectorAll('.view-section').forEach((sec) => {
    sec.hidden = sec.id !== `view-${viewId}`;
  });
  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === viewId);
  });

  const [eyebrow, heading] = meta[viewId] || ['Workspace', 'Dashboard'];
  document.getElementById('topbar-eyebrow').textContent = eyebrow;
  document.getElementById('topbar-heading').textContent = heading;
}

/* =========================================================
   SELECT POPULATORS
   ========================================================= */
function populateAllSelects() {
  const deptOpts = db.departments.map((d) =>
    `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)}</option>`
  ).join('');
  ['reg-department', 'sess-dept', 'course-dept'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = deptOpts;
  });

  const courseTitles = db.courses.map((c) => c.title);
  const filterSelect = document.getElementById('filter-course');
  if (filterSelect) {
    const allowed = isStaff() ? courseTitles : session.user.courses;
    filterSelect.innerHTML = '<option value="ALL">All Courses</option>' +
      allowed.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  }

  ['pub-course', 'grade-course'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = courseTitles.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
  });

  const studentOpts = db.users.students.map((s) =>
    `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.id)})</option>`
  ).join('');
  ['grade-student', 'att-student'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = studentOpts;
  });

  const msgRec = document.getElementById('msg-recipient');
  if (msgRec) {
    const targets = isStaff() ? db.users.students : db.users.staff;
    msgRec.innerHTML = targets.map((t) =>
      `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${escapeHtml(t.id)})</option>`
    ).join('');
  }

  populateAttendanceSessions();
}

function populateAttendanceSessions() {
  const attStudent = document.getElementById('att-student');
  const attSession = document.getElementById('att-session');
  if (!attStudent || !attSession) return;

  const student = db.users.students.find((s) => s.id === attStudent.value) || db.users.students[0];
  if (!student) {
    attSession.innerHTML = '';
    return;
  }
  const dept = db.departments.find((d) => d.name === student.department);
  const sessions = dept ? dept.sessions : [];
  attSession.innerHTML = sessions.map((name) =>
    `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`
  ).join('');
}

/* =========================================================
   RENDERERS
   ========================================================= */
function renderFeed() {
  const courseFilter = document.getElementById('filter-course').value;
  const typeFilter = document.getElementById('filter-type').value;
  const container = document.getElementById('feed-list');

  const items = db.feed.filter((item) => {
    if (!isStaff() && !session.user.courses.includes(item.course)) return false;
    if (courseFilter !== 'ALL' && item.course !== courseFilter) return false;
    if (typeFilter !== 'ALL' && item.type !== typeFilter) return false;
    return true;
  });

  document.getElementById('feed-count').textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
  if (items.length === 0) {
    container.innerHTML = '<div class="empty-state">No feed dispatches match the selected filters.</div>';
    return;
  }

  container.innerHTML = items.map((item) => {
    const pillClass = item.type === 'Material' ? 'pill-material' : item.type === 'Assignment' ? 'pill-assignment' : 'pill-test';
    return `
      <article class="feed-card" data-type="${escapeHtml(item.type)}">
        <div class="feed-meta">
          <div class="feed-badges">
            <span class="pill ${pillClass}">${escapeHtml(item.type)}</span>
            <span class="pill">${escapeHtml(item.course)}</span>
          </div>
          <span class="mono muted">${escapeHtml(item.date)}</span>
        </div>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.summary)}</p>
        <div class="feed-footer">
          <span>Author: ${escapeHtml(item.author)}</span>
          <span>ID: ${escapeHtml(item.id)}</span>
        </div>
      </article>
    `;
  }).join('');
}

function renderCourses() {
  const deptGrid = document.getElementById('dept-sessions-grid');
  const deptTitle = document.getElementById('dept-sessions-title');
  const deptCount = document.getElementById('dept-sessions-count');
  const grid = document.getElementById('courses-grid');

  if (isStaff()) {
    deptTitle.textContent = 'All Departments & Sessions';
    deptCount.textContent = `${db.departments.length} departments`;
    deptGrid.innerHTML = db.departments.map((d) => `
      <article class="course-card">
        <div>
          <span class="meta-label">${d.sessions.length} Sessions</span>
          <h3>${escapeHtml(d.name)}</h3>
          <p class="muted" style="font-size:0.84rem; margin:0.5rem 0 0;">${d.sessions.map(escapeHtml).join(' · ')}</p>
        </div>
      </article>
    `).join('');
  } else {
    const dept = db.departments.find((d) => d.name === session.user.department);
    const sessions = dept ? dept.sessions : [];
    deptTitle.textContent = `${session.user.department} — Core Sessions`;
    deptCount.textContent = `${sessions.length} sessions`;
    deptGrid.innerHTML = sessions.map((s, idx) => `
      <article class="course-card">
        <div>
          <span class="meta-label">Session 0${idx + 1}</span>
          <h3>${escapeHtml(s)}</h3>
        </div>
        <div class="course-stats">
          <span>${escapeHtml(session.user.department)}</span>
          <span>Active</span>
        </div>
      </article>
    `).join('');
  }

  const visibleCourses = isStaff()
    ? db.courses
    : db.courses.filter((c) => session.user.courses.includes(c.title) || c.department === session.user.department);

  document.getElementById('courses-count').textContent = `${visibleCourses.length} courses`;
  grid.innerHTML = visibleCourses.map((c) => `
    <article class="course-card">
      <div>
        <span class="meta-label">${escapeHtml(c.code)} · ${escapeHtml(c.department)}</span>
        <h3>${escapeHtml(c.title)}</h3>
      </div>
      <div class="course-stats">
        <span>${escapeHtml(c.credits)} credits</span>
        <span>${db.feed.filter((f) => f.course === c.title).length} feed items</span>
      </div>
    </article>
  `).join('');
}

function renderAttendance() {
  const list = document.getElementById('attendance-list');
  const heading = document.getElementById('attendance-heading');
  const summary = document.getElementById('attendance-summary');

  if (isStaff()) {
    heading.textContent = 'Student Attendance Records';
    summary.textContent = `${db.attendance.length} entries`;
    if (db.attendance.length === 0) {
      list.innerHTML = '<div class="empty-state">No attendance records yet.</div>';
      return;
    }
    list.innerHTML = db.attendance.map((rec) => {
      const pct = rec.total > 0 ? Math.round((rec.attended / rec.total) * 100) : 0;
      const isLow = pct < ATTENDANCE_WARNING_THRESHOLD;
      const stu = db.users.students.find((s) => s.id === rec.studentId);
      return `
        <article class="attendance-item ${isLow ? 'is-low' : ''}">
          <div class="attendance-row">
            <strong>${escapeHtml(stu ? stu.name : rec.studentId)} — ${escapeHtml(rec.session)}</strong>
            <span class="mono">${rec.attended}/${rec.total} (${pct}%)</span>
          </div>
          <div class="attendance-bar-track"><div class="attendance-bar-fill" style="width:${pct}%"></div></div>
          ${isLow ? `<div class="attendance-warning">Warning: Below ${ATTENDANCE_WARNING_THRESHOLD}% threshold</div>` : ''}
        </article>
      `;
    }).join('');
    return;
  }

  heading.textContent = `${session.user.department} — My Attendance`;
  const dept = db.departments.find((d) => d.name === session.user.department);
  const sessions = dept ? dept.sessions : [];
  if (sessions.length === 0) {
    list.innerHTML = '<div class="empty-state">No sessions found for your department.</div>';
    summary.textContent = '0 sessions';
    return;
  }

  const rows = sessions.map((sess) => {
    const rec = db.attendance.find((a) => a.studentId === session.user.id && a.session === sess) || { attended: 0, total: 10 };
    const pct = rec.total > 0 ? Math.round((rec.attended / rec.total) * 100) : 0;
    return { sess, attended: rec.attended, total: rec.total, pct };
  });

  const avgPct = Math.round(rows.reduce((sum, r) => sum + r.pct, 0) / rows.length);
  summary.textContent = `Overall Avg: ${avgPct}%`;

  list.innerHTML = rows.map((r) => {
    const isLow = r.pct < ATTENDANCE_WARNING_THRESHOLD;
    return `
      <article class="attendance-item ${isLow ? 'is-low' : ''}">
        <div class="attendance-row">
          <strong>${escapeHtml(r.sess)}</strong>
          <span class="mono">${r.attended} / ${r.total} classes · ${r.pct}%</span>
        </div>
        <div class="attendance-bar-track"><div class="attendance-bar-fill" style="width:${r.pct}%"></div></div>
        ${isLow ? `<div class="attendance-warning">Warning: Attendance is below ${ATTENDANCE_WARNING_THRESHOLD}%.</div>` : ''}
      </article>
    `;
  }).join('');
}

function renderResults() {
  const tbody = document.getElementById('results-tbody');
  const heading = document.getElementById('results-heading');
  const summary = document.getElementById('results-summary');
  const standingCard = document.getElementById('student-standing-card');

  const rows = isStaff() ? db.results : db.results.filter((r) => r.studentId === session.user.id);
  heading.textContent = isStaff() ? 'All Student Results' : 'My Academic Results';

  if (!isStaff() && rows.length > 0) {
    const avg = Number((rows.reduce((acc, r) => acc + Number(r.score), 0) / rows.length).toFixed(1));
    const passed = avg >= PASS_THRESHOLD;
    standingCard.hidden = false;
    standingCard.classList.toggle('is-fail', !passed);
    document.getElementById('standing-title').textContent = passed ? 'Passed Academic Year (ناجح)' : 'Did Not Pass Academic Year (راسب)';
    document.getElementById('standing-avg').textContent = `${avg}%`;
    const badge = document.getElementById('standing-badge');
    badge.textContent = passed ? 'PASSED' : 'FAILED';
    badge.className = `pill ${passed ? 'pill-pass' : 'pill-fail'}`;
  } else {
    standingCard.hidden = true;
  }

  if (rows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${isStaff() ? 6 : 3}" class="muted">No results recorded yet.</td></tr>`;
    summary.textContent = '0 entries';
    return;
  }

  const avg = (rows.reduce((acc, r) => acc + Number(r.score), 0) / rows.length).toFixed(1);
  summary.textContent = `${rows.length} records · Avg ${avg}%`;

  const studentName = (id) => {
    const found = db.users.students.find((s) => s.id === id);
    return found ? found.name : id;
  };

  tbody.innerHTML = rows.map((r) => {
    const passed = Number(r.score) >= PASS_THRESHOLD;
    return `
      <tr>
        ${isStaff() ? `<td class="mono">${escapeHtml(r.studentId)}</td><td>${escapeHtml(studentName(r.studentId))}</td>` : ''}
        <td>${escapeHtml(r.course)}</td>
        <td class="num-col">${escapeHtml(r.score)}</td>
        <td><span class="pill">${escapeHtml(r.grade)}</span></td>
        ${isStaff() ? `<td><span class="pill ${passed ? 'pill-pass' : 'pill-fail'}">${passed ? 'PASS' : 'FAIL'}</span></td>` : ''}
      </tr>
    `;
  }).join('');
}

function getPersonLabel(id) {
  const s = db.users.students.find((x) => x.id === id);
  if (s) return s.name;
  const f = db.users.staff.find((x) => x.id === id);
  return f ? f.name : id;
}

function renderMessages() {
  const list = document.getElementById('messages-list');
  const msgs = db.messages.filter((m) => m.fromId === session.user.id || m.toId === session.user.id).slice().reverse();
  document.getElementById('msg-count').textContent = `${msgs.length} message${msgs.length === 1 ? '' : 's'}`;
  if (msgs.length === 0) {
    list.innerHTML = '<div class="empty-state">No messages yet.</div>';
    return;
  }
  list.innerHTML = msgs.map((m) => {
    const outgoing = m.fromId === session.user.id;
    return `
      <article class="message-item ${outgoing ? 'is-outgoing' : ''}">
        <div class="message-meta">
          <span>${outgoing ? `To: ${escapeHtml(getPersonLabel(m.toId))}` : `From: ${escapeHtml(getPersonLabel(m.fromId))}`}</span>
          <span>${escapeHtml(m.timestamp)}</span>
        </div>
        <p>${escapeHtml(m.text)}</p>
      </article>
    `;
  }).join('');
}

function renderRoster() {
  if (!isStaff()) return;
  const tbody = document.getElementById('roster-tbody');
  document.getElementById('roster-count').textContent = `${db.users.students.length} students`;
  tbody.innerHTML = db.users.students.map((s) => `
    <tr>
      <td class="mono">${escapeHtml(s.id)}</td>
      <td>${escapeHtml(s.name)}</td>
      <td>${escapeHtml(s.department)}</td>
      <td class="mono">${escapeHtml(s.classLevel)}</td>
      <td>${escapeHtml(s.courses.join(', '))}</td>
    </tr>
  `).join('');
}

function renderCoursesCrud() {
  if (!isStaff()) return;
  const tbody = document.getElementById('courses-crud-tbody');
  document.getElementById('catalog-count').textContent = `${db.courses.length} courses`;
  tbody.innerHTML = db.courses.map((c) => `
    <tr>
      <td class="mono">${escapeHtml(c.code)}</td>
      <td>${escapeHtml(c.title)}</td>
      <td>${escapeHtml(c.department)}</td>
      <td class="num-col">${escapeHtml(c.credits)}</td>
      <td>
        <div class="table-actions">
          <button type="button" class="btn btn-outline btn-sm" data-edit-course="${escapeHtml(c.id)}">Edit</button>
          <button type="button" class="btn btn-danger-outline btn-sm" data-delete-course="${escapeHtml(c.id)}">Delete</button>
        </div>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit-course]').forEach((btn) => {
    btn.addEventListener('click', () => startEditCourse(btn.dataset.editCourse));
  });
  tbody.querySelectorAll('[data-delete-course]').forEach((btn) => {
    btn.addEventListener('click', () => deleteCourse(btn.dataset.deleteCourse));
  });
}

function startEditCourse(id) {
  const course = db.courses.find((c) => c.id === id);
  if (!course) return;
  document.getElementById('course-edit-id').value = course.id;
  document.getElementById('course-code').value = course.code;
  document.getElementById('course-title').value = course.title;
  document.getElementById('course-dept').value = course.department;
  document.getElementById('course-credits').value = course.credits;
  document.getElementById('course-form-title').textContent = `Edit Course (${course.code})`;
  document.getElementById('btn-save-course').textContent = 'Update Course';
  document.getElementById('btn-cancel-course-edit').hidden = false;
}

function resetCourseForm() {
  document.getElementById('form-course-crud').reset();
  document.getElementById('course-edit-id').value = '';
  document.getElementById('course-form-title').textContent = 'Add Course';
  document.getElementById('btn-save-course').textContent = 'Add Course';
  document.getElementById('btn-cancel-course-edit').hidden = true;
}

function deleteCourse(id) {
  if (!requireStaff('deleting courses')) return;
  db.courses = db.courses.filter((c) => c.id !== id);
  saveDb();
  populateAllSelects();
  renderAll();
  showToast('Course deleted.');
}

function renderAll() {
  renderFeed();
  renderCourses();
  renderAttendance();
  renderResults();
  renderMessages();
  if (isStaff()) {
    renderRoster();
    renderCoursesCrud();
  }
}

/* =========================================================
   EVENT WIRING
   ========================================================= */
document.addEventListener('DOMContentLoaded', async () => {
  bindThemeToggles();
  bindPasswordToggles();
  db = await loadInitialDb();
  bindAuthTabs();

  document.getElementById('form-student-login').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('student-id').value.trim();
    const pass = document.getElementById('student-password').value;
    const err = document.getElementById('student-error');

    const user = db.users.students.find((s) => s.id.toUpperCase() === id.toUpperCase() && s.password === pass);
    if (!user) {
      err.textContent = 'Invalid Student ID or password.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    enterWorkspace('student', user);
  });

  document.getElementById('form-staff-login').addEventListener('submit', (e) => {
    e.preventDefault();
    const id = document.getElementById('staff-id').value.trim();
    const pass = document.getElementById('staff-password').value;
    const err = document.getElementById('staff-error');

    const user = db.users.staff.find((s) => s.id.toLowerCase() === id.toLowerCase() && s.password === pass);
    if (!user) {
      err.textContent = 'Invalid Staff ID or password.';
      err.hidden = false;
      return;
    }
    err.hidden = true;
    enterWorkspace('staff', user);
  });

  document.querySelectorAll('.nav-link').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.getElementById('btn-logout').addEventListener('click', logout);

  document.getElementById('filter-course').addEventListener('change', renderFeed);
  document.getElementById('filter-type').addEventListener('change', renderFeed);
  document.getElementById('att-student').addEventListener('change', populateAttendanceSessions);

  document.getElementById('form-message').addEventListener('submit', (e) => {
    e.preventDefault();
    const toId = document.getElementById('msg-recipient').value;
    const text = document.getElementById('msg-text').value.trim();
    if (!text) return;
    db.messages.push({ id: `MSG-${String(db.messages.length + 1).padStart(2, '0')}`, fromId: session.user.id, toId, text, timestamp: nowTimestamp() });
    saveDb();
    document.getElementById('msg-text').value = '';
    renderMessages();
    showToast('Message sent.');
  });

  document.getElementById('form-register-student').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('student registration')) return;
    const name = document.getElementById('reg-name').value.trim();
    const id = document.getElementById('reg-id').value.trim().toUpperCase();
    const password = document.getElementById('reg-password').value.trim();
    const classLevel = document.getElementById('reg-class').value.trim();
    const department = document.getElementById('reg-department').value;
    const rawCourses = document.getElementById('reg-courses').value.trim();
    const feedback = document.getElementById('reg-feedback');

    if (db.users.students.some((s) => s.id.toUpperCase() === id)) {
      feedback.textContent = `Student ID ${id} already exists.`;
      feedback.hidden = false;
      return;
    }

    const courses = rawCourses
      ? rawCourses.split(',').map((c) => c.trim()).filter(Boolean)
      : db.courses.filter((c) => c.department === department).slice(0, 3).map((c) => c.title);

    db.users.students.push({ id, password, name, department, classLevel, courses });
    saveDb();
    e.target.reset();
    feedback.textContent = `Registered ${name}. Login ready — ID: ${id} / Password: ${password}`;
    feedback.hidden = false;

    populateAllSelects();
    renderAll();
    showToast(`Student ${id} can now log in.`);
  });

  document.getElementById('form-add-department').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('adding departments')) return;
    const name = document.getElementById('dept-name').value.trim();
    const sessions = document.getElementById('dept-sessions').value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 3);
    const feedback = document.getElementById('dept-feedback');
    if (db.departments.some((d) => d.name.toLowerCase() === name.toLowerCase())) {
      feedback.textContent = `Department "${name}" already exists.`;
      feedback.hidden = false;
      return;
    }
    db.departments.push({ name, sessions });
    saveDb();
    e.target.reset();
    feedback.textContent = `Added department "${name}" with ${sessions.length} session(s).`;
    feedback.hidden = false;
    populateAllSelects();
    renderCourses();
    showToast('Department added.');
  });

  document.getElementById('form-add-session').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('adding sessions')) return;
    const deptName = document.getElementById('sess-dept').value;
    const title = document.getElementById('sess-title').value.trim();
    const dept = db.departments.find((d) => d.name === deptName);
    if (!dept) return;
    dept.sessions.push(title);
    saveDb();
    e.target.reset();
    const feedback = document.getElementById('sess-feedback');
    feedback.textContent = `Added "${title}" to ${deptName}.`;
    feedback.hidden = false;
    populateAttendanceSessions();
    renderCourses();
    showToast('Session added.');
  });

  document.getElementById('form-course-crud').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('managing courses')) return;
    const editId = document.getElementById('course-edit-id').value;
    const code = document.getElementById('course-code').value.trim().toUpperCase();
    const title = document.getElementById('course-title').value.trim();
    const department = document.getElementById('course-dept').value;
    const credits = Number(document.getElementById('course-credits').value);
    const feedback = document.getElementById('course-feedback');

    if (editId) {
      const target = db.courses.find((c) => c.id === editId);
      if (target) {
        target.code = code;
        target.title = title;
        target.department = department;
        target.credits = credits;
      }
      feedback.textContent = `Updated course ${code}.`;
    } else {
      db.courses.push({ id: `C-${Date.now()}`, code, title, department, credits });
      feedback.textContent = `Added course ${code} — ${title}.`;
    }
    feedback.hidden = false;
    saveDb();
    resetCourseForm();
    populateAllSelects();
    renderAll();
    showToast(editId ? 'Course updated.' : 'Course added.');
  });

  document.getElementById('btn-cancel-course-edit').addEventListener('click', resetCourseForm);

  document.getElementById('form-attendance').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('recording attendance')) return;
    const studentId = document.getElementById('att-student').value;
    const sessionName = document.getElementById('att-session').value;
    const attended = Number(document.getElementById('att-attended').value);
    const total = Number(document.getElementById('att-total').value);
    const existing = db.attendance.find((a) => a.studentId === studentId && a.session === sessionName);
    if (existing) {
      existing.attended = attended;
      existing.total = total;
    } else {
      db.attendance.push({ studentId, session: sessionName, attended, total });
    }
    saveDb();
    const pct = total > 0 ? Math.round((attended / total) * 100) : 0;
    const feedback = document.getElementById('att-feedback');
    feedback.textContent = `Saved ${attended}/${total} (${pct}%) for ${studentId}.`;
    feedback.hidden = false;
    renderAttendance();
    showToast('Attendance updated.');
  });

  document.getElementById('form-publish-feed').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('publishing feed items')) return;
    const type = document.getElementById('pub-type').value;
    const course = document.getElementById('pub-course').value;
    const title = document.getElementById('pub-title').value.trim();
    const summary = document.getElementById('pub-summary').value.trim();
    db.feed.unshift({ id: `FD-${String(db.feed.length + 1).padStart(2, '0')}`, type, course, title, summary, date: nowTimestamp(), author: session.user.name });
    saveDb();
    e.target.reset();
    const feedback = document.getElementById('pub-feedback');
    feedback.textContent = `Published "${title}" to the News Feed.`;
    feedback.hidden = false;
    renderFeed();
    renderCourses();
    showToast('Feed item published.');
  });

  document.getElementById('form-edit-grade').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!requireStaff('editing grades')) return;
    const studentId = document.getElementById('grade-student').value;
    const course = document.getElementById('grade-course').value;
    const score = Number(document.getElementById('grade-score').value);
    const customLetter = document.getElementById('grade-letter').value.trim().toUpperCase();
    const grade = customLetter || scoreToLetter(score);
    const existing = db.results.find((r) => r.studentId === studentId && r.course.toLowerCase() === course.toLowerCase());
    if (existing) {
      existing.score = score;
      existing.grade = grade;
    } else {
      db.results.push({ studentId, course, score, grade });
    }
    saveDb();
    e.target.reset();
    const feedback = document.getElementById('grade-feedback');
    feedback.textContent = `Saved ${course}: ${score} (${grade}) for ${studentId}.`;
    feedback.hidden = false;
    renderResults();
    showToast('Result ledger updated.');
  });

  document.getElementById('btn-export-json').addEventListener('click', () => {
    if (!requireStaff('exporting data')) return;
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'data.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported current state as data.json');
  });

  document.getElementById('btn-reset-data').addEventListener('click', async () => {
    if (!requireStaff('resetting demo data')) return;
    localStorage.removeItem(STORAGE_KEY);
    db = await loadInitialDb();
    populateAllSelects();
    renderAll();
    showToast('Demo data restored.');
  });
});