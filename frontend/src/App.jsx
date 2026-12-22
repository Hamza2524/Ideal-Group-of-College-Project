import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowRight, ArrowUpRight, Bell, BookOpen, Building2, Download, FileText, Home,
  CalendarDays, ChartNoAxesCombined, Check, ChevronDown, ChevronLeft, ChevronRight,
  ClipboardList, Clock3, GraduationCap, LayoutDashboard, LibraryBig, LogOut, Menu,
  MoreHorizontal, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Users, Wallet,
  X
} from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api, downloadFile, downloadStudentSpreadsheet, resources } from "./api.js";

const iconMap = {
  dashboard: LayoutDashboard, students: Users, teachers: GraduationCap, departments: Building2,
  courses: BookOpen, attendance: CalendarDays, examinations: ClipboardList, assignments: ClipboardList,
  results: ChartNoAxesCombined, fees: Wallet, semesters: CalendarDays, timetable: Clock3,
  library: LibraryBig, documents: FileText, notices: Bell
};
const adminNav = ["dashboard", ...Object.keys(resources), "reports"];
const teacherNav = ["dashboard", "courses", "enrollments", "students", "attendance", "examinations", "assignments", "results", "timetable", "library", "documents", "notices"];
const studentNav = ["dashboard", "courses", "enrollments", "attendance", "examinations", "assignments", "results", "fees", "timetable", "library", "documents", "notices"];
function getTrendData(rows = []) {
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  const now = new Date();
  return Array.from({ length: 9 }, (_, index) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 8 + index, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
    return { month: date.toLocaleDateString(undefined, { month: "short", timeZone: "UTC" }), students: counts.get(key) || 0 };
  });
}

function initials(name = "") {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
}

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") return value.name || value.user?.name || value.title || value.code || value.studentId || value.email || "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "string" && /^\d{4}-\d\d-\d\d/.test(value)) {
    return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }
  return String(value);
}

function relationLabel(record) {
  return record.user?.name || record.name || record.title || record.code || record.studentId || record.employeeId || record._id;
}

function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", studentId: "", cnic: "", email: "", password: "", confirmPassword: "", phone: "", program: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (mode === "register" && form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api(`/auth/${mode}`, { method: "POST", body: JSON.stringify(form) });
      localStorage.setItem("campus-token", result.token);
      onAuth(result.user);
    } catch (issue) {
      setError(issue.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <a className="brand brand-light" href="#home"><span className="brand-mark"><img src="/ideal-college-logo.jpg" alt="" /></span><span className="brand-name">Ideal Group Of College</span></a>
        <div className="story-copy">
          <span className="eyebrow"><span className="eyebrow-dot" /> YOUR NEXT CHAPTER STARTS HERE</span>
          <h1>Learn. Lead.<br /><em>Belong here.</em></h1>
          <p>Your campus community, courses, and academic journey—all in one place.</p>
        </div>
        <div className="story-foot"><ShieldCheck size={16} /> A connected campus, made simple.</div>
        <div className="auth-orb orb-one" /><div className="auth-orb orb-two" />
      </section>
      <section className="auth-form-side">
        <div className="auth-topline"><span>UNIVERSITY PORTAL</span><span>2026 / 27</span></div>
        <div className="auth-card">
          <div className="auth-welcome"><div className="welcome-icon"><Sparkles size={18} /></div><h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2><p>{mode === "login" ? "Your campus, right where you left it." : "Join our campus community to get started."}</p></div>
          <div className="auth-tabs"><button className={mode === "login" ? "selected" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button><button className={mode === "register" ? "selected" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button></div>
          {error && <div className="alert error-alert">{error}</div>}
          <form onSubmit={submit} className={`auth-fields auth-fields-${mode}`}>
            {mode === "register" && <>
              <label>Full name<input required minLength="2" maxLength="100" autoComplete="name" placeholder="Your name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
              <label>Student ID<input required minLength="2" maxLength="32" pattern="[A-Za-z0-9][A-Za-z0-9_\-]{1,31}" placeholder="e.g. STU-2026-001" value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} /></label>
              <label>CNIC<input required inputMode="numeric" autoComplete="off" pattern="([0-9]{13}|[0-9]{5}-[0-9]{7}-[0-9])" placeholder="12345-1234567-1" value={form.cnic} onChange={(e) => setForm({ ...form, cnic: e.target.value })} /></label>
              <label>Phone number<input required type="tel" inputMode="tel" autoComplete="tel" maxLength="20" pattern="\+?[0-9][0-9\s]{5,18}[0-9]" placeholder="+92 300 1234567" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></label>
            </>}
            <label className={mode === "register" ? "auth-field-wide" : ""}>Email address<input required type="email" autoComplete="email" placeholder={mode === "login" ? "Your campus email" : "name@university.edu"} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
            <label>Password<input required minLength="8" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder="At least 8 characters" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></label>
            {mode === "register" && <>
              <label>Confirm password<input required minLength="8" type="password" autoComplete="new-password" placeholder="Re-enter your password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} /></label>
              <label className="auth-field-wide">Program of interest <span className="optional">OPTIONAL</span><input placeholder="e.g. BSc Computer Science" value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })} /></label>
            </>}
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in to your account" : "Create student account"} <ArrowRight size={16} /></button>
          </form>
          {mode === "login" && <p className="auth-role-hint">Admin: @admin.com · Teacher: @teacher.com</p>}
          <p className="auth-note"><ShieldCheck size={14} /> Your information is protected and secure.</p>
        </div>
        <p className="auth-copyright">© 2026 Ideal Group Of College · Help & support</p>
      </section>
    </main>
  );
}

function Sidebar({ user, active, onNavigate, onLogout, open, onClose }) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const nav = user.role === "admin" ? adminNav : user.role === "teacher" ? teacherNav : studentNav;
  const heading = user.role === "admin" ? "ADMINISTRATION" : user.role === "teacher" ? "FACULTY PORTAL" : "STUDENT PORTAL";
  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    function closeOnOutsideClick(event) {
      if (event.target instanceof Element && !event.target.closest(".account-menu-wrap")) setAccountMenuOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);
  return (
    <>
      {open && <button className="mobile-backdrop" aria-label="Close navigation" onClick={onClose} />}
      <aside className={`sidebar ${open ? "sidebar-open" : ""}`}>
        <a href="#home" className="brand"><span className="brand-mark"><img src="/ideal-college-logo.jpg" alt="" /></span><span className="brand-name">Ideal Group Of College</span></a>
        <div className="campus-switch"><div className="campus-seal"><img src="/ideal-college-logo.jpg" alt="" /></div><div><strong>Ideal Group Of College</strong><small>College portal</small></div><ChevronDown size={15} /></div>
        <span className="nav-heading">{heading}</span>
        <nav className="side-nav">
          {nav.map((key) => {
            const title = key === "dashboard" ? "Overview" : key === "reports" ? "Reports" : resources[key]?.title || key;
            const Icon = iconMap[key] || ChartNoAxesCombined;
            return <button key={key} className={`nav-item ${active === key ? "active" : ""}`} onClick={() => { onNavigate(key); onClose(); }}><Icon size={17} strokeWidth={1.8} /><span>{title}</span>{key === "notices" && <i className="nav-ping" />}</button>;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card"><div className="help-symbol"><Sparkles size={16} /></div><strong>Need a hand?</strong><p>Our campus team is here to help.</p><button onClick={() => onNavigate("notices")}>Get support <ArrowRight size={13} /></button></div>
          <div className="account-menu-wrap">
            <button className="user-card-trigger" aria-expanded={accountMenuOpen} aria-haspopup="menu" onClick={() => setAccountMenuOpen((isOpen) => !isOpen)}>
              <div className="avatar">{initials(user.name)}</div>
              <span className="user-identity"><strong>{user.name}</strong><small>{user.role}</small></span>
              <ChevronDown className={`account-chevron ${accountMenuOpen ? "expanded" : ""}`} size={15} />
            </button>
            {accountMenuOpen && <div className="account-dropdown" role="menu" aria-label="Account options">
              <button role="menuitem" onClick={() => { setAccountMenuOpen(false); onNavigate("dashboard"); }}><Home size={15} /> Home</button>
              <button role="menuitem" onClick={() => { setAccountMenuOpen(false); onNavigate("dashboard"); }}><LayoutDashboard size={15} /> Dashboard</button>
              <div className="account-menu-divider" />
              <button role="menuitem" className="account-signout" onClick={() => { setAccountMenuOpen(false); onLogout(); }}><LogOut size={15} /> Sign out</button>
            </div>}
          </div>
        </div>
      </aside>
    </>
  );
}

function Header({ user, title, onMenu, onSearch, search, onNotices, onNavigate, onLogout }) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  useEffect(() => {
    if (!accountMenuOpen) return undefined;
    function closeOnOutsideClick(event) {
      if (event.target instanceof Element && !event.target.closest(".top-account-menu-wrap")) setAccountMenuOpen(false);
    }
    function closeOnEscape(event) {
      if (event.key === "Escape") setAccountMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [accountMenuOpen]);

  const menuItems = [
    ["dashboard", "Home", Home],
    ["attendance", "Attendance", CalendarDays],
    ["examinations", "Quizzes", ClipboardList],
    ["assignments", "Assignments", ClipboardList]
  ];
  return <header className="topbar"><button className="mobile-menu" onClick={onMenu} aria-label="Open navigation"><Menu size={20} /></button><div className="breadcrumb"><span>Campus</span><ChevronRight size={14} /><strong>{title}</strong></div><div className="top-actions"><div className="search-wrap"><Search size={16} /><input placeholder="Search campus records..." value={search} onChange={(e) => onSearch(e.target.value)} /><kbd>⌘ K</kbd></div><button className="icon-button notification-button" aria-label="Open notices" onClick={onNotices}><Bell size={18} /><i /></button><div className="top-divider" /><div className="top-account-menu-wrap"><button className="top-user" aria-label="Account options" aria-expanded={accountMenuOpen} aria-haspopup="menu" onClick={() => setAccountMenuOpen((isOpen) => !isOpen)}><div className="avatar avatar-small">{initials(user.name)}</div><ChevronDown className={`account-chevron ${accountMenuOpen ? "expanded" : ""}`} size={14} /></button>{accountMenuOpen && <div className="account-dropdown top-account-dropdown" role="menu" aria-label="Account options">{menuItems.map(([target, label, Icon]) => <button key={target} role="menuitem" onClick={() => { setAccountMenuOpen(false); onNavigate(target); }}><Icon size={15} /> {label}</button>)}<div className="account-menu-divider" /><button role="menuitem" className="account-signout" onClick={() => { setAccountMenuOpen(false); onLogout(); }}><LogOut size={15} /> Sign out</button></div>}</div></div></header>;
}

function StatCard({ label, value, detail, Icon, trend, tone = "blue" }) {
  return <article className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={18} strokeWidth={1.9} /></div><span className="stat-label">{label}</span><div className="stat-value">{value ?? "—"}</div><div className="stat-detail">{trend && <span className={`trend ${trend.startsWith("-") ? "down" : ""}`}><ArrowUpRight size={13} />{trend}</span>}<span>{detail}</span></div></article>;
}

function Dashboard({ user, data, loading, onNavigate }) {
  const role = user.role;
  const stats = data?.stats || {};
  const greeting = new Date().getHours() < 12 ? "Good morning" : new Date().getHours() < 18 ? "Good afternoon" : "Good evening";
  if (loading) return <div className="loading-panel"><span className="spinner" /> Loading your campus overview…</div>;
  if (role === "admin") {
    const cards = [
      ["Total students", stats.students, "Registered student accounts", Users, null, "blue"],
      ["Faculty members", stats.teachers, "Across all departments", GraduationCap, null, "violet"],
      ["Active courses", stats.courses, "Across departments", BookOpen, null, "amber"],
      ["Fee collection", `$${Number(stats.revenue || 0).toLocaleString()}`, `${stats.pendingFees || 0} pending payments`, Wallet, null, "green"]
    ];
    return <div className="page-content dashboard-content">
      <div className="welcome-row"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-dot" /> {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" }).toUpperCase()}</div><h1>{greeting}, {user.name.split(" ")[0]} <span className="wave">✳</span></h1><p>Here’s what’s happening across your campus today.</p></div><button className="button button-dark" onClick={() => onNavigate("students")}><Plus size={16} /> Add a student</button></div>
      <div className="stat-grid">{cards.map(([label, value, detail, Icon, trend, tone]) => <StatCard key={label} {...{ label, value, detail, Icon, trend, tone }} />)}</div>
      <div className="dashboard-grid">
        <section className="panel enrollment-panel"><div className="panel-heading"><div><span className="section-kicker">CAMPUS GROWTH</span><h2>Student enrollment</h2><p>New student registrations by month.</p></div><span className="select-pill">Last 9 months</span></div><div className="chart-summary"><strong>{Number(stats.students || 0).toLocaleString()}</strong><span>registered students</span></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={getTrendData(data?.enrollmentTrend)} margin={{ top: 10, right: 6, left: -20, bottom: 0 }}><defs><linearGradient id="enrollFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#526bdb" stopOpacity={0.17} /><stop offset="95%" stopColor="#526bdb" stopOpacity={0} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#edf0f5" strokeDasharray="3 5" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#98a1b2", fontSize: 11 }} dy={10} /><YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#98a1b2", fontSize: 11 }} /><Tooltip contentStyle={{ borderRadius: 12, border: "1px solid #eef0f5", boxShadow: "0 8px 24px #17294512", fontSize: 12 }} /><Area type="monotone" dataKey="students" name="New students" stroke="#6075da" strokeWidth={2.5} fill="url(#enrollFill)" activeDot={{ r: 5, fill: "#6075da", stroke: "#fff", strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div><div className="chart-footer"><span><i className="legend-dot" /> New registrations</span><span>Last 9 months</span></div></section>
        <section className="panel activity-panel"><div className="panel-heading"><div><span className="section-kicker">CAMPUS PULSE</span><h2>Quick overview</h2></div><button className="more-button" aria-label="Open reports" onClick={() => onNavigate("reports")}><MoreHorizontal size={19} /></button></div><div className="overview-list"><div className="overview-item"><div className="overview-icon pale-violet"><Building2 size={17} /></div><div><strong>{stats.departments ?? 0} departments</strong><span>Academic communities</span></div><span className="overview-arrow"><ArrowUpRight size={15} /></span></div><div className="overview-item"><div className="overview-icon pale-green"><Wallet size={17} /></div><div><strong>{stats.pendingFees ?? 0} pending fees</strong><span>Awaiting payment</span></div><span className="status-live">Needs attention</span></div><div className="overview-item"><div className="overview-icon pale-amber"><Users size={17} /></div><div><strong>{data?.recentStudents?.length || 0} recent admissions</strong><span>Latest student accounts</span></div><span className="overview-arrow"><ArrowUpRight size={15} /></span></div></div><div className="pulse-note"><div className="pulse-note-icon"><Activity size={15} /></div><p><strong>Campus is looking good.</strong><br />All systems are up to date.</p><Check size={16} className="pulse-check" /></div></section>
      </div>
      <div className="lower-grid"><section className="panel admissions-panel"><div className="panel-heading"><div><span className="section-kicker">YOUR COMMUNITY</span><h2>Recent admissions</h2></div><button className="text-button" onClick={() => onNavigate("students")}>All students <ArrowRight size={14} /></button></div><div className="table-scroll"><table><thead><tr><th>STUDENT</th><th>STUDENT ID</th><th>PROGRAM</th><th>YEAR</th><th>STATUS</th></tr></thead><tbody>{(data?.recentStudents || []).map((student) => <tr key={student._id}><td><div className="table-person"><div className="avatar avatar-tiny">{initials(student.user?.name)}</div><span><strong>{student.user?.name || "Student"}</strong><small>{student.user?.email}</small></span></div></td><td>{student.studentId}</td><td>{student.program || "—"}</td><td>Year {student.year || 1}</td><td><span className="badge badge-green">Enrolled</span></td></tr>)}{!data?.recentStudents?.length && <tr><td colSpan="5" className="empty-inline">No admissions yet. Newly registered students will appear here.</td></tr>}</tbody></table></div></section><section className="panel notices-panel"><div className="panel-heading"><div><span className="section-kicker">CAMPUS BULLETIN</span><h2>Latest notices</h2></div><button className="more-button" onClick={() => onNavigate("notices")} aria-label="View all notices"><ArrowRight size={16} /></button></div><div className="notice-list">{(data?.notices || []).map((notice, index) => <article className="notice-item" key={notice._id}><div className={`notice-mark notice-mark-${index % 3}`}><Bell size={15} /></div><div><strong>{notice.title}</strong><p>{notice.message}</p><small>{new Date(notice.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small></div></article>)}{!data?.notices?.length && <p className="empty-inline">No notices have been published.</p>}</div></section></div>
    </div>;
  }
  const student = role === "student";
  const cards = student ? [
    ["Enrolled courses", stats.courses, "This semester", BookOpen, null, "blue"],
    ["Attendance", `${stats.attendance || 0}%`, "Present this term", CalendarDays, null, "green"],
    ["Results posted", stats.results, "Examination results", ChartNoAxesCombined, null, "violet"],
    ["Fee payments", stats.pendingFees ? `${stats.pendingFees} due` : "All clear", "Outstanding balances", Wallet, null, "amber"]
  ] : [
    ["Assigned courses", stats.courses, "Your teaching schedule", BookOpen, null, "blue"],
    ["Students on campus", stats.students, "Across all programs", Users, null, "violet"],
    ["Upcoming examinations", stats.examinations, "Scheduled assessments", ClipboardList, null, "amber"],
    ["Academic year", "2026 / 27", "Fall semester", CalendarDays, null, "green"]
  ];
  return <div className="page-content dashboard-content"><div className="welcome-row"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-dot" /> YOUR CAMPUS, AT A GLANCE</div><h1>{greeting}, {user.name.split(" ")[0]} <span className="wave">✳</span></h1><p>{student ? "Your learning journey is looking good. Here’s your latest update." : "Here’s your teaching overview for this semester."}</p></div><div className="term-pill"><CalendarDays size={15} /> Fall semester <ChevronDown size={13} /></div></div><div className="stat-grid">{cards.map(([label, value, detail, Icon, trend, tone]) => <StatCard key={label} {...{ label, value, detail, Icon, trend, tone }} />)}</div>
    <div className="dashboard-grid"><section className="panel enrollment-panel"><div className="panel-heading"><div><span className="section-kicker">{student ? "YOUR STUDIES" : "TEACHING OVERVIEW"}</span><h2>{student ? "Your courses" : "Your assigned courses"}</h2><p>{student ? "Your classes for the current semester." : "The courses you are teaching this term."}</p></div><button className="text-button" onClick={() => onNavigate("courses")}>View all <ArrowRight size={14} /></button></div><div className="course-list">{(student ? (data?.enrollments || []).map((e) => e.course) : data?.teacher?.courses || []).map((course) => <div className="course-row" key={course._id}><div className="course-code">{course.code?.slice(0, 2) || "CS"}</div><div className="course-info"><strong>{course.name}</strong><span>{course.code} · {course.credits || 3} credits</span></div><span className="badge badge-blue">{course.semester || "Fall 2026"}</span><ChevronRight size={16} className="course-chevron" /></div>)}{!(student ? data?.enrollments?.length : data?.teacher?.courses?.length) && <div className="empty-block"><BookOpen size={24} /><span>No courses to show yet.</span></div>}</div></section><section className="panel notices-panel"><div className="panel-heading"><div><span className="section-kicker">CAMPUS BULLETIN</span><h2>Latest notices</h2></div><button className="more-button" onClick={() => onNavigate("notices")} aria-label="View all notices"><ArrowRight size={16} /></button></div><div className="notice-list">{(data?.notices || []).map((notice, index) => <article className="notice-item" key={notice._id}><div className={`notice-mark notice-mark-${index % 3}`}><Bell size={15} /></div><div><strong>{notice.title}</strong><p>{notice.message}</p><small>{new Date(notice.publishedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</small></div></article>)}{!data?.notices?.length && <p className="empty-inline">No notices have been published.</p>}</div></section></div>
    {student && <div className="lower-grid"><section className="panel admissions-panel"><div className="panel-heading"><div><span className="section-kicker">ACADEMIC RECORD</span><h2>Recent results</h2></div><button className="text-button" onClick={() => onNavigate("results")}>All results <ArrowRight size={14} /></button></div><div className="table-scroll"><table><thead><tr><th>EXAMINATION</th><th>COURSE</th><th>MARKS</th><th>GRADE</th></tr></thead><tbody>{(data?.results || []).map((result) => <tr key={result._id}><td>{result.examination?.title || "Examination"}</td><td>{displayValue(result.examination?.course)}</td><td>{result.marks} / {result.examination?.totalMarks || "—"}</td><td><span className="badge badge-green">{result.grade || "—"}</span></td></tr>)}{!data?.results?.length && <tr><td className="empty-inline" colSpan="4">Your results will appear here when they're published.</td></tr>}</tbody></table></div></section><section className="panel notices-panel profile-panel"><span className="section-kicker">STUDENT PROFILE</span><h2>Your details</h2><div className="profile-identity"><div className="avatar avatar-large">{initials(user.name)}</div><div><strong>{user.name}</strong><span>{data?.student?.program || "Student"}</span></div></div><div className="profile-detail"><span>Student ID</span><strong>{data?.student?.studentId || "—"}</strong></div><div className="profile-detail"><span>Department</span><strong>{displayValue(data?.student?.department)}</strong></div><div className="profile-detail"><span>Academic year</span><strong>Year {data?.student?.year || 1}</strong></div></section></div>}</div>;
}

function AssignmentWorkModal({ assignment, user, onClose, onError }) {
    const [submissions, setSubmissions] = useState([]);
    const [file, setFile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [busyId, setBusyId] = useState("");

    const loadSubmissions = useCallback(async () => {
      setLoading(true);
      try {
        setSubmissions(await api(`/assignments/${assignment._id}/submissions`));
      } catch (issue) {
        onError(issue.message);
      } finally {
        setLoading(false);
      }
    }, [assignment._id, onError]);

    useEffect(() => { loadSubmissions(); }, [loadSubmissions]);

    async function submitWork(event) {
      event.preventDefault();
      if (!file) return;
      setSaving(true);
      try {
        const body = new FormData();
        body.append("file", file);
        await api(`/assignments/${assignment._id}/submissions`, { method: "POST", body });
        setFile(null);
        await loadSubmissions();
      } catch (issue) {
        onError(issue.message);
      } finally {
        setSaving(false);
      }
    }

    async function gradeSubmission(event, submission) {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      const marks = Number(formData.get("marks"));
      const feedback = String(formData.get("feedback") || "");
      setBusyId(submission._id);
      try {
        await api(`/assignments/${assignment._id}/submissions/${submission._id}`, {
          method: "PATCH",
          body: JSON.stringify({ marks, feedback })
        });
        await loadSubmissions();
      } catch (issue) {
        onError(issue.message);
      } finally {
        setBusyId("");
      }
    }

    async function download(fileInfo) {
      try {
        await downloadFile(fileInfo._id, fileInfo.originalName);
      } catch (issue) {
        onError(issue.message);
      }
    }

    return <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="form-modal assignment-modal">
        <div className="modal-heading"><div><span className="section-kicker">{user.role === "student" ? "YOUR SUBMISSION" : "ASSESSMENT REVIEW"}</span><h2>{assignment.title}</h2><p>{displayValue(assignment.course)} · Due {new Date(assignment.dueDate).toLocaleString()} · {assignment.maxMarks} marks</p></div><button className="more-button" onClick={onClose} aria-label="Close assignment"><X size={18} /></button></div>
        <p className="assignment-instructions">{assignment.instructions}</p>
        {user.role === "student" && <form className="submission-upload" onSubmit={submitWork}>
          <label>Upload your work (PDF, Office, PNG, JPG · max 20 MB)<input type="file" accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg" required onChange={(event) => setFile(event.target.files?.[0] || null)} /></label>
          <button className="button button-dark" disabled={saving || !file}>{saving ? "Submitting…" : submissions.length ? "Replace submission" : "Submit assignment"} <ArrowRight size={15} /></button>
        </form>}
        <div className="submission-list-heading"><strong>{user.role === "student" ? "Submission status" : "Student submissions"}</strong><span>{loading ? "Loading…" : `${submissions.length} ${submissions.length === 1 ? "submission" : "submissions"}`}</span></div>
        {loading ? <div className="empty-inline"><span className="spinner" /> Loading submissions…</div> : submissions.length ? <div className="submission-list">{submissions.map((submission) => <article className="submission-row" key={submission._id}>
          <div className="submission-file"><div className="file-mark"><FileText size={17} /></div><div><strong>{submission.student?.user?.name || "Your work"}</strong><span>{submission.file?.originalName || "Submitted file"} · {new Date(submission.submittedAt).toLocaleString()}</span></div><button className="download-button" onClick={() => download(submission.file)} aria-label={`Download ${submission.file?.originalName || "submission"}`}><Download size={15} /></button></div>
          {submission.marks !== undefined && <div className="graded-note"><span className="badge badge-green">{submission.marks} / {assignment.maxMarks}</span>{submission.feedback && <span>{submission.feedback}</span>}</div>}
          {user.role !== "student" && <form className="grade-form" onSubmit={(event) => gradeSubmission(event, submission)}><label>Marks<input name="marks" type="number" min="0" max={assignment.maxMarks} step="0.5" required defaultValue={submission.marks ?? ""} placeholder={`0–${assignment.maxMarks}`} /></label><label>Feedback<input name="feedback" maxLength="5000" defaultValue={submission.feedback || ""} placeholder="Feedback for the student" /></label><button className="button button-dark" disabled={busyId === submission._id}>{busyId === submission._id ? "Saving…" : "Save grade"}</button></form>}
        </article>)}</div> : <p className="empty-inline">{user.role === "student" ? "You haven't submitted this assignment yet." : "No student submissions yet."}</p>}
        <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Close</button></div>
      </section>
    </div>;
}

function ResourcePage({ name, user, searchTerm }) {
  const config = resources[name];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null);
  const [activeAssignment, setActiveAssignment] = useState(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [relatedOptions, setRelatedOptions] = useState({});
  const canWrite = user.role === "admin" || (user.role === "teacher" && ["attendance", "results", "examinations", "assignments", "library", "documents", "notices"].includes(name));
  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRows(await api(`/${name}`));
    } catch (issue) {
      setError(issue.message);
    } finally {
      setLoading(false);
    }
  }, [name]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!modal) return undefined;
    let active = true;
    const relatedResources = [...new Set(config.fields
      .filter((field) => !(name === "library" && user.role === "teacher" && ["available", "issuedTo"].includes(field.key)))
      .map((field) => field.relation || field.optionsResource)
      .filter(Boolean))];
    setRelatedOptions({});
    Promise.all(relatedResources.map(async (resource) => [resource, await api(`/${resource}`)]))
      .then((entries) => {
        if (active) setRelatedOptions(Object.fromEntries(entries));
      })
      .catch((issue) => {
        if (active) setError(issue.message);
      });
    return () => { active = false; };
  }, [modal, config.fields]);
  const filtered = useMemo(() => {
    const needle = searchTerm.toLowerCase();
    return rows.filter((row) => JSON.stringify(row).toLowerCase().includes(needle));
  }, [rows, searchTerm]);
  const columns = useMemo(() => {
    if (!rows.length) return config.fields.filter((field) => !field.createOnly).slice(0, 5).map((field) => field.key);
    const preferred = name === "students" ? ["user", "studentId", ...(user.role === "admin" ? ["cnic"] : []), "program", "year"] :
      name === "teachers" ? ["user", "employeeId", "title"] :
      name === "courses" ? ["name", "code", "department", "teacher", "credits"] :
      name === "enrollments" ? ["student", "course", "semester", "status"] :
      name === "attendance" ? ["student", "course", "date", "status"] :
      name === "examinations" ? ["title", "course", "date", "type"] :
      name === "assignments" ? ["title", "course", "dueDate", "maxMarks"] :
      name === "results" ? ["student", "examination", "marks", "grade"] :
      name === "fees" ? ["student", "description", "amount", "dueDate", "status"] :
      name === "semesters" ? ["name", "academicYear", "startDate", "endDate", "status"] :
      name === "timetable" ? ["course", "day", "startTime", "endTime", "room"] :
      name === "library" ? ["title", "author", "category", "available"] :
      name === "documents" ? ["title", "course", "file"] :
      name === "notices" ? ["title", "audience", "publishedAt"] : Object.keys(rows[0]);
    return preferred.filter((key) => (key === "cnic" && user.role === "admin") || key in rows[0]);
  }, [rows, config.fields, name, user.role]);
  const titleFor = (key) => key === "user" ? "Name" : key === "student" ? "Student" : key === "course" ? "Course" : key === "examination" ? "Examination" : key === "publishedAt" ? "Published" : key.charAt(0).toUpperCase() + key.slice(1);

  async function saveRecord(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    const formData = new FormData(event.currentTarget);
    const body = Object.fromEntries([...formData.entries()].filter(([, value]) => value !== ""));
    for (const field of config.fields) if (field.type === "number" && body[field.key] !== undefined) body[field.key] = Number(body[field.key]);
    try {
      if (name === "documents") {
        const uploadBody = new FormData();
        uploadBody.append("title", String(body.title || ""));
        uploadBody.append("course", String(body.course || ""));
        uploadBody.append("file", body.file);
        await api("/documents/upload", { method: "POST", body: uploadBody });
      } else {
        await api(`/${name}${modal?.id ? `/${modal.id}` : ""}`, {
          method: modal?.id ? "PUT" : "POST", body: JSON.stringify(body)
        });
      }
      setModal(null);
      await load();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setSaving(false);
    }
  }

  async function deleteRecord(row) {
    const label = displayValue(row.name || row.title || row.code || row.studentId);
    const consequences = name === "students"
      ? " The login account, profile, enrollments, attendance, results, fees, and active book loans will also be removed."
      : name === "teachers"
        ? " The login account and profile will be removed; assigned courses will remain but become unassigned."
        : name === "assignments"
          ? " Student submissions and uploaded submission files will also be deleted."
          : name === "documents"
            ? " The uploaded file will also be deleted."
        : "";
    if (!window.confirm(`Delete "${label}"? This cannot be undone.${consequences}`)) return;
    try {
      await api(`/${name}/${row._id}`, { method: "DELETE" });
      await load();
    } catch (issue) {
      setError(issue.message);
    }
  }

  async function exportStudents() {
    setExporting(true);
    setError("");
    try {
      await downloadStudentSpreadsheet();
    } catch (issue) {
      setError(issue.message);
    } finally {
      setExporting(false);
    }
  }

  function renderField(field) {
    const currentValue = field.key === "name" || field.key === "email"
      ? modal.record?.user?.[field.key]
      : modal.record?.[field.key];
    const currentId = currentValue?._id || currentValue || "";
    const inputRequired = field.type === "semester"
      ? !field.optional
      : Boolean(field.createOnly || (!field.optional && (field.relation || !["phone", "description", "program", "semester", "room", "title", "grade", "isbn", "category"].includes(field.key))));
    let control;
    if (field.relation) {
      control = <select name={field.key} required={inputRequired} defaultValue={currentId}>
        <option value="">Select…</option>
        {(relatedOptions[field.relation] || []).map((record) => <option key={record._id} value={record._id}>{relationLabel(record)}</option>)}
      </select>;
    } else if (field.key === "status") {
      const options = name === "attendance" ? ["present", "absent", "late", "excused"] :
        name === "enrollments" ? ["enrolled", "completed", "withdrawn"] :
        name === "semesters" ? ["upcoming", "active", "completed"] : ["pending", "paid", "overdue"];
      const defaultStatus = name === "attendance" ? "present" : name === "enrollments" ? "enrolled" : name === "semesters" ? "upcoming" : "pending";
      control = <select required name={field.key} defaultValue={currentValue || defaultStatus}><option value="">Select…</option>{options.map((value) => <option key={value} value={value}>{value}</option>)}</select>;
    } else if (field.type === "semester") {
      const semesters = relatedOptions[field.optionsResource] || [];
      const semesterValue = (semester) => `${semester.name} ${semester.academicYear}`;
      control = <select name={field.key} required={inputRequired} defaultValue={currentValue || ""}>
        <option value="">Select a semester…</option>
        {currentValue && !semesters.some((semester) => semesterValue(semester) === currentValue) && <option value={currentValue}>{currentValue} (existing)</option>}
        {semesters.map((semester) => <option key={semester._id} value={semesterValue(semester)}>{semester.name} · {semester.academicYear}</option>)}
      </select>;
    } else if (field.key === "audience") {
      control = <select name={field.key} defaultValue={currentValue || "all"}><option value="all">Everyone</option><option value="students">Students</option><option value="teachers">Teachers</option></select>;
    } else if (field.key === "type") {
      control = <select name={field.key} defaultValue={currentValue || "final"}><option value="midterm">Midterm</option><option value="final">Final</option><option value="quiz">Quiz</option><option value="assignment">Assignment</option></select>;
    } else if (field.key === "day") {
      control = <select name={field.key} required defaultValue={currentValue || ""}><option value="">Select a day…</option>{["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map((day) => <option key={day} value={day}>{day}</option>)}</select>;
    } else if (field.key === "message" || field.key === "description") {
      control = <textarea name={field.key} rows="3" required={inputRequired} defaultValue={currentValue || ""} />;
    } else if (field.key === "instructions") {
      control = <textarea name={field.key} rows="5" required defaultValue={currentValue || ""} />;
    } else if (field.type === "file") {
      control = <input name={field.key} type="file" required accept=".pdf,.doc,.docx,.ppt,.pptx,.xls,.xlsx,.png,.jpg,.jpeg" />;
    } else {
      const defaultValue = ["date", "datetime-local"].includes(field.type) && currentValue ? new Date(currentValue).toISOString().slice(0, field.type === "date" ? 10 : 16) : currentValue || "";
      control = <input name={field.key} type={field.type || "text"} required={inputRequired} min={field.type === "number" ? "0" : undefined} minLength={field.type === "password" ? "8" : undefined} defaultValue={defaultValue} />;
    }
    return <label className={field.key === "message" || field.key === "description" ? "span-two" : ""} key={field.key}>{field.label}{control}</label>;
  }

  if (!config) return null;
  return <div className="page-content resource-page"><div className="resource-heading"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-dot" /> CAMPUS DIRECTORY</div><h1>{config.title}</h1><p>{name === "assignments" ? "Create assessments and review student submissions." : name === "documents" ? "Share course files with enrolled students." : name === "students" ? "Manage student accounts and export their details for Excel." : name === "semesters" ? "Set academic periods for course and student enrollment records." : `Manage and explore your university ${config.title.toLowerCase()}.`}</p></div><div className="resource-actions">{name === "students" && user.role === "admin" && <button className="button button-quiet" onClick={exportStudents} disabled={exporting}><Download size={15} /> {exporting ? "Preparing…" : "Export Excel"}</button>}{canWrite && <button className="button button-dark" onClick={() => setModal({})}><Plus size={16} /> {name === "documents" ? "Upload document" : name === "assignments" ? "Create assignment" : name === "students" ? "Add student" : name === "teachers" ? "Add teacher" : name === "semesters" ? "Add semester" : "Add record"}</button>}</div></div>
    {error && <div className="alert error-alert">{error}<button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}
    <section className="panel data-panel"><div className="data-toolbar"><div><h2>{config.title} directory</h2><span>{loading ? "Loading…" : `${filtered.length} ${filtered.length === 1 ? "record" : "records"}`}</span></div><div className="filter-controls"><div className="table-search"><Search size={15} /><input aria-label={`Search ${config.title}`} placeholder={`Search ${config.title.toLowerCase()}…`} value={searchTerm} readOnly /></div><button className="filter-button" onClick={load}><RefreshCw size={14} /> Refresh</button></div></div>
      <div className="table-scroll"><table><thead><tr>{columns.map((column) => <th key={column}>{titleFor(column).toUpperCase()}</th>)}{(canWrite || name === "assignments") && <th className="actions-head">ACTIONS</th>}</tr></thead><tbody>{loading ? <tr><td colSpan={columns.length + Number(canWrite || name === "assignments")} className="empty-inline"><span className="spinner" /> Loading records…</td></tr> : filtered.map((row) => <tr key={row._id}>{columns.map((column) => <td key={column}>{column === "user" ? <div className="table-person"><div className="avatar avatar-tiny">{initials(row.user?.name)}</div><span><strong>{row.user?.name || "—"}</strong><small>{row.user?.email || ""}</small></span></div> : column === "file" && row.file ? <button className="file-link" onClick={async () => { try { await downloadFile(row.file._id, row.file.originalName); } catch (issue) { setError(issue.message); } }}><Download size={13} /> {row.file.originalName}</button> : column === "status" || column === "grade" ? <span className={`badge ${["paid", "present", "enrolled", "A", "A+"].includes(displayValue(row[column])) ? "badge-green" : ["pending", "late"].includes(displayValue(row[column])) ? "badge-amber" : "badge-blue"}`}>{displayValue(row[column])}</span> : displayValue(row[column])}</td>)}{(canWrite || name === "assignments") && <td><div className="row-actions">{name === "assignments" && <button onClick={() => setActiveAssignment(row)}>{user.role === "student" ? "Submit / view" : "Submissions"}</button>}{canWrite && name !== "documents" && <button title="Edit record" onClick={() => setModal({ id: row._id, record: row })}>Edit</button>}{canWrite && <button title="Delete record" className="delete-action" onClick={() => deleteRecord(row)}>Delete</button>}</div></td>}</tr>)}{!loading && filtered.length === 0 && <tr><td colSpan={columns.length + Number(canWrite || name === "assignments")} className="empty-inline">{searchTerm ? "No records match your search." : "No records yet. Add the first record to get started."}</td></tr>}</tbody></table></div>
      <div className="table-pagination"><span>Showing {filtered.length ? 1 : 0}–{filtered.length} of {filtered.length} records</span><div><button disabled aria-label="Previous page"><ChevronLeft size={15} /></button><button className="page-current">1</button><button disabled aria-label="Next page"><ChevronRight size={15} /></button></div></div>
    </section>
    {modal && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(null); }}><section className="form-modal"><div className="modal-heading"><div><span className="section-kicker">{modal.id ? "UPDATE RECORD" : "NEW RECORD"}</span><h2>{modal.id ? `Edit ${config.title.toLowerCase().slice(0, -1)}` : name === "documents" ? "Upload course document" : name === "assignments" ? "Create assignment" : `Add ${config.title.toLowerCase().slice(0, -1)}`}</h2></div><button className="more-button" onClick={() => setModal(null)} aria-label="Close form"><X size={18} /></button></div><form onSubmit={saveRecord}><div className="form-grid">{config.fields.filter((field) => (!modal.id || !field.createOnly) && !(name === "library" && user.role === "teacher" && ["available", "issuedTo"].includes(field.key))).map(renderField)}</div><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setModal(null)}>Cancel</button><button className="button button-dark" disabled={saving}>{saving ? "Saving…" : name === "documents" ? "Upload file" : modal.id ? "Save changes" : name === "assignments" ? "Create assignment" : "Create record"} <ArrowRight size={15} /></button></div></form></section></div>}
    {activeAssignment && <AssignmentWorkModal assignment={activeAssignment} user={user} onClose={() => setActiveAssignment(null)} onError={setError} />}
  </div>;
}

function ReportsPage() {
  return <div className="page-content resource-page"><div className="resource-heading"><div><div className="eyebrow dark-eyebrow"><span className="eyebrow-dot" /> CAMPUS INSIGHTS</div><h1>Reports</h1><p>Understand enrollment and financial activity across campus.</p></div></div><ReportSummary /></div>;
}

function ReportSummary() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => { api("/reports/summary").then(setData).catch((issue) => setError(issue.message)); }, []);
  return <section className="panel data-panel report-panel"><h2>Financial & enrollment summary</h2>{error && <div className="alert error-alert">{error}</div>}{!data && !error ? <div className="empty-inline"><span className="spinner" /> Preparing report…</div> : <div className="report-grid"><div><h3>Fee status</h3>{data?.fees?.length ? data.fees.map((item) => <div className="report-line" key={item._id}><span className="badge badge-blue">{item._id}</span><span>{item.count} records</span><strong>${Number(item.amount).toLocaleString()}</strong></div>) : <p className="empty-inline">No fee records yet.</p>}</div><div><h3>Enrollments by term</h3>{data?.enrollments?.length ? data.enrollments.map((item) => <div className="report-line" key={item._id}><span>{item._id || "Unspecified"}</span><strong>{item.count} enrollments</strong></div>) : <p className="empty-inline">No enrollment records yet.</p>}</div></div>}</section>;
}

export default function App() {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState("dashboard");
  const [dashboard, setDashboard] = useState(null);
  const [dashboardError, setDashboardError] = useState("");
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const token = localStorage.getItem("campus-token");
    if (!token) { setReady(true); return; }
    api("/auth/me").then((result) => setUser(result.user)).catch(() => localStorage.removeItem("campus-token")).finally(() => setReady(true));
  }, []);

  const refreshDashboard = useCallback(async () => {
    if (!user || page !== "dashboard") return;
    setDashboardLoading(true);
    setDashboardError("");
    try { setDashboard(await api("/dashboard")); }
    catch (issue) { setDashboardError(issue.message); }
    finally { setDashboardLoading(false); }
  }, [user, page]);

  useEffect(() => { refreshDashboard(); }, [refreshDashboard]);

  function logout() {
    localStorage.removeItem("campus-token");
    setUser(null);
    setDashboard(null);
    setPage("dashboard");
  }

  if (!ready) return <div className="full-loading"><span className="spinner" /> Opening your campus…</div>;
  if (!user) return <AuthScreen onAuth={setUser} />;
  const title = page === "dashboard" ? "Overview" : page === "reports" ? "Reports" : resources[page]?.title || "Overview";
  return <div className="app-shell"><Sidebar user={user} active={page} onNavigate={(target) => { setPage(target); setSearch(""); }} onLogout={logout} open={mobileOpen} onClose={() => setMobileOpen(false)} /><main className="main-area"><Header user={user} title={title} search={search} onMenu={() => setMobileOpen(true)} onSearch={(term) => { setSearch(term); if (term && page === "dashboard") setPage(user.role === "student" ? "courses" : "students"); }} onNotices={() => { setPage("notices"); setSearch(""); }} onNavigate={(target) => { setPage(target); setSearch(""); }} onLogout={logout} />
    {dashboardError && page === "dashboard" && <div className="global-error"><div className="alert error-alert">{dashboardError}<button onClick={refreshDashboard}>Retry</button></div></div>}
    {page === "dashboard" ? <Dashboard user={user} data={dashboard} loading={dashboardLoading} onNavigate={setPage} /> : page === "reports" ? <ReportsPage /> : resources[page] ? <ResourcePage name={page} user={user} searchTerm={search} /> : <Dashboard user={user} data={dashboard} loading={dashboardLoading} onNavigate={setPage} />}
    <footer className="app-footer"><span>© 2026 Ideal Group Of College</span><span>Learning, connected. <span className="footer-heart">✳</span></span></footer>
  </main></div>;
}
