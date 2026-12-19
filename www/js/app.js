// ===== LIFEFLOW CORE MODULE ROUTER & THEME ENGINE =====
const MODULE_CONFIG = {
  study: { name: "Study Tracker", icon: "📚", defaultView: "dashboard" },
  habit: { name: "Habit Tracker", icon: "🔁", defaultView: "habits-dashboard" },
  goal: { name: "Goal Tracker", icon: "🎯", defaultView: "goals-dashboard" },
  expense: {
    name: "Expense Tracker",
    icon: "💳",
    defaultView: "expense-dashboard",
  },
  workout: {
    name: "Workout Tracker",
    icon: "🏋️",
    defaultView: "workout-dashboard",
  },
  sleep: { name: "Sleep Tracker", icon: "🌙", defaultView: "sleep-dashboard" },
  water: { name: "Water Tracker", icon: "💧", defaultView: "water-dashboard" },
  step: { name: "Step Tracker", icon: "👟", defaultView: "step-dashboard" },
};

let currentAppModule =
  localStorage.getItem("lifeflow_active_module") || "study";
let currentAppTheme = localStorage.getItem("lifeflow_theme") || "purple";

document.addEventListener("DOMContentLoaded", () => {
  if (window.MeShineNav) {
    window.MeShineNav.setViewRenderer((viewName) => {
      openView(viewName, { fromHistory: true });
    });
    window.MeShineNav.setModuleSwitcher((moduleKey, rootView) => {
      switchLifeFlowModule(moduleKey, rootView);
    });
  }

  const launchTarget =
    window.MeShineNav && typeof window.MeShineNav.parseLaunchTarget === "function"
      ? window.MeShineNav.parseLaunchTarget()
      : null;
  if (launchTarget) {
    switchLifeFlowModule(launchTarget.module, launchTarget.view);
    if (launchTarget.subTab && window.MeShineNav) {
      window.MeShineNav.setRoot(
        launchTarget.module,
        launchTarget.view,
        launchTarget.subTab,
      );
    }
  } else {
    switchLifeFlowModule(currentAppModule);
  }
  applyLifeFlowTheme(currentAppTheme);

  // System Switcher click listener
  document
    .getElementById("systemSwitcherGrid")
    ?.addEventListener("click", (e) => {
      const card = e.target.closest(".system-card");
      if (card) {
        const moduleKey = card.getAttribute("data-app-module");
        if (moduleKey) switchLifeFlowModule(moduleKey);
      }
    });

  // Theme Picker click listener
  document.getElementById("themePickerGrid")?.addEventListener("click", (e) => {
    const swatch = e.target.closest(".theme-swatch");
    if (swatch) {
      const themeName = swatch.getAttribute("data-theme-name");
      if (themeName) applyLifeFlowTheme(themeName);
    }
  });
});

function switchLifeFlowModule(moduleKey, rootViewOverride) {
  if (!MODULE_CONFIG[moduleKey]) moduleKey = "study";
  currentAppModule = moduleKey;
  localStorage.setItem("lifeflow_active_module", moduleKey);

  // Update body tag for CSS module isolation rules
  document.body.setAttribute("data-active-module", moduleKey);

  // Update Settings system cards UI
  document.querySelectorAll(".system-card").forEach((card) => {
    if (card.getAttribute("data-app-module") === moduleKey) {
      card.classList.add("active");
    } else {
      card.classList.remove("active");
    }
  });

  // Open default view (or explicit deep-link root view) and reset in-tracker nav stack
  const targetView = rootViewOverride || MODULE_CONFIG[moduleKey].defaultView;
  if (window.MeShineNav && typeof window.MeShineNav.resetForTracker === "function") {
    window.MeShineNav.resetForTracker(moduleKey, targetView);
  }
  openView(targetView, { fromHistory: true });
  if (window.appDrawer && typeof window.appDrawer.close === "function") {
    window.appDrawer.close();
  }
}

function applyLifeFlowTheme(themeName) {
  currentAppTheme = themeName || "purple";
  localStorage.setItem("lifeflow_theme", currentAppTheme);
  document.body.setAttribute("data-color-theme", currentAppTheme);

  // Update theme swatch active state
  document.querySelectorAll(".theme-swatch").forEach((swatch) => {
    if (swatch.getAttribute("data-theme-name") === currentAppTheme) {
      swatch.classList.add("active");
    } else {
      swatch.classList.remove("active");
    }
  });
}

function openView(viewName, opts) {
  if (!viewName) return;

  // Deactivate all views
  document.querySelectorAll(".view").forEach((v) => {
    v.style.display = "none";
    v.classList.remove("active", "view--active");
  });

  // Deactivate all nav items
  document
    .querySelectorAll(".nav-item, .mobile-nav__item")
    .forEach((b) => b.classList.remove("active"));

  // Target view
  const target = document.getElementById("view-" + viewName);
  if (target) {
    target.style.display = "block";
    target.classList.add("active", "view--active");
  }

  // Highlight active nav item matching viewName
  document
    .querySelectorAll(
      `.nav-item[data-view="${viewName}"], .mobile-nav__item[data-view="${viewName}"]`,
    )
    .forEach((btn) => {
      btn.classList.add("active");
    });

  if (
    !(opts && opts.fromHistory) &&
    window.MeShineNav &&
    typeof window.MeShineNav.push === "function"
  ) {
    window.MeShineNav.push(viewName);
  }
}

// Global Nav & View Click Handler
document.addEventListener("click", (e) => {
  const navButton = e.target.closest(".nav-item");
  if (navButton) {
    const view = navButton.getAttribute("data-view");
    if (view) openView(view);
  }
});

// 2. Temporary Check: Kya user pehle se logged in hai?
const authScreen = document.getElementById("authScreen");
if (localStorage.getItem("userLoggedIn") === "true") {
  if (authScreen) authScreen.style.setProperty("display", "none", "important");
} else {
  if (authScreen) authScreen.style.setProperty("display", "flex", "important");
}
const STORAGE_KEY = "studyTrackerData";
const POMO_STUDY = 0;
const POMO_BREAK = 0;
const RING_CIRCUMFERENCE = 2 * Math.PI * 90;

const SUBJECT_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
];

const QUOTES = [
  {
    text: "The secret of getting ahead is getting started.",
    author: "Mark Twain",
  },
  {
    text: "Success is the sum of small efforts, repeated day in and day out.",
    author: "Robert Collier",
  },
  {
    text: "The future depends on what you do today.",
    author: "Mahatma Gandhi",
  },
  {
    text: "Don't watch the clock; do what it does. Keep going.",
    author: "Sam Levenson",
  },
  {
    text: "The expert in anything was once a beginner.",
    author: "Helen Hayes",
  },
  {
    text: "It always seems impossible until it's done.",
    author: "Nelson Mandela",
  },
  {
    text: "Push yourself, because no one else is going to do it for you.",
    author: "Unknown",
  },
  { text: "Great things never come from comfort zones.", author: "Unknown" },
  { text: "Dream it. Wish it. Do it.", author: "Unknown" },
  {
    text: "Success doesn't just find you. You have to go out and get it.",
    author: "Unknown",
  },
];

const RANKS = [
  { id: "beginner", name: "Beginner", icon: "🌱", minHours: 0, maxHours: 10 },
  { id: "warrior", name: "Warrior", icon: "⚔️", minHours: 10, maxHours: 50 },
  {
    id: "master",
    name: "Master",
    icon: "👑",
    minHours: 50,
    maxHours: Infinity,
  },
];

const ACHIEVEMENTS = [
  {
    id: "first_session",
    name: "First Steps",
    icon: "🚀",
    desc: "Complete your first study session",
  },
  { id: "streak_3", name: "On Fire", icon: "🔥", desc: "Reach a 3-day streak" },
  {
    id: "streak_7",
    name: "Unstoppable",
    icon: "💪",
    desc: "Reach a 7-day streak",
  },
  {
    id: "goal_met",
    name: "Goal Crusher",
    icon: "🎯",
    desc: "Meet your daily study goal",
  },
  {
    id: "pomodoro_5",
    name: "Pomodoro Pro",
    icon: "🍅",
    desc: "Complete 5 pomodoro sessions",
  },
  {
    id: "hours_10",
    name: "Dedicated",
    icon: "📖",
    desc: "Study for 10 total hours",
  },
  {
    id: "hours_50",
    name: "Scholar",
    icon: "🎓",
    desc: "Study for 50 total hours",
  },
  {
    id: "week_warrior",
    name: "Week Warrior",
    icon: "🏆",
    desc: "Study every day for a week",
  },
];

let state = loadState();
let timerInterval = null;
let timerSeconds = 0;
let timerRunning = false;
let activeSubjectId = null;

let pomoInterval = null;
let pomoSeconds = POMO_STUDY;
let pomoRunning = false;
let pomoPhase = "study";
let pomoSubjectId = null;
let pomoSessionsToday = 0;

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const els = {
  greeting: $("#greeting"),
  currentDate: $("#currentDate"),
  themeToggle: $("#themeToggle"),
  menuToggle: $("#menuToggle"),
  sidebar: $("#sidebar"),
  streakCount: $("#streakCount"),
  todayTotal: $("#todayTotal"),
  goalDisplay: $("#goalDisplay"),
  allTimeTotal: $("#allTimeTotal"),
  progressPercent: $("#progressPercent"),
  progressFill: $("#progressFill"),
  progressSubtext: $("#progressSubtext"),
  motivationalQuote: $("#motivationalQuote"),
  quoteAuthor: $("#quoteAuthor"),
  examCountdown: $("#examCountdown"),
  dailyAnalytics: $("#dailyAnalytics"),
  timerDisplay: $("#timerDisplay"),
  timerSubject: $("#timerSubject"),
  startBtn: $("#startBtn"),
  pauseBtn: $("#pauseBtn"),
  stopBtn: $("#stopBtn"),
  timerStatus: $("#timerStatus"),
  timerCard: $("#freeTimerPanel"),
  freeRingProgress: $("#freeRingProgress"),
  pomodoroDisplay: $("#pomodoroDisplay"),
  pomodoroSubject: $("#pomodoroSubject"),
  pomoStartBtn: $("#pomoStartBtn"),
  pomoPauseBtn: $("#pomoPauseBtn"),
  pomoSkipBtn: $("#pomoSkipBtn"),
  pomodoroStatus: $("#pomodoroStatus"),
  pomodoroPhase: $("#pomodoroPhase"),
  pomoRingProgress: $("#pomoRingProgress"),
  pomodoroToday: $("#pomodoroToday"),
  pomodoroTotal: $("#pomodoroTotal"),
  subjectList: $("#subjectList"),
  emptySubjects: $("#emptySubjects"),
  weeklyChart: $("#weeklyChart"),
  weekTotal: $("#weekTotal"),
  weekAverage: $("#weekAverage"),
  dailyGoal: $("#dailyGoal"),
  saveGoalBtn: $("#saveGoalBtn"),
  examName: $("#examName"),
  examDate: $("#examDate"),
  saveExamBtn: $("#saveExamBtn"),
  soundToggle: $("#soundToggle"),
  addSubjectBtn: $("#addSubjectBtn"),
  subjectModal: $("#subjectModal"),
  closeModal: $("#closeModal"),
  cancelModal: $("#cancelModal"),
  subjectForm: $("#subjectForm"),
  subjectName: $("#subjectName"),
  colorPicker: $("#colorPicker"),
  rankBadge: $("#rankBadge"),
  rankTitle: $("#rankTitle"),
  rankXP: $("#rankXP"),
  badgePreview: $("#badgePreview"),
  badgeGrid: $("#badgeGrid"),
  badgeCount: $("#badgeCount"),
  badgeTotal: $("#badgeTotal"),
  rankShowcase: $("#rankShowcase"),
  bestDay: $("#bestDay"),
  weekComparison: $("#weekComparison"),
  activeSubjects: $("#activeSubjects"),
  dailyBreakdown: $("#dailyBreakdown"),
  weeklyBreakdown: $("#weeklyBreakdown"),
  subjectChart: $("#subjectChart"),
  studyHeatmap: $("#studyHeatmap"),
  achievementToast: $("#achievementToast"),
  achievementToastIcon: $("#achievementToastIcon"),
  achievementToastName: $("#achievementToastName"),
};

function defaultState() {
  return {
    subjects: [],
    sessions: [],
    settings: {
      dailyGoalMinutes: 120,
      darkMode: false,
      soundEnabled: true,
      examName: "",
      examDate: null,
    },
    streak: { current: 0, lastStudyDate: null },
    achievements: [],
    pomodoro: { totalSessions: 0, todayDate: null, todaySessions: 0 },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    const def = defaultState();
    return {
      ...def,
      ...parsed,
      settings: { ...def.settings, ...parsed.settings },
      streak: { ...def.streak, ...parsed.streak },
      achievements: parsed.achievements || [],
      pomodoro: { ...def.pomodoro, ...parsed.pomodoro },
    };
  } catch {
    return defaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function todayStr() {
  return new Date().toISOString().split("T")[0];
}

function formatDuration(totalSeconds) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return "0m";
}

function formatTimer(seconds) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

function formatPomodoro(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function getTotalSeconds() {
  return state.sessions.reduce((sum, s) => sum + s.seconds, 0);
}

function getSessionsForDate(dateStr) {
  return state.sessions.filter((s) => s.date === dateStr);
}

function getTotalSecondsForDate(dateStr) {
  return getSessionsForDate(dateStr).reduce((sum, s) => sum + s.seconds, 0);
}

function getSubjectSeconds(subjectId, dateStr) {
  return state.sessions
    .filter(
      (s) => s.subjectId === subjectId && (!dateStr || s.date === dateStr),
    )
    .reduce((sum, s) => sum + s.seconds, 0);
}

function getWeekDates(offsetWeeks = 0) {
  const dates = [];
  const today = new Date();
  const startOffset = offsetWeeks * 7;
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i - startOffset);
    dates.push(d.toISOString().split("T")[0]);
  }
  return dates;
}

function getRank() {
  const hours = getTotalSeconds() / 3600;
  if (hours >= 50) return RANKS[2];
  if (hours >= 10) return RANKS[1];
  return RANKS[0];
}

function getNextRank() {
  const rank = getRank();
  const idx = RANKS.indexOf(rank);
  return idx < RANKS.length - 1 ? RANKS[idx + 1] : null;
}

function updateStreak() {
  const today = todayStr();
  const todaySeconds = getTotalSecondsForDate(today);
  const goalSeconds = state.settings.dailyGoalMinutes * 60;
  const metGoal = todaySeconds >= goalSeconds;
  const { lastStudyDate, current } = state.streak;

  if (metGoal && lastStudyDate !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toISOString().split("T")[0];
    state.streak.current = lastStudyDate === yesterdayStr ? current + 1 : 1;
    state.streak.lastStudyDate = today;
  }
}

function checkAchievements() {
  const unlocked = new Set(state.achievements);
  const totalSeconds = getTotalSeconds();
  const totalHours = totalSeconds / 3600;
  const today = todayStr();
  const todaySeconds = getTotalSecondsForDate(today);
  const goalSeconds = state.settings.dailyGoalMinutes * 60;

  const checks = {
    first_session: totalSeconds > 0,
    streak_3: state.streak.current >= 3,
    streak_7: state.streak.current >= 7,
    goal_met: todaySeconds >= goalSeconds,
    pomodoro_5: state.pomodoro.totalSessions >= 5,
    hours_10: totalHours >= 10,
    hours_50: totalHours >= 50,
    week_warrior: getWeekDates().every((d) => getTotalSecondsForDate(d) > 0),
  };

  ACHIEVEMENTS.forEach((a) => {
    if (!unlocked.has(a.id) && checks[a.id]) {
      state.achievements.push(a.id);
      showAchievementToast(a);
    }
  });
}

function showAchievementToast(achievement) {
  els.achievementToastIcon.textContent = achievement.icon;
  els.achievementToastName.textContent = achievement.name;
  els.achievementToast.hidden = false;
  playSound("achievement");
  setTimeout(() => {
    els.achievementToast.hidden = true;
  }, 4000);
}

let audioCtx = null;

function playSound(type) {
  if (!state.settings.soundEnabled) return;
  try {
    if (!audioCtx)
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const ctx = audioCtx;
    const now = ctx.currentTime;

    if (type === "timer") {
      [0, 0.15, 0.3].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 880 - i * 110;
        osc.type = "sine";
        gain.gain.setValueAtTime(0.3, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.01, now + delay + 0.2);
        osc.start(now + delay);
        osc.stop(now + delay + 0.2);
      });
    } else if (type === "achievement") {
      const notes = [523, 659, 784, 1047];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = "sine";
        gain.gain.setValueAtTime(0.2, now + i * 0.1);
        gain.gain.exponentialRampToValueAtTime(0.01, now + i * 0.1 + 0.15);
        osc.start(now + i * 0.1);
        osc.stop(now + i * 0.1 + 0.15);
      });
    }
  } catch {
    /* audio not available */
  }
}

function showToast(message) {
  let toast = document.querySelector(".toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.className = "toast";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove("show"), 2500);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function applyTheme() {
  const isDark = !!state.settings.darkMode;
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  document.body.setAttribute("data-theme", isDark ? "dark" : "light");
  const settingsToggle = document.getElementById("settingsDarkModeToggle");
  if (settingsToggle) {
    settingsToggle.checked = isDark;
  }
}

function setRingProgress(el, current, total) {
  if (!el) return;
  const offset = RING_CIRCUMFERENCE - (current / total) * RING_CIRCUMFERENCE;
  el.style.strokeDashoffset = Math.max(0, offset);
}

function navigateTo(view, opts) {
  if (!view) return;
  openView(view, opts);
  if (window.appDrawer && typeof window.appDrawer.close === "function") {
    window.appDrawer.close();
  } else {
    els.sidebar.classList.remove("open", "active");
    document.getElementById("sidebarOverlay")?.classList.remove("active");
    document.body.classList.remove("sidebar-open");
    document.documentElement.classList.remove("sidebar-open");
  }
}

function renderGreeting() {
  const hour = new Date().getHours();
  let greeting = "Good evening";
  if (hour < 12) greeting = "Good morning";
  else if (hour < 17) greeting = "Good afternoon";
  els.greeting.textContent = greeting;

  els.currentDate.textContent = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function renderQuote() {
  const dayIndex = Math.floor(Date.now() / 86400000) % QUOTES.length;
  const q = QUOTES[dayIndex];
  els.motivationalQuote.textContent = q.text;
  els.quoteAuthor.textContent = `— ${q.author}`;
}

function renderExamCountdown() {
  const { examName, examDate } = state.settings;
  if (!examDate) {
    els.examCountdown.innerHTML =
      '<div class="exam-countdown exam-countdown--empty"><span>Set an exam date in Settings to start countdown</span></div>';
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exam = new Date(examDate + "T00:00:00");
  const diff = Math.ceil((exam - today) / 86400000);

  if (diff < 0) {
    els.examCountdown.innerHTML = `<div class="exam-countdown"><p class="exam-countdown__name">${escapeHtml(examName || "Exam")}</p><p class="exam-countdown__days">Done!</p><p class="exam-countdown__label">Exam has passed</p></div>`;
    return;
  }

  els.examCountdown.innerHTML = `
      <div class="exam-countdown">
        <p class="exam-countdown__name">${escapeHtml(examName || "Upcoming Exam")}</p>
        <p class="exam-countdown__days">${diff}</p>
        <p class="exam-countdown__label">${diff === 1 ? "day left" : "days left"}</p>
        <p class="exam-countdown__date">${exam.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</p>
      </div>`;
}

function renderRank() {
  const rank = getRank();
  const next = getNextRank();
  const hours = getTotalSeconds() / 3600;

  els.rankBadge.className = `rank-badge rank-badge--${rank.id}`;
  els.rankTitle.textContent = rank.name;
  els.rankXP.textContent = `${formatDuration(getTotalSeconds())} studied`;

  const progressToNext = next
    ? ((hours - rank.minHours) / (next.minHours - rank.minHours)) * 100
    : 100;

  els.rankShowcase.innerHTML = `
      <div class="rank-showcase__icon">${rank.icon}</div>
      <p class="rank-showcase__title">${rank.name}</p>
      <p class="rank-showcase__desc">${formatDuration(getTotalSeconds())} total study time</p>
      ${
        next
          ? `
        <div class="rank-showcase__progress"><div class="rank-showcase__progress-fill" style="width:${Math.min(100, progressToNext)}%"></div></div>
        <p class="rank-showcase__next">${formatDuration((next.minHours - hours) * 3600)} until ${next.icon} ${next.name}</p>
      `
          : '<p class="rank-showcase__next">You\'ve reached the highest rank!</p>'
      }`;
}

function renderStats() {
  const todaySeconds = getTotalSecondsForDate(todayStr());
  const goalSeconds = state.settings.dailyGoalMinutes * 60;
  const percent =
    goalSeconds > 0
      ? Math.min(100, Math.round((todaySeconds / goalSeconds) * 100))
      : 0;

  els.streakCount.textContent = `${state.streak.current} day${state.streak.current !== 1 ? "s" : ""}`;
  els.todayTotal.textContent = formatDuration(todaySeconds);
  els.goalDisplay.textContent = formatDuration(goalSeconds);
  els.allTimeTotal.textContent = formatDuration(getTotalSeconds());
  els.progressPercent.textContent = `${percent}%`;
  els.progressFill.style.width = `${percent}%`;
  els.progressSubtext.textContent = `${formatDuration(todaySeconds)} of ${formatDuration(goalSeconds)} studied today`;
  els.progressFill.style.background =
    percent >= 100
      ? "linear-gradient(90deg, var(--success), #34d399)"
      : "linear-gradient(90deg, var(--primary), var(--accent))";
}

function renderDailyAnalytics() {
  const today = todayStr();
  const todaySeconds = getTotalSecondsForDate(today);
  const goalSeconds = state.settings.dailyGoalMinutes * 60;
  const subjectsToday = state.subjects.filter(
    (s) => getSubjectSeconds(s.id, today) > 0,
  ).length;
  const pomoToday =
    state.pomodoro.todayDate === today ? state.pomodoro.todaySessions : 0;

  els.dailyAnalytics.innerHTML = `
      <div class="analytics-item"><span class="analytics-item__label">Goal Progress</span><span class="analytics-item__value">${goalSeconds > 0 ? Math.round((todaySeconds / goalSeconds) * 100) : 0}%</span></div>
      <div class="analytics-item"><span class="analytics-item__label">Subjects Today</span><span class="analytics-item__value">${subjectsToday}</span></div>
      <div class="analytics-item"><span class="analytics-item__label">Pomodoros</span><span class="analytics-item__value">${pomoToday}</span></div>
      <div class="analytics-item"><span class="analytics-item__label">Sessions</span><span class="analytics-item__value">${getSessionsForDate(today).length}</span></div>`;
}

function renderSubjectSelects() {
  [els.timerSubject, els.pomodoroSubject].forEach((select) => {
    const current = select.value;
    select.innerHTML = '<option value="">Select a subject</option>';
    state.subjects.forEach((sub) => {
      const opt = document.createElement("option");
      opt.value = sub.id;
      opt.textContent = sub.name;
      select.appendChild(opt);
    });
    if (current && state.subjects.some((s) => s.id === current))
      select.value = current;
  });
}

function renderSubjects() {
  renderSubjectSelects();
  els.subjectList
    .querySelectorAll(".subject-item")
    .forEach((el) => el.remove());

  if (state.subjects.length === 0) {
    els.emptySubjects.hidden = false;
    return;
  }
  els.emptySubjects.hidden = true;

  const maxSubjectSeconds = Math.max(
    ...state.subjects.map((s) => getSubjectSeconds(s.id, todayStr())),
    1,
  );

  state.subjects.forEach((sub) => {
    const totalAll = getSubjectSeconds(sub.id);
    const totalToday = getSubjectSeconds(sub.id, todayStr());
    const barPercent = (totalToday / maxSubjectSeconds) * 100;

    const li = document.createElement("li");
    li.className = "subject-item";
    li.innerHTML = `
        <span class="subject-item__dot" style="background:${sub.color}"></span>
        <div class="subject-item__info">
          <p class="subject-item__name">${escapeHtml(sub.name)}</p>
          <p class="subject-item__time">${formatDuration(totalToday)} today · ${formatDuration(totalAll)} total</p>
        </div>
        <div class="subject-item__bar"><div class="subject-item__bar-fill" style="width:${barPercent}%;background:${sub.color}"></div></div>
        <button class="btn btn--danger btn-icon btn-icon--sm subject-item__delete" aria-label="Delete">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>`;
    li.querySelector(".subject-item__delete").addEventListener("click", () =>
      deleteSubject(sub.id),
    );
    els.subjectList.appendChild(li);
  });
}

function renderWeeklyChart() {
  const dates = getWeekDates();
  const today = todayStr();
  const maxSeconds = Math.max(...dates.map(getTotalSecondsForDate), 1);
  let weekTotalSeconds = 0;

  els.weeklyChart.innerHTML = "";
  dates.forEach((dateStr, i) => {
    const seconds = getTotalSecondsForDate(dateStr);
    weekTotalSeconds += seconds;
    const heightPercent = (seconds / maxSeconds) * 100;
    const d = new Date(dateStr + "T12:00:00");
    const dayLabel = d.toLocaleDateString("en-US", { weekday: "short" });
    const isToday = dateStr === today;

    const group = document.createElement("div");
    group.className = "chart-bar-group";
    group.innerHTML = `
        <div class="chart-bar-wrapper">
          <div class="chart-bar" style="height:${Math.max(heightPercent, seconds > 0 ? 8 : 4)}%;animation-delay:${i * 0.05}s">
            <span class="chart-bar__tooltip">${formatDuration(seconds)}</span>
          </div>
        </div>
        <span class="chart-bar__label${isToday ? " chart-bar__label--today" : ""}">${dayLabel}</span>`;
    els.weeklyChart.appendChild(group);
  });

  const daysWithStudy =
    dates.filter((d) => getTotalSecondsForDate(d) > 0).length || 1;
  els.weekTotal.textContent = formatDuration(weekTotalSeconds);
  els.weekAverage.textContent = formatDuration(
    Math.round(weekTotalSeconds / daysWithStudy),
  );
}

function renderAnalytics() {
  const thisWeek = getWeekDates(0);
  const lastWeek = getWeekDates(1);

  const thisWeekTotal = thisWeek.reduce(
    (s, d) => s + getTotalSecondsForDate(d),
    0,
  );
  const lastWeekTotal = lastWeek.reduce(
    (s, d) => s + getTotalSecondsForDate(d),
    0,
  );

  let bestDay = "—";
  let bestSeconds = 0;
  thisWeek.forEach((d) => {
    const sec = getTotalSecondsForDate(d);
    if (sec > bestSeconds) {
      bestSeconds = sec;
      bestDay = new Date(d + "T12:00:00").toLocaleDateString("en-US", {
        weekday: "short",
      });
    }
  });
  els.bestDay.textContent =
    bestSeconds > 0 ? `${bestDay} (${formatDuration(bestSeconds)})` : "—";

  if (lastWeekTotal > 0) {
    const change = Math.round(
      ((thisWeekTotal - lastWeekTotal) / lastWeekTotal) * 100,
    );
    const sign = change >= 0 ? "+" : "";
    els.weekComparison.textContent = `${sign}${change}%`;
    els.weekComparison.className = `stat-card__value ${change >= 0 ? "stat-card__value--up" : "stat-card__value--down"}`;
  } else {
    els.weekComparison.textContent = thisWeekTotal > 0 ? "New!" : "—";
    els.weekComparison.className = "stat-card__value";
  }

  const today = todayStr();
  els.activeSubjects.textContent = state.subjects.filter(
    (s) => getSubjectSeconds(s.id, today) > 0 || getSubjectSeconds(s.id) > 0,
  ).length;

  const todaySeconds = getTotalSecondsForDate(today);
  const goalSeconds = state.settings.dailyGoalMinutes * 60;
  els.dailyBreakdown.innerHTML = `
      <div class="analytics-row"><span class="analytics-row__label">Total studied</span><span class="analytics-row__value">${formatDuration(todaySeconds)}</span></div>
      <div class="analytics-row"><span class="analytics-row__label">Goal remaining</span><span class="analytics-row__value">${formatDuration(Math.max(0, goalSeconds - todaySeconds))}</span></div>
      <div class="analytics-row"><span class="analytics-row__label">Completion</span><span class="analytics-row__value">${goalSeconds > 0 ? Math.round((todaySeconds / goalSeconds) * 100) : 0}%</span></div>
      <div class="analytics-row"><span class="analytics-row__label">Current streak</span><span class="analytics-row__value">${state.streak.current} days</span></div>`;

  els.weeklyBreakdown.innerHTML = `
      <div class="analytics-row"><span class="analytics-row__label">This week total</span><span class="analytics-row__value">${formatDuration(thisWeekTotal)}</span></div>
      <div class="analytics-row"><span class="analytics-row__label">Last week total</span><span class="analytics-row__value">${formatDuration(lastWeekTotal)}</span></div>
      <div class="analytics-row"><span class="analytics-row__label">Best day</span><span class="analytics-row__value">${bestDay}</span></div>
      <div class="analytics-row"><span class="analytics-row__label">Pomodoro sessions</span><span class="analytics-row__value">${state.pomodoro.totalSessions}</span></div>`;

  renderSubjectChart();
  renderHeatmap();
}

function renderSubjectChart() {
  if (state.subjects.length === 0) {
    els.subjectChart.innerHTML =
      '<p class="subject-chart__empty">Add subjects and start studying to see progress</p>';
    return;
  }

  const totals = state.subjects
    .map((s) => ({
      ...s,
      seconds: getSubjectSeconds(s.id),
    }))
    .filter((s) => s.seconds > 0)
    .sort((a, b) => b.seconds - a.seconds);

  if (totals.length === 0) {
    els.subjectChart.innerHTML =
      '<p class="subject-chart__empty">No study data yet</p>';
    return;
  }

  const max = totals[0].seconds;
  els.subjectChart.innerHTML = totals
    .map(
      (s, i) => `
      <div class="subject-chart__row">
        <span class="subject-chart__label" style="color:${s.color}">${escapeHtml(s.name)}</span>
        <div class="subject-chart__bar-wrap">
          <div class="subject-chart__bar" style="width:${(s.seconds / max) * 100}%;background:${s.color};animation-delay:${i * 0.08}s">
            <span>${formatDuration(s.seconds)}</span>
          </div>
        </div>
      </div>`,
    )
    .join("");
}

function renderHeatmap() {
  const weeks = 12;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const startDate = new Date(today);
  startDate.setDate(startDate.getDate() - (weeks * 7 - 1));
  startDate.setDate(startDate.getDate() - startDate.getDay());

  const allDays = [];
  const endDate = new Date(today);
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    allDays.push(new Date(d));
  }

  const maxSeconds = Math.max(
    ...allDays.map((d) =>
      getTotalSecondsForDate(d.toISOString().split("T")[0]),
    ),
    1,
  );

  function getLevel(seconds) {
    if (seconds === 0) return 0;
    const ratio = seconds / maxSeconds;
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  }

  const weekCols = [];
  let currentWeek = [];
  allDays.forEach((d, i) => {
    currentWeek.push(d);
    if (d.getDay() === 6 || i === allDays.length - 1) {
      weekCols.push([...currentWeek]);
      currentWeek = [];
    }
  });

  const months = [];
  let lastMonth = -1;
  weekCols.forEach((week) => {
    const m = week[0].getMonth();
    if (m !== lastMonth) {
      months.push({
        name: week[0].toLocaleDateString("en-US", { month: "short" }),
        span: 1,
      });
      lastMonth = m;
    } else {
      months[months.length - 1].span++;
    }
  });

  const dayLabels = ["", "Mon", "", "Wed", "", "Fri", ""];

  let html = '<div class="heatmap__months">';
  months.forEach((m) => {
    html += `<span class="heatmap__month" style="width:${m.span * 17}px">${m.name}</span>`;
  });
  html += '</div><div class="heatmap__grid">';

  html += '<div class="heatmap__days-label">';
  dayLabels.forEach((l) => {
    html += `<span>${l}</span>`;
  });
  html += '</div><div class="heatmap__cells">';

  const maxWeekLen = Math.max(...weekCols.map((w) => w.length));
  for (let row = 0; row < maxWeekLen; row++) {
    html += '<div class="heatmap__week">';
    weekCols.forEach((week) => {
      const d = week[row];
      if (!d) {
        html +=
          '<div class="heatmap-cell heatmap-cell--0" style="visibility:hidden"></div>';
      } else {
        const dateStr = d.toISOString().split("T")[0];
        const seconds = getTotalSecondsForDate(dateStr);
        const level = getLevel(seconds);
        const label = d.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        });
        html += `<div class="heatmap-cell heatmap-cell--${level}" data-tooltip="${label}: ${formatDuration(seconds)}"></div>`;
      }
    });
    html += "</div>";
  }

  html += "</div></div>";
  els.studyHeatmap.innerHTML = html;
}

function renderBadges() {
  const unlocked = new Set(state.achievements);
  els.badgeTotal.textContent = ACHIEVEMENTS.length;
  els.badgeCount.textContent = unlocked.size;

  els.badgePreview.innerHTML = ACHIEVEMENTS.slice(0, 5)
    .map(
      (a) => `
      <div class="badge-preview__item${unlocked.has(a.id) ? " badge-preview__item--unlocked" : ""}">
        <span class="badge-preview__icon">${a.icon}</span>
        <span class="badge-preview__name">${a.name}</span>
      </div>`,
    )
    .join("");

  els.badgeGrid.innerHTML = ACHIEVEMENTS.map(
    (a) => `
      <div class="badge-card${unlocked.has(a.id) ? " badge-card--unlocked" : ""}">
        <span class="badge-card__icon">${a.icon}</span>
        <span class="badge-card__name">${a.name}</span>
        <span class="badge-card__desc">${a.desc}</span>
      </div>`,
  ).join("");
}

function renderPomodoroStats() {
  const today = todayStr();
  if (state.pomodoro.todayDate !== today) {
    state.pomodoro.todayDate = today;
    state.pomodoro.todaySessions = 0;
  }
  els.pomodoroToday.textContent = state.pomodoro.todaySessions;
  els.pomodoroTotal.textContent = state.pomodoro.totalSessions;
}

function renderSettings() {
  els.dailyGoal.value = state.settings.dailyGoalMinutes;
  els.examName.value = state.settings.examName || "";
  els.examDate.value = state.settings.examDate || "";
  els.soundToggle.checked = state.settings.soundEnabled;
}

function renderAll() {
  updateStreak();
  checkAchievements();
  renderGreeting();
  renderQuote();
  renderExamCountdown();
  renderRank();
  renderStats();
  renderDailyAnalytics();
  renderSubjects();
  renderWeeklyChart();
  renderAnalytics();
  renderBadges();
  renderPomodoroStats();
  renderSettings();
  saveState();
}

function initColorPicker() {
  let selectedColor = SUBJECT_COLORS[0];
  els.colorPicker.innerHTML = "";
  SUBJECT_COLORS.forEach((color, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-option" + (i === 0 ? " selected" : "");
    btn.style.background = color;
    btn.addEventListener("click", () => {
      els.colorPicker
        .querySelectorAll(".color-option")
        .forEach((el) => el.classList.remove("selected"));
      btn.classList.add("selected");
      selectedColor = color;
    });
    els.colorPicker.appendChild(btn);
  });
  els.colorPicker._getSelected = () => selectedColor;
}

function openModal() {
  els.subjectModal.hidden = false;
  els.subjectName.value = "";
  els.subjectName.focus();
}

function closeModalFn() {
  els.subjectModal.hidden = true;
}

function addSubject(name, color) {
  const trimmed = name.trim();
  if (!trimmed) return;
  if (
    state.subjects.some((s) => s.name.toLowerCase() === trimmed.toLowerCase())
  ) {
    showToast("Subject already exists");
    return;
  }
  state.subjects.push({ id: generateId(), name: trimmed, color });
  renderAll();
  showToast(`Added "${trimmed}"`);
  closeModalFn();
}

function deleteSubject(id) {
  const sub = state.subjects.find((s) => s.id === id);
  if (!sub || !confirm(`Delete "${sub.name}" and all its study data?`)) return;
  state.subjects = state.subjects.filter((s) => s.id !== id);
  state.sessions = state.sessions.filter((s) => s.subjectId !== id);
  if (activeSubjectId === id) stopTimer(false);
  if (pomoSubjectId === id) stopPomodoro();
  renderAll();
  showToast(`Deleted "${sub.name}"`);
}

function recordSession(subjectId, seconds) {
  if (seconds < 1) return;
  const date = todayStr();
  const existing = state.sessions.find(
    (s) => s.subjectId === subjectId && s.date === date,
  );
  if (existing) existing.seconds += seconds;
  else state.sessions.push({ id: generateId(), subjectId, date, seconds });
  renderAll();
}

function updateTimerDisplay() {
  els.timerDisplay.textContent = formatTimer(timerSeconds);
  setRingProgress(els.freeRingProgress, timerSeconds % 3600, 3600);
}

function setTimerButtons() {
  els.startBtn.disabled = timerRunning;
  els.pauseBtn.disabled = !timerRunning;
  els.stopBtn.disabled = timerSeconds === 0 && !timerRunning;
  els.timerSubject.disabled = timerRunning || timerSeconds > 0;
  els.timerCard.classList.toggle("timer-active", timerRunning);
}

function startTimer() {
  const subjectId = els.timerSubject.value;
  if (!subjectId) {
    showToast("Please select a subject first");
    return;
  }
  activeSubjectId = subjectId;
  timerRunning = true;
  const sub = state.subjects.find((s) => s.id === subjectId);
  els.timerStatus.textContent = `Studying ${sub ? sub.name : "..."}`;
  timerInterval = setInterval(() => {
    timerSeconds++;
    updateTimerDisplay();
  }, 1000);
  setTimerButtons();
}

function pauseTimer() {
  timerRunning = false;
  clearInterval(timerInterval);
  timerInterval = null;
  els.timerStatus.textContent = "Timer paused";
  setTimerButtons();
}

function stopTimer(saveSession = true) {
  timerRunning = false;
  clearInterval(timerInterval);
  timerInterval = null;
  if (saveSession && activeSubjectId && timerSeconds > 0) {
    recordSession(activeSubjectId, timerSeconds);
    const sub = state.subjects.find((s) => s.id === activeSubjectId);
    showToast(
      `Saved ${formatDuration(timerSeconds)} for ${sub ? sub.name : "subject"}`,
    );
  }
  timerSeconds = 0;
  activeSubjectId = null;
  updateTimerDisplay();
  els.timerStatus.textContent = "Select a subject and press Start";
  setTimerButtons();
}

function updatePomodoroDisplay() {
  els.pomodoroDisplay.textContent = formatPomodoro(pomoSeconds);
  const total = pomoPhase === "study" ? POMO_STUDY : POMO_BREAK;
  setRingProgress(els.pomoRingProgress, total - pomoSeconds, total);
  els.pomoRingProgress.classList.toggle(
    "timer-ring__progress--break",
    pomoPhase === "break",
  );
}

function setPomodoroButtons() {
  els.pomoStartBtn.disabled = pomoRunning;
  els.pomoPauseBtn.disabled = !pomoRunning;
  els.pomoSkipBtn.disabled = !pomoRunning && pomoSeconds === 0;
  els.pomodoroSubject.disabled = pomoRunning;
}

function completePomodoroStudy() {
  if (pomoSubjectId) recordSession(pomoSubjectId, pomoSeconds);
  state.pomodoro.totalSessions++;
  const today = todayStr();
  if (state.pomodoro.todayDate !== today) {
    state.pomodoro.todayDate = today;
    state.pomodoro.todaySessions = 0;
  }
  state.pomodoro.todaySessions++;
  saveState();
  playSound("timer");
  showToast("Pomodoro complete! Time for a break.");
  checkAchievements();
  renderPomodoroStats();
  renderBadges();
}

function startPomodoroPhase() {
  pomoPhase = "study";
  pomoSeconds = POMO_STUDY;
  els.pomodoroPhase.textContent = "Study Session";
  els.pomodoroPhase.classList.remove("pomodoro-phase--break");
  els.pomodoroStatus.textContent = "25 min focus · 5 min break";
  updatePomodoroDisplay();
}

function startBreakPhase() {
  pomoPhase = "break";
  pomoSeconds = POMO_BREAK;
  els.pomodoroPhase.textContent = "Break Time";
  els.pomodoroPhase.classList.add("pomodoro-phase--break");
  els.pomodoroStatus.textContent = "Take a short break. You earned it!";
  updatePomodoroDisplay();
}

function startPomodoro() {
  const subjectId = els.pomodoroSubject.value;
  if (!subjectId && pomoPhase === "study") {
    showToast("Please select a subject first");
    return;
  }
  pomoSubjectId = subjectId;
  pomoRunning = true;

  pomoInterval = setInterval(() => {
    pomoSeconds++;
    updatePomodoroDisplay();
  }, 1000);

  setPomodoroButtons();
}

function pausePomodoro() {
  pomoRunning = false;
  clearInterval(pomoInterval);
  pomoInterval = null;
  els.pomodoroStatus.textContent = "Paused";
  setPomodoroButtons();
}

function skipPomodoro() {
  clearInterval(pomoInterval);
  pomoInterval = null;
  pomoRunning = false;
  if (pomoPhase === "study") {
    const elapsed = POMO_STUDY - pomoSeconds;
    if (pomoSubjectId && elapsed > 60) recordSession(pomoSubjectId, elapsed);
    startBreakPhase();
  } else {
    startPomodoroPhase();
  }
  updatePomodoroDisplay();
  setPomodoroButtons();
}

function stopPomodoro() {
  clearInterval(pomoInterval);
  pomoInterval = null;
  pomoRunning = false;
  pomoSubjectId = null;
  startPomodoroPhase();
  setPomodoroButtons();
}

function saveGoal() {
  const minutes = parseInt(els.dailyGoal.value, 10);
  if (isNaN(minutes) || minutes < 15 || minutes > 720) {
    showToast("Goal must be between 15 and 720 minutes");
    return;
  }
  state.settings.dailyGoalMinutes = minutes;
  renderAll();
  showToast(`Daily goal set to ${formatDuration(minutes * 60)}`);
}

function saveExam() {
  state.settings.examName = els.examName.value.trim();
  state.settings.examDate = els.examDate.value || null;
  renderAll();
  showToast(
    state.settings.examDate ? "Exam countdown saved" : "Exam countdown cleared",
  );
}

function toggleTheme() {
  state.settings.darkMode = !state.settings.darkMode;
  applyTheme();
  saveState();
}

function bindEvents() {
  els.themeToggle.addEventListener("click", toggleTheme);
  const settingsDarkModeToggle = document.getElementById("settingsDarkModeToggle");
  if (settingsDarkModeToggle) {
    settingsDarkModeToggle.addEventListener("change", (e) => {
      state.settings.darkMode = e.target.checked;
      applyTheme();
      saveState();
    });
  }
  if (window.DrawerBehavior && typeof window.DrawerBehavior.attach === "function") {
    if (window.appDrawer && typeof window.appDrawer.destroy === "function") {
      window.appDrawer.destroy();
    }
    window.appDrawer = window.DrawerBehavior.attach({
      drawer: els.sidebar,
      toggleButton: els.menuToggle,
      backdropId: "appScrim",
      backdropClass: "app-scrim",
      openClasses: ["open", "active"],
      bodyOpenClass: "sidebar-open",
      mobileQuery: "(max-width: 768px)",
    });
  } else if (els.menuToggle) {
    els.menuToggle.addEventListener("click", () =>
      els.sidebar.classList.toggle("open"),
    );
  }

  $$(".nav-item, .mobile-nav__item").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.view));
  });

  $$("[data-view-link]").forEach((btn) => {
    btn.addEventListener("click", () => navigateTo(btn.dataset.viewLink));
  });

  $$(".timer-tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      $$(".timer-tab").forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const isPomo = tab.dataset.timer === "pomodoro";
      $("#freeTimerPanel").classList.toggle("timer-panel--active", !isPomo);
      $("#pomodoroPanel").classList.toggle("timer-panel--active", isPomo);
    });
  });

  els.startBtn.addEventListener("click", startTimer);
  els.pauseBtn.addEventListener("click", pauseTimer);
  els.stopBtn.addEventListener("click", () => stopTimer(true));
  els.pomoStartBtn.addEventListener("click", startPomodoro);
  els.pomoPauseBtn.addEventListener("click", pausePomodoro);
  els.pomoSkipBtn.addEventListener("click", () => {
    // 1. Timer ko roko
    clearInterval(pomoInterval);
    pomoInterval = null;
    pomoRunning = false;

    // 2. Agar padhai ka time 0 se zyada hai toh session save karo
    if (pomoSeconds > 0) {
      completePomodoroStudy();
    }

    // 3. Timer reset karke screen update karo
    pomoSeconds = 0;
    updatePomodoroDisplay();
    setPomodoroButtons();
  });
  els.saveGoalBtn.addEventListener("click", saveGoal);
  els.saveExamBtn.addEventListener("click", saveExam);
  els.soundToggle.addEventListener("change", () => {
    state.settings.soundEnabled = els.soundToggle.checked;
    saveState();
  });
  els.addSubjectBtn.addEventListener("click", openModal);
  els.closeModal.addEventListener("click", closeModalFn);
  els.cancelModal.addEventListener("click", closeModalFn);
  els.subjectModal.addEventListener("click", (e) => {
    if (e.target === els.subjectModal) closeModalFn();
  });
  els.subjectForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addSubject(els.subjectName.value, els.colorPicker._getSelected());
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !els.subjectModal.hidden) closeModalFn();
  });
}
function init() {
  applyTheme();
  initColorPicker();
  bindEvents();
  els.freeRingProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
  els.pomoRingProgress.style.strokeDasharray = RING_CIRCUMFERENCE;
  updateTimerDisplay();
  startPomodoroPhase();
  setTimerButtons();
  setPomodoroButtons();
  renderAll();
}

document.addEventListener("DOMContentLoaded", () => {
  if (typeof init === "function") {
    init();
    console.log("🚀 MeShine Core Engine Successfully Started!");
  } else {
    console.warn(
      "⚠️ init function nahi mili! Check karo app.js sahi se load hui hai ya nahi.",
    );
  }
});
// --- Ultra-Safe Live Card Sync & Share ---
function syncWrappedCardData() {
  try {
    let streakText = "0 Days";
    let hoursText = "0m";
    let subjectText = "General";
    let rankText = "Beginner 🌱";

    // 1. Safe State Reading
    if (typeof state !== "undefined" && state) {
      if (state.streak && state.streak.current !== undefined) {
        streakText = state.streak.current + " Days";
      }
      if (Array.isArray(state.subjects) && state.subjects.length > 0) {
        subjectText = state.subjects[0].name || "General";
      }
    }

    // 2. Safe DOM Updates
    const hoursEl = document.getElementById("wrapped-hours");
    const streakEl = document.getElementById("wrapped-streak");
    const subjectEl = document.getElementById("wrapped-subject");
    const rankEl = document.getElementById("wrapped-rank");

    if (hoursEl) hoursEl.innerText = hoursText;
    if (streakEl) streakEl.innerText = "🔥 " + streakText;
    if (subjectEl) subjectEl.innerText = "📚 " + subjectText;
    if (rankEl) rankEl.innerText = rankText;
  } catch (err) {
    console.warn("Wrapped Sync Warning: ", err);
  }
}
// --- Helper: Convert Base64 DataURL directly to File Object ---
function dataURLtoFile(dataurl, filename) {
  const arr = dataurl.split(",");
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);

  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }

  return new File([u8arr], filename, { type: mime });
}

// --- Share Progress Card Main Function ---
async function shareWrappedCard() {
  const card = document.getElementById("study-wrapped-card");
  const btn = document.getElementById("shareCardBtn");

  if (!card) {
    alert("Error: 'study-wrapped-card' element not found in HTML!");
    return;
  }

  const originalText = btn ? btn.innerText : "📸 Share Progress Card";
  if (btn) btn.innerText = "⏳ Generating Card...";

  try {
    if (typeof syncWrappedCardData === "function") {
      syncWrappedCardData();
    }

    // 1. Render card to canvas using active 135deg linear gradient & palette text color
    const canvas = await renderWrappedCardToCanvas(card);
    const imageDataUrl = canvas.toDataURL("image/png");

    try {
      if (window.Capacitor && window.Capacitor.Plugins) {
        const { Filesystem, Share } = window.Capacitor.Plugins;
        if (Filesystem && Share) {
          // Write the base64 string to a file in the Cache directory
          const base64Data = imageDataUrl.split(",")[1];
          const Directory = { Cache: 'CACHE' };
          const fileName = "study_card_share.png";

          const savedFile = await Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Cache
          });

          await Share.share({
            title: 'My Study Progress',
            files: [savedFile.uri]
          });
        }
      } else if (navigator.share) {
        // Fallback to web share API if not on Capacitor (no toast/download fallbacks)
        const file = dataURLtoFile(imageDataUrl, "studyflow-card.png");
        await navigator.share({
          title: "My Study Progress",
          text: "Check out my study progress on MeShine! 🚀",
          files: [file],
        });
      }
    } catch (shareErr) {
      if (shareErr.name !== "AbortError") {
        console.error("Share API failed:", shareErr);
      }
    }
  } catch (err) {
    if (err.name !== "AbortError") {
      console.error("Card generation error:", err);
    }
  } finally {
    if (btn) btn.innerText = originalText;
  }
}
function updateWrappedCardData(
  weeklyTimeText,
  streakCount,
  topSubText,
  userRankText,
) {
  const hoursEl = document.getElementById("wrapped-hours");
  const streakEl = document.getElementById("wrapped-streak");
  const subjectEl = document.getElementById("wrapped-subject");
  const rankEl = document.getElementById("wrapped-rank");

  if (hoursEl) hoursEl.innerText = weeklyTimeText || "0m";
  if (streakEl) streakEl.innerText = "🔥 " + (streakCount || 0) + " Days";
  if (subjectEl) subjectEl.innerText = "📚 " + (topSubText || "None");
  if (rankEl) rankEl.innerText = (userRankText || "Beginner") + " 🏆";
}
// --- Auto-Sync Card with Real App Data ---
function autoSyncCardData() {
  try {
    if (typeof state === "undefined" || !state) return;

    // 1. Real Streak
    const streak =
      state.streak && state.streak.current ? state.streak.current : 0;

    // 2. Real Total Study Time
    let totalSeconds = 0;
    if (Array.isArray(state.sessions)) {
      state.sessions.forEach((session) => {
        const sec =
          session.seconds ||
          session.duration ||
          (session.minutes ? session.minutes * 60 : 0);
        totalSeconds += sec;
      });
    }

    const totalMinutes = Math.floor(totalSeconds / 60);
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const timeText = hours > 0 ? hours + "h " + mins + "m" : mins + "m";

    // 3. Top Subject
    let topSub = "General";
    if (Array.isArray(state.subjects) && state.subjects.length > 0) {
      topSub = state.subjects[0].name || "General";
    }

    // 4. Rank Calculation
    let rank = "Learner";
    if (hours >= 50) rank = "Master 👑";
    else if (hours >= 10) rank = "Warrior ⚔️";
    else rank = "Beginner 🌱";

    // 5. Card UI update karo
    if (typeof updateWrappedCardData === "function") {
      updateWrappedCardData(timeText, streak, topSub, rank);
    }
  } catch (e) {
    console.error("autoSyncCardData error:", e);
  }
}

// App chalte hi har 2 second me card ko live sync karega
setInterval(autoSyncCardData, 2000);
// --- Study Analytics Wrapped Card Gradients (Tap-to-Cycle) ---
const WRAPPED_CARD_PALETTES = [
  { name: "Electric Violet", from: "#7C3AED", to: "#C026D3", textColor: "#FFFFFF" },
  { name: "Sunset Pop", from: "#FF3D81", to: "#FF8A3D", textColor: "#FFFFFF" },
  { name: "Cyber Blue", from: "#2563FF", to: "#00D4FF", textColor: "#FFFFFF" },
  { name: "Mint Fresh", from: "#00C896", to: "#7CF5C6", textColor: "#053B2C" },
  { name: "Lime Acid", from: "#84CC16", to: "#D9F99D", textColor: "#1F3305" },
  { name: "Bubblegum", from: "#F472B6", to: "#A78BFA", textColor: "#FFFFFF" },
  { name: "Peach Lavender", from: "#FB923C", to: "#E879F9", textColor: "#FFFFFF" },
  { name: "Midnight Neon", from: "#1E1B4B", to: "#6D28D9", textColor: "#FFFFFF" },
];

const WRAPPED_PALETTE_STORAGE_KEY = "studyflow_theme";
let currentWrappedPaletteIndex = 0;

function parseWrappedHexColor(hex) {
  const clean = String(hex || "#FFFFFF").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  const num = Number.parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 255, g: 255, b: 255 };
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function getWrappedRelativeLuminance(rgb) {
  const toLinear = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return (
    0.2126 * toLinear(rgb.r) +
    0.7152 * toLinear(rgb.g) +
    0.0722 * toLinear(rgb.b)
  );
}

function getWrappedContrastRatio(lumA, lumB) {
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

function getWrappedPaletteStyles(palette) {
  const textRgb = parseWrappedHexColor(palette.textColor);
  const textLum = getWrappedRelativeLuminance(textRgb);
  const isLightText = textLum > 0.5;

  const boxOverlayRgb = isLightText
    ? { r: 255, g: 255, b: 255 }
    : { r: 0, g: 0, b: 0 };
  const boxOverlayAlpha = isLightText ? 0.18 : 0.12;
  const boxBg = isLightText
    ? "rgba(255, 255, 255, 0.18)"
    : "rgba(0, 0, 0, 0.12)";
  const borderColor = isLightText
    ? "rgba(255, 255, 255, 0.22)"
    : "rgba(0, 0, 0, 0.14)";
  const mutedAlpha = isLightText ? 0.9 : 0.85;
  const mutedTextColor = `rgba(${textRgb.r}, ${textRgb.g}, ${textRgb.b}, ${mutedAlpha})`;
  const textShadow = isLightText ? "0 1px 2px rgba(0, 0, 0, 0.18)" : "none";

  // Check contrast of yellow rank text (#FDE047) on the blended badge area (75% down gradient)
  const fromRgb = parseWrappedHexColor(palette.from);
  const toRgb = parseWrappedHexColor(palette.to);
  const mix = (a, b, t) => a + (b - a) * t;
  const badgeBase = {
    r: mix(fromRgb.r, toRgb.r, 0.75),
    g: mix(fromRgb.g, toRgb.g, 0.75),
    b: mix(fromRgb.b, toRgb.b, 0.75),
  };
  const badgeBlended = {
    r: mix(badgeBase.r, boxOverlayRgb.r, boxOverlayAlpha),
    g: mix(badgeBase.g, boxOverlayRgb.g, boxOverlayAlpha),
    b: mix(badgeBase.b, boxOverlayRgb.b, boxOverlayAlpha),
  };
  const badgeLum = getWrappedRelativeLuminance(badgeBlended);
  const yellowLum = getWrappedRelativeLuminance(parseWrappedHexColor("#FDE047"));
  const rankColor =
    getWrappedContrastRatio(yellowLum, badgeLum) >= 4.0
      ? "#FDE047"
      : palette.textColor;

  return {
    isLightText,
    textColor: palette.textColor,
    mutedTextColor,
    boxBg,
    borderColor,
    rankColor,
    textShadow,
  };
}

function getSavedWrappedPaletteIndex() {
  try {
    const raw = localStorage.getItem(WRAPPED_PALETTE_STORAGE_KEY);
    if (raw === null || !/^\d+$/.test(raw.trim())) {
      localStorage.setItem(WRAPPED_PALETTE_STORAGE_KEY, "0");
      return 0;
    }
    const idx = Number.parseInt(raw.trim(), 10);
    if (
      !Number.isInteger(idx) ||
      idx < 0 ||
      idx >= WRAPPED_CARD_PALETTES.length
    ) {
      localStorage.setItem(WRAPPED_PALETTE_STORAGE_KEY, "0");
      return 0;
    }
    return idx;
  } catch (_err) {
    return 0;
  }
}

function getCurrentWrappedPalette() {
  return (
    WRAPPED_CARD_PALETTES[currentWrappedPaletteIndex] ||
    WRAPPED_CARD_PALETTES[0]
  );
}

function applyWrappedCardPalette(index, persist = true) {
  const count = WRAPPED_CARD_PALETTES.length;
  const safeIndex =
    Number.isInteger(index) && index >= 0 ? index % count : 0;
  currentWrappedPaletteIndex = safeIndex;

  const palette = WRAPPED_CARD_PALETTES[safeIndex];
  const styles = getWrappedPaletteStyles(palette);
  const card = document.getElementById("study-wrapped-card");

  if (card) {
    card.style.setProperty("--wrapped-from", palette.from);
    card.style.setProperty("--wrapped-to", palette.to);
    card.style.setProperty("--wrapped-text", styles.textColor);
    card.style.setProperty("--wrapped-text-muted", styles.mutedTextColor);
    card.style.setProperty("--wrapped-box-bg", styles.boxBg);
    card.style.setProperty("--wrapped-border", styles.borderColor);
    card.style.setProperty("--wrapped-rank-color", styles.rankColor);
    card.style.setProperty("--wrapped-text-shadow", styles.textShadow);
    card.dataset.paletteIndex = String(safeIndex);
    card.dataset.paletteName = palette.name;
  }

  if (persist) {
    try {
      localStorage.setItem(WRAPPED_PALETTE_STORAGE_KEY, String(safeIndex));
    } catch (_err) {
      // Ignore storage write failures
    }
  }
}

function cycleWrappedCardPalette() {
  applyWrappedCardPalette(
    (currentWrappedPaletteIndex + 1) % WRAPPED_CARD_PALETTES.length,
    true,
  );
}

function createWrappedCardLinearGradient(ctx, width, height, palette) {
  const x0 = (width - height) / 4;
  const y0 = (height - width) / 4;
  const x1 = (3 * width + height) / 4;
  const y1 = (3 * height + width) / 4;
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
  gradient.addColorStop(0, palette.from);
  gradient.addColorStop(1, palette.to);
  return gradient;
}

function drawWrappedRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

async function renderWrappedCardToCanvas(card) {
  const palette = getCurrentWrappedPalette();
  const styles = getWrappedPaletteStyles(palette);
  const scale = 2;
  const rect = card.getBoundingClientRect();
  const cssWidth = Math.max(1, Math.round(rect.width || 360));
  const cssHeight = Math.max(1, Math.round(rect.height || 390));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = cssWidth * scale;
  outCanvas.height = cssHeight * scale;
  const ctx = outCanvas.getContext("2d");

  // Paint true 135deg canvas linear gradient matching the active palette
  ctx.fillStyle = createWrappedCardLinearGradient(
    ctx,
    outCanvas.width,
    outCanvas.height,
    palette,
  );
  ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);

  if (typeof html2canvas !== "undefined") {
    const overlayCanvas = await html2canvas(card, {
      scale,
      useCORS: true,
      allowTaint: true,
      backgroundColor: null,
      onclone: (clonedDoc) => {
        const clonedCard = clonedDoc.getElementById("study-wrapped-card");
        if (!clonedCard) return;
        clonedCard.style.background = "transparent";
        clonedCard.style.backgroundImage = "none";
        clonedCard.style.boxShadow = "none";
        clonedCard.style.borderRadius = "0";
        clonedCard.style.transform = "none";
        clonedCard.style.transition = "none";
        clonedCard.style.color = styles.textColor;
        clonedCard.style.textShadow = styles.textShadow;

        clonedCard
          .querySelectorAll(".wrapped-tag, .wrapped-hero, .stat-box, .wrapped-badge")
          .forEach((el) => {
            el.style.backgroundColor = styles.boxBg;
            el.style.transition = "none";
          });
        clonedCard
          .querySelectorAll(".wrapped-logo, .wrapped-tag, .wrapped-hero h2, .stat-box span, .wrapped-badge")
          .forEach((el) => {
            el.style.color = styles.textColor;
            el.style.transition = "none";
          });
        clonedCard
          .querySelectorAll(".wrapped-hero p, .stat-box small, .wrapped-footer p")
          .forEach((el) => {
            el.style.color = styles.mutedTextColor;
            el.style.transition = "none";
          });
        const rankStrong = clonedCard.querySelector(".wrapped-badge strong");
        if (rankStrong) {
          rankStrong.style.color = styles.rankColor;
          rankStrong.style.transition = "none";
        }
        const footer = clonedCard.querySelector(".wrapped-footer");
        if (footer) {
          footer.style.borderTopColor = styles.borderColor;
          footer.style.transition = "none";
        }
      },
    });
    ctx.drawImage(overlayCanvas, 0, 0, outCanvas.width, outCanvas.height);
    return outCanvas;
  }

  // Fallback Canvas 2D layout if html2canvas is unavailable (e.g. offline)
  ctx.scale(scale, scale);
  const pad = 20;
  const innerW = cssWidth - pad * 2;
  const hoursText = document.getElementById("wrapped-hours")?.innerText || "0h 0m";
  const streakText = document.getElementById("wrapped-streak")?.innerText || "🔥 0 Days";
  const subjectText = document.getElementById("wrapped-subject")?.innerText || "📚 None";
  const rankText = document.getElementById("wrapped-rank")?.innerText || "Beginner 🏆";

  ctx.textBaseline = "middle";
  ctx.fillStyle = styles.textColor;
  ctx.font = "900 18px Nunito, system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("MESHINE", pad, pad + 14);

  drawWrappedRoundedRect(ctx, cssWidth - pad - 110, pad + 2, 110, 24, 12);
  ctx.fillStyle = styles.boxBg;
  ctx.fill();
  ctx.fillStyle = styles.textColor;
  ctx.font = "800 11px Nunito, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("WEEKLY REPORT", cssWidth - pad - 55, pad + 14);

  const heroY = pad + 44;
  drawWrappedRoundedRect(ctx, pad, heroY, innerW, 92, 18);
  ctx.fillStyle = styles.boxBg;
  ctx.fill();
  ctx.fillStyle = styles.textColor;
  ctx.font = "900 36px Nunito, system-ui, sans-serif";
  ctx.fillText(hoursText, cssWidth / 2, heroY + 38);
  ctx.fillStyle = styles.mutedTextColor;
  ctx.font = "600 13px Inter, system-ui, sans-serif";
  ctx.fillText("Studied This Week", cssWidth / 2, heroY + 70);

  const gridY = heroY + 104;
  const boxW = (innerW - 8) / 2;
  [
    { val: streakText, label: "Current Streak", x: pad },
    { val: subjectText, label: "Top Subject", x: pad + boxW + 8 },
  ].forEach((item) => {
    drawWrappedRoundedRect(ctx, item.x, gridY, boxW, 64, 16);
    ctx.fillStyle = styles.boxBg;
    ctx.fill();
    ctx.fillStyle = styles.textColor;
    ctx.font = "900 15px Nunito, system-ui, sans-serif";
    ctx.fillText(item.val, item.x + boxW / 2, gridY + 24);
    ctx.fillStyle = styles.mutedTextColor;
    ctx.font = "700 11px Inter, system-ui, sans-serif";
    ctx.fillText(item.label, item.x + boxW / 2, gridY + 46);
  });

  const badgeY = gridY + 76;
  drawWrappedRoundedRect(ctx, pad, badgeY, innerW, 44, 16);
  ctx.fillStyle = styles.boxBg;
  ctx.fill();
  ctx.font = "600 13px Inter, system-ui, sans-serif";
  const prefix = "Rank: ";
  const prefixW = ctx.measureText(prefix).width;
  ctx.font = "700 13px Inter, system-ui, sans-serif";
  const rankW = ctx.measureText(rankText).width;
  const startX = (cssWidth - (prefixW + rankW)) / 2;
  ctx.textAlign = "left";
  ctx.fillStyle = styles.textColor;
  ctx.font = "600 13px Inter, system-ui, sans-serif";
  ctx.fillText(prefix, startX, badgeY + 22);
  ctx.fillStyle = styles.rankColor;
  ctx.font = "700 13px Inter, system-ui, sans-serif";
  ctx.fillText(rankText, startX + prefixW, badgeY + 22);

  const footerY = badgeY + 56;
  ctx.strokeStyle = styles.borderColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(pad, footerY);
  ctx.lineTo(cssWidth - pad, footerY);
  ctx.stroke();
  ctx.fillStyle = styles.mutedTextColor;
  ctx.font = "600 11px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Track your study goals with MeShine 🚀", cssWidth / 2, footerY + 20);

  return outCanvas;
}

// Initialize wrapped card gradient & tap-to-cycle interaction
window.addEventListener("DOMContentLoaded", function () {
  applyWrappedCardPalette(getSavedWrappedPaletteIndex(), false);

  const card = document.getElementById("study-wrapped-card");
  if (card) {
    card.addEventListener("click", cycleWrappedCardPalette);
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        cycleWrappedCardPalette();
      }
    });
  }
});
// --- Syllabus Tracker (Connected to App's Subjects) ---
let syllabusTasks =
  JSON.parse(localStorage.getItem("studyflow_syllabus")) || [];

function syncSyllabusSubjectsDropdown() {
  const select = document.getElementById("syllabus-subject-select");
  if (!select) return;

  const currentSelected = select.value;
  select.innerHTML = "";

  let subList = [];

  // 1. App ke state se subjects fetch karo
  if (
    typeof state !== "undefined" &&
    state &&
    Array.isArray(state.subjects) &&
    state.subjects.length > 0
  ) {
    subList = state.subjects.map((s) =>
      typeof s === "string" ? s : s.name || "General",
    );
  }

  // 2. LocalStorage fallback
  if (subList.length === 0) {
    try {
      const localState = JSON.parse(
        localStorage.getItem("studyflow_state") || "{}",
      );
      if (localState && Array.isArray(localState.subjects)) {
        subList = localState.subjects.map((s) =>
          typeof s === "string" ? s : s.name || "General",
        );
      }
    } catch (e) {}
  }

  if (subList.length === 0) subList = ["General"];

  // Duplicate names hatao
  subList = [...new Set(subList)];

  // Dropdown populate karo
  subList.forEach((sub) => {
    const opt = document.createElement("option");
    opt.value = sub;
    opt.textContent = "📚 " + sub;
    select.appendChild(opt);
  });

  if (currentSelected && subList.includes(currentSelected)) {
    select.value = currentSelected;
  }
}

function saveAndRenderSyllabus() {
  localStorage.setItem("studyflow_syllabus", JSON.stringify(syllabusTasks));
  renderSyllabusList();
}

function addChapterTask() {
  const input = document.getElementById("chapter-input");
  const subjectSelect = document.getElementById("syllabus-subject-select");

  const text = input ? input.value.trim() : "";
  const selectedSubject = subjectSelect ? subjectSelect.value : "General";

  if (!text) return;

  syllabusTasks.push({
    id: Date.now(),
    text: text,
    subject: selectedSubject,
    completed: false,
  });

  input.value = "";
  saveAndRenderSyllabus();
}

function toggleTaskComplete(id) {
  syllabusTasks = syllabusTasks.map((task) => {
    if (task.id === id) task.completed = !task.completed;
    return task;
  });
  saveAndRenderSyllabus();
}

function deleteTask(id) {
  syllabusTasks = syllabusTasks.filter((task) => task.id !== id);
  saveAndRenderSyllabus();
}

function renderSyllabusList() {
  syncSyllabusSubjectsDropdown();

  const list = document.getElementById("syllabus-task-list");
  const subjectSelect = document.getElementById("syllabus-subject-select");
  if (!list) return;

  const currentSubject = subjectSelect ? subjectSelect.value : "General";
  list.innerHTML = "";

  const filteredTasks = syllabusTasks.filter(
    (task) => (task.subject || "General") === currentSubject,
  );

  let completedCount = 0;

  filteredTasks.forEach((task) => {
    if (task.completed) completedCount++;

    const li = document.createElement("li");
    const isChecked = task.completed ? "checked" : "";
    const completedClass = task.completed ? "completed" : "";

    li.className = "task-item " + completedClass;
    li.innerHTML =
      '<div class="task-item-left">' +
      '<input type="checkbox" ' +
      isChecked +
      ' onchange="toggleTaskComplete(' +
      task.id +
      ')">' +
      "<span>" +
      task.text +
      "</span>" +
      "</div>" +
      '<button class="delete-btn" onclick="deleteTask(' +
      task.id +
      ')">🗑️</button>';

    list.appendChild(li);
  });

  const total = filteredTasks.length;
  const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  const textEl = document.getElementById("syllabus-progress-text");
  const fillEl = document.getElementById("syllabus-progress-fill");

  if (textEl) textEl.innerText = percent + "%";
  if (fillEl) fillEl.style.width = percent + "%";
}

// Har 1.5 second me update automatic synchronise hota rahega
setInterval(renderSyllabusList, 1500);
// --- Quick Notes Logic ---
let quickNotes = JSON.parse(localStorage.getItem("studyflow_notes")) || [];

function saveAndRenderNotes() {
  localStorage.setItem("studyflow_notes", JSON.stringify(quickNotes));
  renderQuickNotes();
}

function addQuickNote() {
  const titleInput = document.getElementById("note-title-input");
  const contentInput = document.getElementById("note-content-input");

  const title = titleInput ? titleInput.value.trim() : "";
  const content = contentInput ? contentInput.value.trim() : "";

  if (!title && !content) return;

  quickNotes.unshift({
    id: Date.now(),
    title: title || "Untitled Note",
    content: content,
    date: new Date().toLocaleDateString(),
  });

  if (titleInput) titleInput.value = "";
  if (contentInput) contentInput.value = "";

  saveAndRenderNotes();
}

function deleteQuickNote(id) {
  quickNotes = quickNotes.filter((note) => note.id !== id);
  saveAndRenderNotes();
}

function renderQuickNotes() {
  const container = document.getElementById("quick-notes-list");
  if (!container) return;

  container.innerHTML = "";

  if (quickNotes.length === 0) {
    container.innerHTML =
      '<p style="color: #777; font-size: 13px; text-align: center;">Koi saved note nahi hai. Naya note add karein!</p>';
    return;
  }

  quickNotes.forEach((note) => {
    const div = document.createElement("div");
    div.className = "note-item";
    div.innerHTML =
      '<div class="note-item-header">' +
      "<h4>" +
      note.title +
      "</h4>" +
      '<button class="delete-note-btn" onclick="deleteQuickNote(' +
      note.id +
      ')">🗑️</button>' +
      "</div>" +
      "<p>" +
      note.content +
      "</p>";

    container.appendChild(div);
  });
}

// Sidebar overlay close logic (legacy #sidebarOverlay compatibility)
const sidebarOverlayEl = document.getElementById("sidebarOverlay");
if (sidebarOverlayEl) {
  const closeSidebarMenu = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (window.appDrawer && typeof window.appDrawer.close === "function") {
      window.appDrawer.close();
      return;
    }
    const sb = document.getElementById("sidebar");
    if (sb) sb.classList.remove("open", "active");
    if (typeof els !== "undefined" && els.sidebar) {
      els.sidebar.classList.remove("open", "active");
    }
    sidebarOverlayEl.classList.remove("active");
    document.body.classList.remove("sidebar-open");
    document.documentElement.classList.remove("sidebar-open");
  };

  sidebarOverlayEl.addEventListener("pointerdown", closeSidebarMenu);
  sidebarOverlayEl.addEventListener("click", closeSidebarMenu);
}

// ===== LIFEFLOW MINI-APP MODULE MANAGERS =====

// --- HABIT TRACKER ---
let habitData = JSON.parse(localStorage.getItem("lifeflow_habits")) || [
  {
    id: 1,
    name: "Morning Meditation",
    frequency: "daily",
    streak: 5,
    completedToday: true,
  },
  {
    id: 2,
    name: "Read 20 Pages",
    frequency: "daily",
    streak: 3,
    completedToday: false,
  },
];

function renderHabits() {
  const container = document.getElementById("habitsList");
  const activeEl = document.getElementById("habitActiveCount");
  const streakEl = document.getElementById("habitBestStreak");
  const rateEl = document.getElementById("habitTodayRate");

  if (activeEl) activeEl.textContent = habitData.length;
  const bestStreak = habitData.reduce((max, h) => Math.max(max, h.streak), 0);
  if (streakEl) streakEl.textContent = `${bestStreak} days`;
  const completed = habitData.filter((h) => h.completedToday).length;
  const rate = habitData.length
    ? Math.round((completed / habitData.length) * 100)
    : 0;
  if (rateEl) rateEl.textContent = `${rate}%`;

  if (!container) return;
  container.innerHTML = "";

  if (habitData.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-secondary); text-align:center; padding:1rem;">No habits added yet.</p>';
    return;
  }

  habitData.forEach((h) => {
    const div = document.createElement("div");
    div.className = "stat-card";
    div.style.cssText =
      "display:flex; justify-content:space-between; align-items:center; cursor:pointer;";
    div.onclick = () => toggleHabit(h.id);
    div.innerHTML = `
      <div style="display:flex; align-items:center; gap:12px;">
        <span style="font-size:1.4rem;">${h.completedToday ? "✅" : "⭕"}</span>
        <div>
          <strong style="display:block; color:var(--text);">${h.name}</strong>
          <small style="color:var(--text-secondary);">${h.frequency} · 🔥 ${h.streak} day streak</small>
        </div>
      </div>
      <button class="btn btn--ghost btn--sm" onclick="event.stopPropagation(); deleteHabit(${h.id});">🗑️</button>
    `;
    container.appendChild(div);
  });
}

function toggleHabit(id) {
  habitData = habitData.map((h) => {
    if (h.id === id) {
      const nextState = !h.completedToday;
      return {
        ...h,
        completedToday: nextState,
        streak: nextState ? h.streak + 1 : Math.max(0, h.streak - 1),
      };
    }
    return h;
  });
  localStorage.setItem("lifeflow_habits", JSON.stringify(habitData));
  renderHabits();
}

function deleteHabit(id) {
  habitData = habitData.filter((h) => h.id !== id);
  localStorage.setItem("lifeflow_habits", JSON.stringify(habitData));
  renderHabits();
}

document.getElementById("addHabitBtn")?.addEventListener("click", () => {
  const name = prompt("Enter habit name:");
  if (name && name.trim()) {
    habitData.push({
      id: Date.now(),
      name: name.trim(),
      frequency: "daily",
      streak: 0,
      completedToday: false,
    });
    localStorage.setItem("lifeflow_habits", JSON.stringify(habitData));
    renderHabits();
  }
});

// --- GOAL TRACKER ---
let goalData = JSON.parse(localStorage.getItem("lifeflow_goals")) || [
  {
    id: 1,
    title: "Learn Modern Architecture",
    targetDate: "2026-12-31",
    progress: 65,
  },
];

function renderGoals() {
  const container = document.getElementById("goalsList");
  const activeEl = document.getElementById("goalActiveCount");
  const completedEl = document.getElementById("goalCompletedCount");

  if (activeEl)
    activeEl.textContent = goalData.filter((g) => g.progress < 100).length;
  if (completedEl)
    completedEl.textContent = goalData.filter((g) => g.progress >= 100).length;

  if (!container) return;
  container.innerHTML = "";

  if (goalData.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-secondary); text-align:center; padding:1rem;">No goals added yet.</p>';
    return;
  }

  goalData.forEach((g) => {
    const div = document.createElement("div");
    div.className = "stat-card";
    div.style.cssText = "display:flex; flex-direction:column; gap:8px;";
    div.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <strong style="color:var(--text);">${g.title}</strong>
        <small style="color:var(--text-secondary);">${g.progress}%</small>
      </div>
      <div style="width:100%; background:var(--border); height:8px; border-radius:4px; overflow:hidden;">
        <div style="width:${g.progress}%; background:var(--primary); height:100%;"></div>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:center; margin-top:4px;">
        <small style="color:var(--text-secondary);">Target: ${g.targetDate || "No date"}</small>
        <button class="btn btn--ghost btn--sm" onclick="deleteGoal(${g.id})">🗑️</button>
      </div>
    `;
    container.appendChild(div);
  });
}

function deleteGoal(id) {
  goalData = goalData.filter((g) => g.id !== id);
  localStorage.setItem("lifeflow_goals", JSON.stringify(goalData));
  renderGoals();
}

document.getElementById("addGoalBtn")?.addEventListener("click", () => {
  const title = prompt("Enter goal title:");
  if (title && title.trim()) {
    goalData.push({
      id: Date.now(),
      title: title.trim(),
      targetDate: "2026-12-31",
      progress: 10,
    });
    localStorage.setItem("lifeflow_goals", JSON.stringify(goalData));
    renderGoals();
  }
});

// --- EXPENSE TRACKER ---
let expenseData = JSON.parse(localStorage.getItem("lifeflow_expenses")) || [
  { id: 1, desc: "Coffee", amount: -4.5, category: "Food" },
  { id: 2, desc: "Freelance Work", amount: 250.0, category: "Income" },
];

function renderExpenses() {
  const container = document.getElementById("expenseList");
  const incomeEl = document.getElementById("expenseIncomeTotal");
  const expenseEl = document.getElementById("expenseTotal");
  const balanceEl = document.getElementById("expenseBalance");

  const income = expenseData
    .filter((e) => e.amount > 0)
    .reduce((sum, e) => sum + e.amount, 0);
  const expenses = Math.abs(
    expenseData
      .filter((e) => e.amount < 0)
      .reduce((sum, e) => sum + e.amount, 0),
  );
  const balance = income - expenses;

  if (incomeEl) incomeEl.textContent = `$${income.toFixed(2)}`;
  if (expenseEl) expenseEl.textContent = `$${expenses.toFixed(2)}`;
  if (balanceEl) balanceEl.textContent = `$${balance.toFixed(2)}`;

  if (!container) return;
  container.innerHTML = "";

  if (expenseData.length === 0) {
    container.innerHTML =
      '<p style="color:var(--text-secondary); text-align:center; padding:1rem;">No transactions logged yet.</p>';
    return;
  }

  expenseData.forEach((e) => {
    const div = document.createElement("div");
    div.className = "stat-card";
    div.style.cssText =
      "display:flex; justify-content:space-between; align-items:center;";
    const isIncome = e.amount > 0;
    div.innerHTML = `
      <div>
        <strong style="color:var(--text);">${e.desc}</strong>
        <small style="display:block; color:var(--text-secondary);">${e.category}</small>
      </div>
      <div style="display:flex; align-items:center; gap:12px;">
        <span style="font-weight:700; color:${isIncome ? "var(--success)" : "var(--danger)"};">
          ${isIncome ? "+" : ""}$${Math.abs(e.amount).toFixed(2)}
        </span>
        <button class="btn btn--ghost btn--sm" onclick="deleteExpense(${e.id})">🗑️</button>
      </div>
    `;
    container.appendChild(div);
  });
}

function deleteExpense(id) {
  expenseData = expenseData.filter((e) => e.id !== id);
  localStorage.setItem("lifeflow_expenses", JSON.stringify(expenseData));
  renderExpenses();
}

document.getElementById("addExpenseBtn")?.addEventListener("click", () => {
  const desc = prompt("Transaction Description:");
  const amountStr = prompt(
    "Amount (positive for income, negative for expense e.g. -15.50):",
  );
  if (desc && amountStr && !isNaN(parseFloat(amountStr))) {
    const amount = parseFloat(amountStr);
    expenseData.unshift({
      id: Date.now(),
      desc: desc.trim(),
      amount: amount,
      category: amount > 0 ? "Income" : "General",
    });
    localStorage.setItem("lifeflow_expenses", JSON.stringify(expenseData));
    renderExpenses();
  }
});

// --- WORKOUT TRACKER ---
let workoutToastShownKeys = new Set();
function showWorkoutToastFallback(msg) {
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.showSmartToast === "function") {
    WorkoutSmart.showSmartToast(msg, 2800);
    return;
  }
  if (!document.body) return;
  const existing = document.querySelector(".workout-smart-generic-toast");
  if (existing) existing.remove();
  const el = document.createElement("div");
  el.className = "workout-smart-generic-toast show";
  el.style.cssText = "position:fixed;bottom:30px;left:50%;transform:translateX(-50%);background:#131a2a;border:1px solid #1e293b;color:#f8fafc;padding:10px 18px;border-radius:9999px;font-size:0.875rem;font-weight:600;z-index:1000022;";
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 2800);
}

function workoutSafeGetJSON(key, defaultVal) {
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.safeGetJSON === "function") {
    return WorkoutSmart.safeGetJSON(key, defaultVal);
  }
  try {
    const raw = localStorage.getItem(key);
    if (raw === null || raw === undefined || raw === "") return defaultVal;
    return JSON.parse(raw);
  } catch (e) {
    if (!workoutToastShownKeys.has(key)) {
      workoutToastShownKeys.add(key);
      showWorkoutToastFallback("⚠️ Corrupted workout data detected; using safe defaults.");
    }
    return defaultVal;
  }
}

function workoutSafeSetJSON(key, val) {
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.safeSetJSON === "function") {
    return WorkoutSmart.safeSetJSON(key, val);
  }
  try {
    localStorage.setItem(key, typeof val === "string" ? val : JSON.stringify(val));
    return true;
  } catch (e) {
    showWorkoutToastFallback("⚠️ Storage full: unable to save workout data.");
    return false;
  }
}

function workoutSafeRemove(key) {
  try {
    localStorage.removeItem(key);
    return true;
  } catch (e) {
    return false;
  }
}

// Asia/Kolkata deterministic date helpers (UTC+05:30, no DST)
const WORKOUT_IST_OFFSET_MS = 5.5 * 3600 * 1000;
function getWorkoutISTParts(dateInput = Date.now()) {
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.getISTParts === "function") {
    return WorkoutSmart.getISTParts(dateInput);
  }
  let ms = typeof dateInput === "number" ? dateInput : Date.now();
  if (dateInput instanceof Date) ms = dateInput.getTime();
  else if (typeof dateInput === "string") {
    const parsed = parseWorkoutDateSafely(dateInput);
    ms = parsed ? parsed.getTime() : Date.now();
  }
  if (isNaN(ms)) ms = Date.now();
  const d = new Date(ms + WORKOUT_IST_OFFSET_MS);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const weekdayIdx = (d.getUTCDay() + 6) % 7;
  return {
    year,
    month,
    day,
    weekdayIdx,
    ymd: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
    ms
  };
}

function getWorkoutISTYMD(dateInput = Date.now()) {
  return getWorkoutISTParts(dateInput).ymd;
}

function getWorkoutTimestampSafe(w) {
  if (!w) return 0;
  if (w.isoDate) {
    const t = new Date(w.isoDate).getTime();
    if (!isNaN(t)) return t;
  }
  if (w.id && typeof w.id === "number" && w.id > 1500000000000) {
    return w.id;
  }
  if (w.date) {
    const parsed = parseWorkoutDateSafely(w.date);
    if (parsed && !isNaN(parsed.getTime())) return parsed.getTime();
  }
  return typeof w.id === "number" && !isNaN(w.id) ? w.id : 0;
}

// Weight unit conversion helpers (data is ALWAYS stored in kg internally)
function getWorkoutWeightUnit() {
  return typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.getWeightUnit === "function"
    ? WorkoutSmart.getWeightUnit()
    : "kg";
}

function formatWorkoutWeightVal(kgVal) {
  const num = Math.max(0, parseFloat(kgVal) || 0);
  if (getWorkoutWeightUnit() === "lb") {
    return Math.round(num * 2.20462 * 10) / 10;
  }
  return Math.round(num * 10) / 10;
}

function formatWorkoutVolumeVal(kgVol) {
  const num = Math.max(0, parseFloat(kgVol) || 0);
  if (getWorkoutWeightUnit() === "lb") {
    return Math.round(num * 2.20462);
  }
  return Math.round(num);
}

function inputToWorkoutKg(inputVal) {
  const num = parseFloat(inputVal);
  if (isNaN(num) || num < 0) return 0;
  if (getWorkoutWeightUnit() === "lb") {
    return Math.round((num / 2.20462) * 100) / 100;
  }
  return Math.round(num * 100) / 100;
}

// Derived data cache (recomputed only when workouts change or IST day rolls over)
let workoutDataRevision = 0;
let workoutLibraryRevision = 0;
let lastWorkoutRenderedDayKey = getWorkoutISTYMD(Date.now());
let workoutDerivedCache = {
  revision: -1,
  dayKey: "",
  sortedWorkouts: null,
  lastExerciseStats: null,
  prsMap: null,
  dashboardMetrics: null,
  statsSummary: null,
  weeklyVolume: null,
  calorieChart7d: null,
  muscleSplit: {},
  exerciseNames: null,
  libraryRev: -1,
  combinedLibrary: null
};
let workoutAnalyticsDirty = { stats: true, history: true, body: true };

function bumpWorkoutRevision() {
  workoutDataRevision++;
  workoutDerivedCache.revision = -1;
  workoutDerivedCache.sortedWorkouts = null;
  workoutDerivedCache.lastExerciseStats = null;
  workoutDerivedCache.prsMap = null;
  workoutDerivedCache.dashboardMetrics = null;
  workoutDerivedCache.statsSummary = null;
  workoutDerivedCache.weeklyVolume = null;
  workoutDerivedCache.calorieChart7d = null;
  workoutDerivedCache.muscleSplit = {};
  workoutAnalyticsDirty = { stats: true, history: true, body: true };
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.invalidateCaches === "function") {
    WorkoutSmart.invalidateCaches();
  }
}
window.getWorkoutDataRevision = () => workoutDataRevision;

function ensureWorkoutCacheFresh(todayKey) {
  if (workoutDerivedCache.revision !== workoutDataRevision || workoutDerivedCache.dayKey !== todayKey) {
    workoutDerivedCache.revision = workoutDataRevision;
    workoutDerivedCache.dayKey = todayKey;
    workoutDerivedCache.sortedWorkouts = null;
    workoutDerivedCache.lastExerciseStats = null;
    workoutDerivedCache.prsMap = null;
    workoutDerivedCache.dashboardMetrics = null;
    workoutDerivedCache.statsSummary = null;
    workoutDerivedCache.weeklyVolume = null;
    workoutDerivedCache.calorieChart7d = null;
    workoutDerivedCache.muscleSplit = {};
  }
}

function getCachedSortedWorkouts() {
  const todayKey = getWorkoutISTYMD(Date.now());
  ensureWorkoutCacheFresh(todayKey);
  if (workoutDerivedCache.sortedWorkouts) return workoutDerivedCache.sortedWorkouts;
  const sorted = [...premiumWorkoutData].sort((a, b) => getWorkoutTimestampSafe(b) - getWorkoutTimestampSafe(a));
  workoutDerivedCache.sortedWorkouts = sorted;
  return sorted;
}

function getCachedWorkoutPRs() {
  const todayKey = getWorkoutISTYMD(Date.now());
  ensureWorkoutCacheFresh(todayKey);
  if (workoutDerivedCache.prsMap) return workoutDerivedCache.prsMap;
  const prs = workoutSafeGetJSON("workout_prs", {}) || {};
  workoutDerivedCache.prsMap = prs && typeof prs === "object" && !Array.isArray(prs) ? prs : {};
  return workoutDerivedCache.prsMap;
}

function getCachedLastExerciseSetsMap() {
  const todayKey = getWorkoutISTYMD(Date.now());
  ensureWorkoutCacheFresh(todayKey);
  if (workoutDerivedCache.lastExerciseStats) return workoutDerivedCache.lastExerciseStats;
  const map = new Map();
  const sorted = getCachedSortedWorkouts();
  for (let i = 0; i < sorted.length; i++) {
    const w = sorted[i];
    if (w.exercises && Array.isArray(w.exercises)) {
      for (let j = 0; j < w.exercises.length; j++) {
        const e = w.exercises[j];
        const key = (e && e.name ? e.name : "").toLowerCase();
        if (!key || map.has(key)) continue;
        const completed = (e.sets || []).filter((s) => s && s.done !== false && (parseFloat(s.weight) > 0 || parseInt(s.reps, 10) > 0));
        if (completed.length > 0) {
          map.set(key, completed);
        }
      }
    } else if (w.name) {
      const key = w.name.toLowerCase();
      if (!map.has(key) && (w.weight > 0 || w.reps > 0)) {
        map.set(key, [{ weight: parseFloat(w.weight) || 0, reps: parseInt(w.reps, 10) || 0 }]);
      }
    }
  }
  workoutDerivedCache.lastExerciseStats = map;
  return map;
}

let premiumWorkoutData = (() => {
  const raw = workoutSafeGetJSON("lifeflow_premium_workouts", []);
  return Array.isArray(raw) ? raw : [];
})();
let workoutBodyMetrics = (() => {
  const raw = workoutSafeGetJSON("lifeflow_workout_metrics", null);
  return raw && typeof raw === "object" && !Array.isArray(raw)
    ? raw
    : { currentWeight: 59, goalWeight: 75 };
})();
if (workoutBodyMetrics.currentWeight === null || isNaN(workoutBodyMetrics.currentWeight) || workoutBodyMetrics.currentWeight <= 0) {
  workoutBodyMetrics.currentWeight = 59;
}
if (workoutBodyMetrics.goalWeight === null || isNaN(workoutBodyMetrics.goalWeight) || workoutBodyMetrics.goalWeight <= 0) {
  workoutBodyMetrics.goalWeight = 75;
}

// Helpers for body weight logs and measurements (scoped to workout_ prefix)
function getBodyWeightLog() {
  let log = workoutSafeGetJSON("workout_body_weight_log", null);
  if (!Array.isArray(log) || log.length === 0) {
    const pastMs = Date.now() - 14 * 86400000;
    log = [
      {
        id: "bw_init",
        date: getWorkoutISTYMD(pastMs),
        isoDate: getWorkoutISTYMD(pastMs),
        weight: workoutBodyMetrics.currentWeight || 59,
        timestamp: pastMs
      },
      {
        id: "bw_today",
        date: getWorkoutISTYMD(Date.now()),
        isoDate: getWorkoutISTYMD(Date.now()),
        weight: workoutBodyMetrics.currentWeight || 59,
        timestamp: Date.now()
      }
    ];
    workoutSafeSetJSON("workout_body_weight_log", log);
  }
  return log;
}

function saveBodyWeightLog(log) {
  workoutSafeSetJSON("workout_body_weight_log", log);
}

function getBodyMeasurements() {
  const list = workoutSafeGetJSON("workout_body_measurements", []);
  return Array.isArray(list) ? list : [];
}

function saveBodyMeasurements(measurements) {
  workoutSafeSetJSON("workout_body_measurements", measurements);
}

// 116 Common Exercises categorized by Muscle Group and Equipment (At least 100 exercises)
const WORKOUT_EXERCISES_DATABASE = [
  // Chest (17)
  { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell" },
  { name: "Incline Barbell Bench Press", muscle: "Chest", equipment: "Barbell" },
  { name: "Decline Bench Press", muscle: "Chest", equipment: "Barbell" },
  { name: "Dumbbell Bench Press", muscle: "Chest", equipment: "Dumbbell" },
  { name: "Incline Dumbbell Press", muscle: "Chest", equipment: "Dumbbell" },
  { name: "Decline Dumbbell Press", muscle: "Chest", equipment: "Dumbbell" },
  { name: "Chest Fly (Dumbbell)", muscle: "Chest", equipment: "Dumbbell" },
  { name: "Incline Dumbbell Fly", muscle: "Chest", equipment: "Dumbbell" },
  { name: "Cable Crossover", muscle: "Chest", equipment: "Cable" },
  { name: "Low-to-High Cable Fly", muscle: "Chest", equipment: "Cable" },
  { name: "High-to-Low Cable Fly", muscle: "Chest", equipment: "Cable" },
  { name: "Push-ups", muscle: "Chest", equipment: "Bodyweight" },
  { name: "Decline Push-ups", muscle: "Chest", equipment: "Bodyweight" },
  { name: "Chest Dips", muscle: "Chest", equipment: "Bodyweight" },
  { name: "Machine Chest Press", muscle: "Chest", equipment: "Machine" },
  { name: "Pec Deck Fly", muscle: "Chest", equipment: "Machine" },
  { name: "Incline Machine Chest Press", muscle: "Chest", equipment: "Machine" },

  // Back (19)
  { name: "Deadlift", muscle: "Back", equipment: "Barbell" },
  { name: "Barbell Bent-Over Row", muscle: "Back", equipment: "Barbell" },
  { name: "Pendlay Row", muscle: "Back", equipment: "Barbell" },
  { name: "T-Bar Row", muscle: "Back", equipment: "Barbell" },
  { name: "Barbell Shrugs", muscle: "Back", equipment: "Barbell" },
  { name: "One-Arm Dumbbell Row", muscle: "Back", equipment: "Dumbbell" },
  { name: "Dumbbell Pullover", muscle: "Back", equipment: "Dumbbell" },
  { name: "Incline Dumbbell Row", muscle: "Back", equipment: "Dumbbell" },
  { name: "Lat Pulldown", muscle: "Back", equipment: "Machine" },
  { name: "Seated Cable Row", muscle: "Back", equipment: "Cable" },
  { name: "Face Pull", muscle: "Back", equipment: "Cable" },
  { name: "Straight-Arm Cable Pulldown", muscle: "Back", equipment: "Cable" },
  { name: "Pull-ups", muscle: "Back", equipment: "Bodyweight" },
  { name: "Chin-ups", muscle: "Back", equipment: "Bodyweight" },
  { name: "Inverted Row", muscle: "Back", equipment: "Bodyweight" },
  { name: "Hyperextensions", muscle: "Back", equipment: "Bodyweight" },
  { name: "Machine Lat Pulldown", muscle: "Back", equipment: "Machine" },
  { name: "Seated Row Machine", muscle: "Back", equipment: "Machine" },
  { name: "Assisted Pull-up Machine", muscle: "Back", equipment: "Machine" },

  // Shoulders (18)
  { name: "Overhead Press (Barbell)", muscle: "Shoulders", equipment: "Barbell" },
  { name: "Push Press", muscle: "Shoulders", equipment: "Barbell" },
  { name: "Barbell Upright Row", muscle: "Shoulders", equipment: "Barbell" },
  { name: "Behind-the-Neck Press", muscle: "Shoulders", equipment: "Barbell" },
  { name: "Dumbbell Shoulder Press", muscle: "Shoulders", equipment: "Dumbbell" },
  { name: "Arnold Press", muscle: "Shoulders", equipment: "Dumbbell" },
  { name: "Dumbbell Lateral Raise", muscle: "Shoulders", equipment: "Dumbbell" },
  { name: "Front Dumbbell Raise", muscle: "Shoulders", equipment: "Dumbbell" },
  { name: "Rear Delt Dumbbell Fly", muscle: "Shoulders", equipment: "Dumbbell" },
  { name: "Dumbbell Shrugs", muscle: "Shoulders", equipment: "Dumbbell" },
  { name: "Cable Lateral Raise", muscle: "Shoulders", equipment: "Cable" },
  { name: "Cable Front Raise", muscle: "Shoulders", equipment: "Cable" },
  { name: "Cable Face Pull", muscle: "Shoulders", equipment: "Cable" },
  { name: "Reverse Pec Deck", muscle: "Shoulders", equipment: "Machine" },
  { name: "Machine Shoulder Press", muscle: "Shoulders", equipment: "Machine" },
  { name: "Machine Lateral Raise", muscle: "Shoulders", equipment: "Machine" },
  { name: "Pike Push-ups", muscle: "Shoulders", equipment: "Bodyweight" },
  { name: "Handstand Push-ups", muscle: "Shoulders", equipment: "Bodyweight" },

  // Biceps (14)
  { name: "Barbell Bicep Curl", muscle: "Biceps", equipment: "Barbell" },
  { name: "EZ-Bar Curl", muscle: "Biceps", equipment: "Barbell" },
  { name: "EZ-Bar Preacher Curl", muscle: "Biceps", equipment: "Barbell" },
  { name: "Dumbbell Bicep Curl", muscle: "Biceps", equipment: "Dumbbell" },
  { name: "Hammer Curl", muscle: "Biceps", equipment: "Dumbbell" },
  { name: "Incline Dumbbell Curl", muscle: "Biceps", equipment: "Dumbbell" },
  { name: "Concentration Curl", muscle: "Biceps", equipment: "Dumbbell" },
  { name: "Spider Curl", muscle: "Biceps", equipment: "Dumbbell" },
  { name: "Preacher Curl", muscle: "Biceps", equipment: "Dumbbell" },
  { name: "Cable Bicep Curl", muscle: "Biceps", equipment: "Cable" },
  { name: "Cable Hammer Curl", muscle: "Biceps", equipment: "Cable" },
  { name: "High Cable Curl", muscle: "Biceps", equipment: "Cable" },
  { name: "Machine Bicep Curl", muscle: "Biceps", equipment: "Machine" },
  { name: "Chin-ups (Close Grip)", muscle: "Biceps", equipment: "Bodyweight" },

  // Triceps (13)
  { name: "Close-Grip Bench Press", muscle: "Triceps", equipment: "Barbell" },
  { name: "Skull Crushers", muscle: "Triceps", equipment: "Barbell" },
  { name: "JM Press", muscle: "Triceps", equipment: "Barbell" },
  { name: "Overhead Triceps Extension", muscle: "Triceps", equipment: "Dumbbell" },
  { name: "Dumbbell Triceps Kickback", muscle: "Triceps", equipment: "Dumbbell" },
  { name: "Triceps Rope Pushdown", muscle: "Triceps", equipment: "Cable" },
  { name: "Triceps Bar Pushdown", muscle: "Triceps", equipment: "Cable" },
  { name: "Overhead Cable Triceps Extension", muscle: "Triceps", equipment: "Cable" },
  { name: "Cable Triceps Kickback", muscle: "Triceps", equipment: "Cable" },
  { name: "Machine Triceps Dip", muscle: "Triceps", equipment: "Machine" },
  { name: "Triceps Dips", muscle: "Triceps", equipment: "Bodyweight" },
  { name: "Diamond Push-ups", muscle: "Triceps", equipment: "Bodyweight" },
  { name: "Bench Dips", muscle: "Triceps", equipment: "Bodyweight" },

  // Legs (22)
  { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell" },
  { name: "Front Squat", muscle: "Legs", equipment: "Barbell" },
  { name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell" },
  { name: "Hip Thrust", muscle: "Legs", equipment: "Barbell" },
  { name: "Good Mornings", muscle: "Legs", equipment: "Barbell" },
  { name: "Goblet Squat", muscle: "Legs", equipment: "Dumbbell" },
  { name: "Bulgarian Split Squat", muscle: "Legs", equipment: "Dumbbell" },
  { name: "Dumbbell Romanian Deadlift", muscle: "Legs", equipment: "Dumbbell" },
  { name: "Walking Lunges", muscle: "Legs", equipment: "Dumbbell" },
  { name: "Dumbbell Step-ups", muscle: "Legs", equipment: "Dumbbell" },
  { name: "Leg Press", muscle: "Legs", equipment: "Machine" },
  { name: "Hack Squat", muscle: "Legs", equipment: "Machine" },
  { name: "Leg Extension", muscle: "Legs", equipment: "Machine" },
  { name: "Lying Leg Curl", muscle: "Legs", equipment: "Machine" },
  { name: "Seated Leg Curl", muscle: "Legs", equipment: "Machine" },
  { name: "Standing Calf Raise", muscle: "Legs", equipment: "Machine" },
  { name: "Seated Calf Raise", muscle: "Legs", equipment: "Machine" },
  { name: "Cable Pull-Through", muscle: "Legs", equipment: "Cable" },
  { name: "Cable Glute Kickback", muscle: "Legs", equipment: "Cable" },
  { name: "Bodyweight Squats", muscle: "Legs", equipment: "Bodyweight" },
  { name: "Jump Squats", muscle: "Legs", equipment: "Bodyweight" },
  { name: "Calf Raises (Bodyweight)", muscle: "Legs", equipment: "Bodyweight" },

  // Core (13)
  { name: "Plank", muscle: "Core", equipment: "Bodyweight" },
  { name: "Side Plank", muscle: "Core", equipment: "Bodyweight" },
  { name: "Hanging Leg Raise", muscle: "Core", equipment: "Bodyweight" },
  { name: "Hanging Knee Raise", muscle: "Core", equipment: "Bodyweight" },
  { name: "Captain's Chair Leg Raise", muscle: "Core", equipment: "Bodyweight" },
  { name: "Russian Twist", muscle: "Core", equipment: "Bodyweight" },
  { name: "Decline Crunch", muscle: "Core", equipment: "Bodyweight" },
  { name: "Bicycle Crunches", muscle: "Core", equipment: "Bodyweight" },
  { name: "Ab Rollout", muscle: "Core", equipment: "Bodyweight" },
  { name: "Hollow Body Hold", muscle: "Core", equipment: "Bodyweight" },
  { name: "Cable Crunch", muscle: "Core", equipment: "Cable" },
  { name: "Cable Woodchopper", muscle: "Core", equipment: "Cable" },
  { name: "Cable Twist", muscle: "Core", equipment: "Cable" }
];

const WORKOUT_DB_MAP = new Map(
  WORKOUT_EXERCISES_DATABASE.map((ex) => [ex.name.toLowerCase(), ex])
);

// Saved Split Templates (legacy compatibility)
const WORKOUT_SPLITS = {
  push: {
    name: "Push Day",
    exercises: [
      "Barbell Bench Press",
      "Overhead Press (Barbell)",
      "Incline Dumbbell Press",
      "Dumbbell Lateral Raise",
      "Triceps Rope Pushdown"
    ]
  },
  pull: {
    name: "Pull Day",
    exercises: [
      "Deadlift",
      "Lat Pulldown",
      "Barbell Bent-Over Row",
      "Face Pull",
      "Barbell Bicep Curl",
      "Hammer Curl"
    ]
  },
  leg: {
    name: "Leg Day",
    exercises: [
      "Barbell Back Squat",
      "Romanian Deadlift (RDL)",
      "Leg Press",
      "Leg Extension",
      "Standing Calf Raise"
    ]
  }
};

// Pre-made Routine Templates (PPL, Upper/Lower, Full Body, Bro Split)
const WORKOUT_TEMPLATES = [
  {
    id: "template_ppl_push",
    name: "Push Day",
    category: "Push/Pull/Legs",
    muscleGroups: "Chest, Shoulders, Triceps",
    days: ["Mon", "Thu"],
    exercises: [
      { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Incline Dumbbell Press", muscle: "Chest", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
      { name: "Overhead Press (Barbell)", muscle: "Shoulders", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Dumbbell Lateral Raise", muscle: "Shoulders", equipment: "Dumbbell", targetSets: 3, targetReps: 12 },
      { name: "Triceps Rope Pushdown", muscle: "Triceps", equipment: "Cable", targetSets: 3, targetReps: 12 }
    ]
  },
  {
    id: "template_ppl_pull",
    name: "Pull Day",
    category: "Push/Pull/Legs",
    muscleGroups: "Back, Biceps",
    days: ["Tue", "Fri"],
    exercises: [
      { name: "Deadlift", muscle: "Back", equipment: "Barbell", targetSets: 3, targetReps: 8 },
      { name: "Lat Pulldown", muscle: "Back", equipment: "Machine", targetSets: 3, targetReps: 10 },
      { name: "Barbell Bent-Over Row", muscle: "Back", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Face Pull", muscle: "Back", equipment: "Cable", targetSets: 3, targetReps: 15 },
      { name: "Barbell Bicep Curl", muscle: "Biceps", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Hammer Curl", muscle: "Biceps", equipment: "Dumbbell", targetSets: 3, targetReps: 12 }
    ]
  },
  {
    id: "template_ppl_legs",
    name: "Leg Day",
    category: "Push/Pull/Legs",
    muscleGroups: "Legs, Core",
    days: ["Wed", "Sat"],
    exercises: [
      { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 8 },
      { name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Leg Press", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 12 },
      { name: "Lying Leg Curl", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 12 },
      { name: "Standing Calf Raise", muscle: "Legs", equipment: "Machine", targetSets: 4, targetReps: 15 }
    ]
  },
  {
    id: "template_ul_upper",
    name: "Upper Body",
    category: "Upper/Lower",
    muscleGroups: "Chest, Back, Shoulders, Arms",
    days: ["Mon", "Thu"],
    exercises: [
      { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", targetSets: 4, targetReps: 8 },
      { name: "Barbell Bent-Over Row", muscle: "Back", equipment: "Barbell", targetSets: 4, targetReps: 8 },
      { name: "Dumbbell Shoulder Press", muscle: "Shoulders", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
      { name: "Lat Pulldown", muscle: "Back", equipment: "Machine", targetSets: 3, targetReps: 10 },
      { name: "Skull Crushers", muscle: "Triceps", equipment: "Barbell", targetSets: 3, targetReps: 12 },
      { name: "Dumbbell Bicep Curl", muscle: "Biceps", equipment: "Dumbbell", targetSets: 3, targetReps: 12 }
    ]
  },
  {
    id: "template_ul_lower",
    name: "Lower Body",
    category: "Upper/Lower",
    muscleGroups: "Legs, Core",
    days: ["Tue", "Fri"],
    exercises: [
      { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", targetSets: 4, targetReps: 8 },
      { name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Bulgarian Split Squat", muscle: "Legs", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
      { name: "Leg Extension", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 12 },
      { name: "Standing Calf Raise", muscle: "Legs", equipment: "Machine", targetSets: 4, targetReps: 15 },
      { name: "Hanging Leg Raise", muscle: "Core", equipment: "Bodyweight", targetSets: 3, targetReps: 12 }
    ]
  },
  {
    id: "template_full_body",
    name: "Full Body Workout",
    category: "Full Body",
    muscleGroups: "Full Body",
    days: ["Mon", "Wed", "Fri"],
    exercises: [
      { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 8 },
      { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", targetSets: 3, targetReps: 8 },
      { name: "Lat Pulldown", muscle: "Back", equipment: "Machine", targetSets: 3, targetReps: 10 },
      { name: "Overhead Press (Barbell)", muscle: "Shoulders", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Plank", muscle: "Core", equipment: "Bodyweight", targetSets: 3, targetReps: 60 }
    ]
  },
  {
    id: "template_bro_chest",
    name: "Chest Day (Bro Split)",
    category: "Bro Split",
    muscleGroups: "Chest",
    days: ["Mon"],
    exercises: [
      { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", targetSets: 4, targetReps: 8 },
      { name: "Incline Dumbbell Press", muscle: "Chest", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
      { name: "Chest Dips", muscle: "Chest", equipment: "Bodyweight", targetSets: 3, targetReps: 10 },
      { name: "Cable Crossover", muscle: "Chest", equipment: "Cable", targetSets: 3, targetReps: 12 },
      { name: "Push-ups", muscle: "Chest", equipment: "Bodyweight", targetSets: 3, targetReps: 15 }
    ]
  },
  {
    id: "template_bro_back",
    name: "Back Day (Bro Split)",
    category: "Bro Split",
    muscleGroups: "Back",
    days: ["Tue"],
    exercises: [
      { name: "Deadlift", muscle: "Back", equipment: "Barbell", targetSets: 4, targetReps: 6 },
      { name: "Pull-ups", muscle: "Back", equipment: "Bodyweight", targetSets: 3, targetReps: 8 },
      { name: "Barbell Bent-Over Row", muscle: "Back", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Lat Pulldown", muscle: "Back", equipment: "Machine", targetSets: 3, targetReps: 10 },
      { name: "Seated Cable Row", muscle: "Back", equipment: "Cable", targetSets: 3, targetReps: 12 }
    ]
  },
  {
    id: "template_bro_shoulders",
    name: "Shoulder Day (Bro Split)",
    category: "Bro Split",
    muscleGroups: "Shoulders",
    days: ["Wed"],
    exercises: [
      { name: "Overhead Press (Barbell)", muscle: "Shoulders", equipment: "Barbell", targetSets: 4, targetReps: 8 },
      { name: "Dumbbell Shoulder Press", muscle: "Shoulders", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
      { name: "Dumbbell Lateral Raise", muscle: "Shoulders", equipment: "Dumbbell", targetSets: 4, targetReps: 12 },
      { name: "Reverse Pec Deck", muscle: "Shoulders", equipment: "Machine", targetSets: 3, targetReps: 15 },
      { name: "Dumbbell Shrugs", muscle: "Shoulders", equipment: "Dumbbell", targetSets: 3, targetReps: 12 }
    ]
  },
  {
    id: "template_bro_legs",
    name: "Leg Day (Bro Split)",
    category: "Bro Split",
    muscleGroups: "Legs",
    days: ["Thu"],
    exercises: [
      { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", targetSets: 4, targetReps: 8 },
      { name: "Leg Press", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 10 },
      { name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Leg Extension", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 12 },
      { name: "Standing Calf Raise", muscle: "Legs", equipment: "Machine", targetSets: 4, targetReps: 15 }
    ]
  },
  {
    id: "template_bro_arms",
    name: "Arm Day (Bro Split)",
    category: "Bro Split",
    muscleGroups: "Biceps, Triceps",
    days: ["Fri"],
    exercises: [
      { name: "Close-Grip Bench Press", muscle: "Triceps", equipment: "Barbell", targetSets: 3, targetReps: 8 },
      { name: "Barbell Bicep Curl", muscle: "Biceps", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Skull Crushers", muscle: "Triceps", equipment: "Barbell", targetSets: 3, targetReps: 10 },
      { name: "Hammer Curl", muscle: "Biceps", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
      { name: "Triceps Rope Pushdown", muscle: "Triceps", equipment: "Cable", targetSets: 3, targetReps: 12 },
      { name: "Preacher Curl", muscle: "Biceps", equipment: "Dumbbell", targetSets: 3, targetReps: 12 }
    ]
  }
];

// Helper: Escape HTML string safely
function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Custom Exercises Store (workout_custom_exercises)
function getCustomExercises() {
  const list = workoutSafeGetJSON("workout_custom_exercises", []);
  return Array.isArray(list) ? list : [];
}

function saveCustomExercises(list) {
  workoutSafeSetJSON("workout_custom_exercises", list);
  workoutLibraryRevision++;
}

// Workout Favorites Store (workout_favorites)
function getWorkoutFavorites() {
  const favs = workoutSafeGetJSON("workout_favorites", []);
  return Array.isArray(favs) ? favs : [];
}

function saveWorkoutFavorites(favs) {
  workoutSafeSetJSON("workout_favorites", favs);
  workoutLibraryRevision++;
}

function toggleExerciseFavorite(name) {
  const favs = getWorkoutFavorites();
  const idx = favs.indexOf(name);
  if (idx >= 0) {
    favs.splice(idx, 1);
  } else {
    favs.push(name);
  }
  saveWorkoutFavorites(favs);
}

// Shared Combined Exercise Library (Built-in + Custom, sorted with favorites first, cached)
function getCombinedExerciseLibrary() {
  if (workoutDerivedCache.libraryRev === workoutLibraryRevision && workoutDerivedCache.combinedLibrary) {
    return workoutDerivedCache.combinedLibrary;
  }
  const customList = getCustomExercises();
  const map = new Map();

  // Add built-ins
  WORKOUT_EXERCISES_DATABASE.forEach((ex) => {
    map.set(ex.name.toLowerCase(), { ...ex, isCustom: false });
  });

  // Add custom
  customList.forEach((c) => {
    map.set(c.name.toLowerCase(), { ...c, isCustom: true });
  });

  const list = Array.from(map.values());
  const favSet = new Set(getWorkoutFavorites());

  list.sort((a, b) => {
    const aFav = favSet.has(a.name) ? 1 : 0;
    const bFav = favSet.has(b.name) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    const aCust = a.isCustom ? 1 : 0;
    const bCust = b.isCustom ? 1 : 0;
    if (aCust !== bCust) return bCust - aCust;
    return a.name.localeCompare(b.name);
  });

  workoutDerivedCache.libraryRev = workoutLibraryRevision;
  workoutDerivedCache.combinedLibrary = list;
  return list;
}

function getExerciseFromLibrary(name) {
  const lib = getCombinedExerciseLibrary();
  return lib.find((e) => e.name.toLowerCase() === (name || "").toLowerCase()) || null;
}

// Routine Migration and Store (workout_routines)
function getMigratedDefaultRoutines() {
  return [
    {
      id: "routine_push",
      name: "Push Day",
      muscleGroups: "Chest, Shoulders, Triceps",
      days: ["Mon", "Thu"],
      exercises: [
        { name: "Barbell Bench Press", muscle: "Chest", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Overhead Press (Barbell)", muscle: "Shoulders", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Incline Dumbbell Press", muscle: "Chest", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
        { name: "Dumbbell Lateral Raise", muscle: "Shoulders", equipment: "Dumbbell", targetSets: 3, targetReps: 10 },
        { name: "Triceps Rope Pushdown", muscle: "Triceps", equipment: "Cable", targetSets: 3, targetReps: 10 }
      ]
    },
    {
      id: "routine_pull",
      name: "Pull Day",
      muscleGroups: "Back, Biceps",
      days: ["Tue", "Fri"],
      exercises: [
        { name: "Deadlift", muscle: "Back", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Lat Pulldown", muscle: "Back", equipment: "Machine", targetSets: 3, targetReps: 10 },
        { name: "Barbell Bent-Over Row", muscle: "Back", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Face Pull", muscle: "Back", equipment: "Cable", targetSets: 3, targetReps: 10 },
        { name: "Barbell Bicep Curl", muscle: "Biceps", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Hammer Curl", muscle: "Biceps", equipment: "Dumbbell", targetSets: 3, targetReps: 10 }
      ]
    },
    {
      id: "routine_leg",
      name: "Leg Day",
      muscleGroups: "Legs",
      days: ["Wed", "Sat"],
      exercises: [
        { name: "Barbell Back Squat", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Romanian Deadlift (RDL)", muscle: "Legs", equipment: "Barbell", targetSets: 3, targetReps: 10 },
        { name: "Leg Press", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 10 },
        { name: "Leg Extension", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 10 },
        { name: "Standing Calf Raise", muscle: "Legs", equipment: "Machine", targetSets: 3, targetReps: 10 }
      ]
    }
  ];
}

let userRoutines = [];
try {
  const rawRoutines = localStorage.getItem("workout_routines");
  if (rawRoutines === null) {
    userRoutines = getMigratedDefaultRoutines();
    workoutSafeSetJSON("workout_routines", userRoutines);
  } else {
    const parsedRoutines = workoutSafeGetJSON("workout_routines", null);
    userRoutines = Array.isArray(parsedRoutines) ? parsedRoutines : getMigratedDefaultRoutines();
  }
} catch (e) {
  userRoutines = getMigratedDefaultRoutines();
}

function saveUserRoutines() {
  workoutSafeSetJSON("workout_routines", userRoutines);
}

/**
 * Single editable calorie calculation for all Workout Tracker screens.
 * Formula:
 *   calories = (MET * bodyWeightKg * durationHours) + (totalVolumeKg / 1000) * 2
 *   - Duration = (endTime - startTime) from timestamps (or stored duration seconds)
 *   - MET = 5.0 for weight training (6.0 if >60% of done sets have 10+ reps or drop/failure sets exist)
 *   - bodyWeightKg = saved Current Weight from Analytics (fallback 60 kg)
 */
function calculateWorkoutCalories(input) {
  let durationSec = 0;
  let exercises = [];
  let totalVolumeKg = 0;
  let bodyWeightKg =
    workoutBodyMetrics && parseFloat(workoutBodyMetrics.currentWeight) > 0
      ? parseFloat(workoutBodyMetrics.currentWeight)
      : 60;

  if (typeof input === "number") {
    durationSec = Math.max(0, input * 60);
  } else if (input && typeof input === "object") {
    const startMs = parseFloat(input.startTime);
    const endMs = parseFloat(input.endTime);
    if (!isNaN(startMs) && !isNaN(endMs) && endMs > startMs) {
      durationSec = (endMs - startMs) / 1000;
    } else if (typeof input.durationSeconds === "number" && !isNaN(input.durationSeconds)) {
      durationSec = Math.max(0, input.durationSeconds);
    } else if (typeof input.duration === "number" && !isNaN(input.duration)) {
      durationSec = Math.max(0, input.duration);
    }
    if (Array.isArray(input.exercises)) exercises = input.exercises;
    if (typeof input.totalVolumeKg === "number" && !isNaN(input.totalVolumeKg)) {
      totalVolumeKg = Math.max(0, input.totalVolumeKg);
    } else if (typeof input.totalVolume === "number" && !isNaN(input.totalVolume)) {
      totalVolumeKg = Math.max(0, input.totalVolume);
    } else if (exercises.length > 0) {
      totalVolumeKg = computeWorkoutVolumeKg(exercises);
    }
    if (typeof input.bodyWeightKg === "number" && input.bodyWeightKg > 0) {
      bodyWeightKg = input.bodyWeightKg;
    }
  }

  const durationHours = Math.max(0, durationSec) / 3600;

  let doneSetsTotal = 0;
  let highRepSets = 0;
  let hasDropOrFailure = false;

  exercises.forEach((ex) => {
    (ex && Array.isArray(ex.sets) ? ex.sets : []).forEach((s) => {
      if (s && s.done === true) {
        doneSetsTotal++;
        const reps = parseFloat(s.reps) || 0;
        if (reps >= 10) highRepSets++;
        const setType = String(s.type || "").toLowerCase();
        if (setType === "drop" || setType === "drop set" || setType === "failure") {
          hasDropOrFailure = true;
        }
      }
    });
  });

  const met =
    hasDropOrFailure || (doneSetsTotal > 0 && highRepSets / doneSetsTotal > 0.6)
      ? 6.0
      : 5.0;

  const baseCalories = met * bodyWeightKg * durationHours;
  const volumeBonus = (Math.max(0, totalVolumeKg) / 1000) * 2;
  return Math.max(0, Math.round(baseCalories + volumeBonus));
}

// Shared volume calculation: sum of (weight * reps) for DONE working sets only (excludes Warm-up)
function computeWorkoutVolumeKg(exercises) {
  if (!Array.isArray(exercises)) return 0;
  let vol = 0;
  exercises.forEach((ex) => {
    (ex && Array.isArray(ex.sets) ? ex.sets : []).forEach((s) => {
      if (!s || s.done !== true) return;
      const t = String(s.type || "Normal").toLowerCase();
      if (t === "warm-up" || t === "warmup" || t === "w") return;
      const wt = parseFloat(s.weight);
      const reps = parseFloat(s.reps);
      if (!isNaN(wt) && wt > 0 && !isNaN(reps) && reps > 0) {
        vol += wt * reps;
      }
    });
  });
  return Math.round(vol * 10) / 10;
}

// Safely migrate old-format or malformed workout entries without deleting any saved data
function migrateWorkoutDataSafely() {
  if (!Array.isArray(premiumWorkoutData)) {
    premiumWorkoutData = [];
    return false;
  }
  let changed = false;

  premiumWorkoutData = premiumWorkoutData
    .filter((w) => w && typeof w === "object")
    .map((w, idx) => {
      const copy = { ...w };
      if (copy.id === undefined || copy.id === null || copy.id === "") {
        copy.id = Date.now() + idx;
        changed = true;
      }
      const ts = getWorkoutTimestampSafe(copy) || Date.now();
      if (!copy.date) {
        copy.date = getWorkoutISTYMD(ts);
        changed = true;
      }
      if (!copy.isoDate) {
        copy.isoDate = new Date(ts).toISOString();
        changed = true;
      }

      // Migrate legacy single-exercise format (name / sets / reps / weight) into exercises[]
      if (!Array.isArray(copy.exercises)) {
        const exName =
          copy.name && String(copy.name).trim() && String(copy.name) !== "undefined"
            ? String(copy.name).trim()
            : (copy.splitName && String(copy.splitName).trim()) || "Workout Exercise";
        const setsCount = Math.max(0, parseInt(copy.sets, 10) || 0);
        const repsVal = Math.max(0, parseFloat(copy.reps) || 0);
        const weightVal = Math.max(0, parseFloat(copy.weight) || 0);
        const dbMatch = WORKOUT_DB_MAP.get(exName.toLowerCase());
        const migratedSets = [];
        const totalSetsToBuild = setsCount > 0 ? setsCount : (repsVal > 0 || weightVal > 0 ? 1 : 0);
        for (let s = 0; s < totalSetsToBuild; s++) {
          migratedSets.push({
            setNum: s + 1,
            weight: weightVal,
            reps: repsVal,
            type: "Normal",
            done: true
          });
        }
        copy.splitName = copy.splitName || exName || "Workout";
        copy.exercises = migratedSets.length > 0
          ? [{
              name: exName,
              muscle: (dbMatch && dbMatch.muscle) || copy.muscle || "Other",
              note: copy.note || "",
              sets: migratedSets
            }]
          : [];
        if (!copy.duration || isNaN(copy.duration) || copy.duration <= 0) {
          copy.duration = Math.max(60, Math.max(1, migratedSets.length) * 180);
        }
        changed = true;
      } else {
        if (!copy.splitName || String(copy.splitName) === "undefined") {
          copy.splitName = (copy.name && String(copy.name) !== "undefined") ? String(copy.name) : "Workout";
          changed = true;
        }
        copy.exercises = copy.exercises
          .filter((ex) => ex && typeof ex === "object")
          .map((ex) => {
            const safeName =
              ex.name && String(ex.name).trim() && String(ex.name) !== "undefined"
                ? String(ex.name).trim()
                : "Exercise";
            const dbMatch = WORKOUT_DB_MAP.get(safeName.toLowerCase());
            const safeSets = Array.isArray(ex.sets)
              ? ex.sets.filter((s) => s && typeof s === "object").map((s, sIdx) => ({
                  setNum: s.setNum || sIdx + 1,
                  weight: Math.max(0, parseFloat(s.weight) || 0),
                  reps: Math.max(0, parseFloat(s.reps) || 0),
                  type: s.type || "Normal",
                  done: s.done !== false
                }))
              : [];
            return {
              ...ex,
              name: safeName,
              muscle: ex.muscle || (dbMatch && dbMatch.muscle) || "Other",
              sets: safeSets
            };
          });
      }

      if (copy.startTime && copy.endTime && copy.endTime > copy.startTime) {
        copy.duration = Math.max(1, Math.floor((copy.endTime - copy.startTime) / 1000));
      } else {
        copy.duration = Math.max(0, parseInt(copy.duration, 10) || 0);
      }

      return copy;
    });

  return changed;
}

function parseWorkoutDateSafely(str) {
  if (!str) return null;
  if (str instanceof Date && !isNaN(str.getTime())) return str;
  if (typeof str === "number" && !isNaN(str)) return new Date(str);
  if (typeof str !== "string") return null;
  const trimmed = str.trim();
  if (!trimmed) return null;

  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (ymdMatch) {
    const y = parseInt(ymdMatch[1], 10);
    const m = parseInt(ymdMatch[2], 10);
    const d = parseInt(ymdMatch[3], 10);
    return new Date(Date.UTC(y, m - 1, d, 12, 0, 0) - WORKOUT_IST_OFFSET_MS);
  }

  if (trimmed.includes("/") && !trimmed.includes("T")) {
    const parts = trimmed.split("/");
    if (parts.length === 3) {
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      const p2 = parseInt(parts[2], 10);
      if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2) && p2 >= 1970) {
        if (p1 >= 1 && p1 <= 12 && p0 >= 1 && p0 <= 31) {
          return new Date(Date.UTC(p2, p1 - 1, p0, 12, 0, 0) - WORKOUT_IST_OFFSET_MS);
        }
        if (p0 >= 1 && p0 <= 12 && p1 >= 1 && p1 <= 31) {
          return new Date(Date.UTC(p2, p0 - 1, p1, 12, 0, 0) - WORKOUT_IST_OFFSET_MS);
        }
      }
    }
  }

  const d = new Date(trimmed);
  if (!isNaN(d.getTime())) return d;
  return null;
}

// Calculate consecutive days streak with at least one workout (Asia/Kolkata day keys)
function calculateWorkoutStreak(workouts) {
  if (!workouts || workouts.length === 0) return 0;

  const dateSet = new Set();
  workouts.forEach((w) => {
    const ts = getWorkoutTimestampSafe(w);
    if (ts > 0) {
      dateSet.add(getWorkoutISTYMD(ts));
    }
  });

  const nowMs = Date.now();
  const todayStr = getWorkoutISTYMD(nowMs);
  const yesterdayStr = getWorkoutISTYMD(nowMs - 86400000);

  let streak = 0;
  let cursorMs = nowMs;

  if (dateSet.has(todayStr)) {
    while (dateSet.has(getWorkoutISTYMD(cursorMs))) {
      streak++;
      cursorMs -= 86400000;
    }
  } else if (dateSet.has(yesterdayStr)) {
    cursorMs = nowMs - 86400000;
    while (dateSet.has(getWorkoutISTYMD(cursorMs))) {
      streak++;
      cursorMs -= 86400000;
    }
  }

  return streak;
}

// Active workout state
let activeWorkout = null;
let activeWorkoutTimerInterval = null;
let restTimerInterval = null;
let restTimerHideTimeout = null;
let restTimeRemaining = 0;
let exercisePickerMode = "add"; // "add" or "replace"
let exercisePickerTargetIndex = null;
let activeOpenDropdownIndex = null;
let workoutAudioContext = null;

// Bridge top-level let bindings to window for workoutSmart.js interoperability
Object.defineProperty(window, "premiumWorkoutData", {
  get: () => premiumWorkoutData,
  set: (v) => { premiumWorkoutData = Array.isArray(v) ? v : []; },
  configurable: true
});
Object.defineProperty(window, "userRoutines", {
  get: () => userRoutines,
  set: (v) => { userRoutines = Array.isArray(v) ? v : []; },
  configurable: true
});
Object.defineProperty(window, "activeWorkout", {
  get: () => activeWorkout,
  set: (v) => { activeWorkout = v; },
  configurable: true
});
Object.defineProperty(window, "workoutBodyMetrics", {
  get: () => workoutBodyMetrics,
  set: (v) => { workoutBodyMetrics = v && typeof v === "object" ? v : { currentWeight: 59, goalWeight: 75 }; },
  configurable: true
});

window.syncWorkoutMemoryFromStorage = function () {
  const loadedWorkouts = workoutSafeGetJSON("lifeflow_premium_workouts", []);
  premiumWorkoutData = Array.isArray(loadedWorkouts) ? loadedWorkouts : [];
  const loadedRoutines = workoutSafeGetJSON("workout_routines", null);
  userRoutines = Array.isArray(loadedRoutines) ? loadedRoutines : getMigratedDefaultRoutines();
  const loadedMetrics = workoutSafeGetJSON("lifeflow_workout_metrics", null);
  if (loadedMetrics && typeof loadedMetrics === "object") {
    workoutBodyMetrics = {
      currentWeight: loadedMetrics.currentWeight > 0 ? loadedMetrics.currentWeight : 59,
      goalWeight: loadedMetrics.goalWeight > 0 ? loadedMetrics.goalWeight : 75
    };
  }
  workoutLibraryRevision++;
  bumpWorkoutRevision();
};

// Format duration mm:ss or hh:mm:ss
function formatWorkoutDuration(totalSeconds) {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs.toString().padStart(2, "0")}:${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

// Lookup last logged weight & reps for an exercise (O(1) cached, respects current unit)
function getPreviousExerciseStats(exerciseName, setIndex) {
  const unit = getWorkoutWeightUnit();
  const key = (exerciseName || "").toLowerCase();
  const lastMap = getCachedLastExerciseSetsMap();
  const completed = lastMap.get(key);
  if (completed && completed.length > 0) {
    const s = completed[setIndex] || completed[completed.length - 1];
    if (s && (s.weight > 0 || s.reps > 0)) {
      return `${formatWorkoutWeightVal(s.weight)}${unit} × ${s.reps}`;
    }
  }

  const prs = getCachedWorkoutPRs();
  if (prs && prs[exerciseName] && prs[exerciseName].bestWeight > 0) {
    return `${formatWorkoutWeightVal(prs[exerciseName].bestWeight)}${unit} (PR)`;
  }

  return "—";
}

// Calculate active workout total volume (DONE working sets only, excludes warm-ups)
function getActiveWorkoutVolume() {
  if (!activeWorkout || !activeWorkout.exercises) return 0;
  return computeWorkoutVolumeKg(activeWorkout.exercises);
}

// Sync any live DOM weight/reps inputs into activeWorkout before toggling set or finishing
function syncActiveWorkoutInputsFromDOM() {
  if (!activeWorkout || !Array.isArray(activeWorkout.exercises)) return;
  const container = document.getElementById("workoutExerciseCardsList");
  if (!container) return;

  const isLb = getWorkoutWeightUnit() === "lb";
  const maxWt = isLb ? 11000 : 5000;

  container.querySelectorAll(".workout-exercise-card[data-exercise-index]").forEach((card) => {
    const exIdx = parseInt(card.getAttribute("data-exercise-index"), 10);
    const ex = activeWorkout.exercises[exIdx];
    if (!ex || !Array.isArray(ex.sets)) return;

    card.querySelectorAll(".workout-set-row[data-set-index]").forEach((row) => {
      const sIdx = parseInt(row.getAttribute("data-set-index"), 10);
      const set = ex.sets[sIdx];
      if (!set) return;

      const wtInput = row.querySelector(".workout-input-weight");
      const repsInput = row.querySelector(".workout-input-reps");

      if (wtInput && !wtInput.disabled) {
        const rawW = wtInput.value;
        if (rawW !== "" && !isNaN(parseFloat(rawW))) {
          const parsed = Math.max(0, Math.min(maxWt, parseFloat(rawW)));
          set.weight = isLb
            ? Math.round((parsed / 2.20462) * 100) / 100
            : Math.round(parsed * 100) / 100;
        } else {
          set.weight = "";
        }
      }

      if (repsInput && !repsInput.disabled) {
        const rawR = repsInput.value;
        if (rawR !== "" && !isNaN(parseFloat(rawR))) {
          set.reps = Math.max(0, Math.min(1000, Math.round(parseFloat(rawR))));
        } else {
          set.reps = "";
        }
      }
    });
  });
}

// Auto-save active workout state
function autoSaveActiveWorkout() {
  if (!activeWorkout) {
    workoutSafeRemove("workout_active");
    return;
  }
  workoutSafeSetJSON("workout_active", activeWorkout);
}

let pendingStartWorkoutSplitKey = null;

function getExistingInProgressWorkout() {
  if (activeWorkout && typeof activeWorkout === "object" && Array.isArray(activeWorkout.exercises)) {
    return activeWorkout;
  }
  const saved = workoutSafeGetJSON("workout_active", null);
  if (saved && typeof saved === "object" && Array.isArray(saved.exercises)) {
    activeWorkout = saved;
    return saved;
  }
  return null;
}

// Start active workout (with in-progress Resume vs Start New guard)
function startNewActiveWorkout(splitKey, options = {}) {
  const existing = getExistingInProgressWorkout();
  if (existing && !options.forceNew) {
    pendingStartWorkoutSplitKey = splitKey;
    const modal = document.getElementById("workoutInProgressChoiceModal");
    const msg = document.getElementById("workoutInProgressMsg");
    if (msg) {
      msg.textContent = `"${existing.splitName || "Active Workout"}" is already in progress. Resume current workout or start new?`;
    }
    if (modal) {
      modal.hidden = false;
      return;
    }
  }

  let splitName = "Empty Workout";
  const exercises = [];

  if (splitKey && splitKey !== "empty") {
    const keyLower = String(splitKey).toLowerCase();
    // Check userRoutines by id or name first, then templates, then legacy splits
    const routine =
      userRoutines.find(
        (r) => r && (String(r.id) === String(splitKey) || (r.name || "").toLowerCase() === keyLower)
      ) ||
      WORKOUT_TEMPLATES.find(
        (t) => t && (String(t.id) === String(splitKey) || (t.name || "").toLowerCase() === keyLower)
      );

    if (routine) {
      splitName = routine.name || "Workout";
      (routine.exercises || []).forEach((item, idx) => {
        const exName = typeof item === "string" ? item : (item && item.name ? item.name : "");
        if (!exName) return;
        const parsedTargetSets = typeof item === "object" && item && item.targetSets ? parseInt(item.targetSets, 10) : 3;
        const targetSets = !isNaN(parsedTargetSets) && parsedTargetSets > 0 ? Math.min(20, parsedTargetSets) : 3;
        const parsedTargetReps = typeof item === "object" && item && item.targetReps ? parseInt(item.targetReps, 10) : 10;
        const targetReps = !isNaN(parsedTargetReps) && parsedTargetReps > 0 ? Math.min(100, parsedTargetReps) : 10;
        const dbEntry = getExerciseFromLibrary(exName);
        const sets = [];
        for (let s = 1; s <= targetSets; s++) {
          sets.push({
            setNum: s,
            type: "Normal",
            weight: "",
            reps: "",
            targetReps: targetReps,
            done: false
          });
        }
        exercises.push({
          id: "ex_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 6),
          name: exName,
          muscle: (dbEntry && dbEntry.muscle) || (typeof item === "object" && item && item.muscle) || "Other",
          note: "",
          showNote: false,
          targetSets: targetSets,
          targetReps: targetReps,
          sets: sets
        });
      });
    } else if (WORKOUT_SPLITS[splitKey]) {
      const split = WORKOUT_SPLITS[splitKey];
      splitName = split.name;
      split.exercises.forEach((exName, idx) => {
        const dbEntry = getExerciseFromLibrary(exName);
        exercises.push({
          id: "ex_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 6),
          name: exName,
          muscle: dbEntry ? dbEntry.muscle : "Other",
          note: "",
          showNote: false,
          targetSets: 3,
          targetReps: 10,
          sets: [
            { setNum: 1, type: "Normal", weight: "", reps: "", targetReps: 10, done: false },
            { setNum: 2, type: "Normal", weight: "", reps: "", targetReps: 10, done: false },
            { setNum: 3, type: "Normal", weight: "", reps: "", targetReps: 10, done: false }
          ]
        });
      });
    }
  }

  activeWorkout = {
    id: Date.now(),
    startTime: Date.now(),
    splitName: splitName,
    exercises: exercises
  };

  autoSaveActiveWorkout();
  openActiveWorkoutScreen();
}

function handleActiveOutsideClick() {
  document.querySelectorAll(".workout-exercise-dropdown").forEach((el) => {
    el.style.display = "none";
  });
  activeOpenDropdownIndex = null;
}

// Open active workout full-screen UI
function openActiveWorkoutScreen() {
  const screen = document.getElementById("workoutActiveScreen");
  const mobileNav = document.getElementById("mobileNav");
  if (!screen) return;

  // Hide bottom bar while active workout is open
  if (mobileNav) mobileNav.style.display = "none";
  screen.style.display = "flex";

  const splitTitle = document.getElementById("workoutActiveSplitTitle");
  if (splitTitle && activeWorkout) {
    splitTitle.textContent = activeWorkout.splitName || "Active Workout";
  }

  // Start live elapsed timer (timestamp-based)
  clearInterval(activeWorkoutTimerInterval);
  updateActiveTimerDisplay();
  activeWorkoutTimerInterval = setInterval(updateActiveTimerDisplay, 1000);

  // Restore active rest timer if one was running across refresh (exact timestamp)
  if (activeWorkout && activeWorkout.restTimerEndTime) {
    if (activeWorkout.restTimerEndTime > Date.now()) {
      startRestTimerFromEndTime(activeWorkout.restTimerEndTime);
    } else {
      delete activeWorkout.restTimerEndTime;
      autoSaveActiveWorkout();
    }
  }

  document.removeEventListener("click", handleActiveOutsideClick);
  document.addEventListener("click", handleActiveOutsideClick);

  renderActiveExerciseCards();
  updateActiveVolumeDisplay();

  // Screen Wake Lock API (Preferences)
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.requestScreenWakeLock === "function") {
    WorkoutSmart.requestScreenWakeLock();
  }
}

// Close active workout screen
function closeActiveWorkoutScreen() {
  const screen = document.getElementById("workoutActiveScreen");
  const mobileNav = document.getElementById("mobileNav");
  if (screen) screen.style.display = "none";
  if (mobileNav) mobileNav.style.display = "";

  clearInterval(activeWorkoutTimerInterval);
  activeWorkoutTimerInterval = null;
  clearInterval(restTimerInterval);
  restTimerInterval = null;
  clearTimeout(restTimerHideTimeout);
  restTimerHideTimeout = null;
  restTimerEndTime = 0;
  restTimeRemaining = 0;
  document.removeEventListener("click", handleActiveOutsideClick);

  const restBar = document.getElementById("workoutRestTimerBar");
  if (restBar) restBar.style.display = "none";

  if (workoutAudioContext && workoutAudioContext.state === "running" && typeof workoutAudioContext.suspend === "function") {
    workoutAudioContext.suspend().catch(() => {});
  }

  // Release Screen Wake Lock & smart timers
  if (typeof WorkoutSmart !== "undefined") {
    if (typeof WorkoutSmart.releaseScreenWakeLock === "function") {
      WorkoutSmart.releaseScreenWakeLock();
    }
    if (typeof WorkoutSmart.cleanupActiveTimers === "function") {
      WorkoutSmart.cleanupActiveTimers();
    }
  }
}

// Update elapsed timer display (also detects IST midnight rollover)
function updateActiveTimerDisplay() {
  const timerEl = document.getElementById("workoutActiveTimer");
  if (!timerEl || !activeWorkout) return;
  const elapsed = Math.floor((Date.now() - activeWorkout.startTime) / 1000);
  timerEl.textContent = formatWorkoutDuration(Math.max(0, elapsed));
  const nowDayKey = getWorkoutISTYMD(Date.now());
  if (nowDayKey !== lastWorkoutRenderedDayKey) {
    lastWorkoutRenderedDayKey = nowDayKey;
    bumpWorkoutRevision();
  }
}

// Update live total volume in topbar
function updateActiveVolumeDisplay() {
  const volEl = document.getElementById("workoutActiveVolume");
  if (!volEl) return;
  const vol = getActiveWorkoutVolume();
  const unit = typeof WorkoutSmart !== "undefined" ? WorkoutSmart.getWeightUnit() : "kg";
  const displayVol = unit === "lb" ? Math.round(vol * 2.20462) : vol;
  volEl.textContent = `${displayVol.toLocaleString()} ${unit}`;
}

// Render exercise cards inside active workout
function renderActiveExerciseCards() {
  const container = document.getElementById("workoutExerciseCardsList");
  if (!container || !activeWorkout) return;
  container.innerHTML = "";

  if (activeWorkout.exercises.length === 0) {
    container.innerHTML = `
      <div style="text-align:center; padding: 2.5rem 1rem; color: var(--text-secondary); background: var(--bg-card); border: 1px dashed var(--border); border-radius: var(--radius);">
        <p style="font-weight: 600; margin-bottom: 0.5rem; color: var(--text);">No exercises yet</p>
        <p style="font-size: 0.8125rem;">Tap <strong>+ Add Exercise</strong> below to build your workout.</p>
      </div>
    `;
    return;
  }

  const cardsFrag = document.createDocumentFragment();
  activeWorkout.exercises.forEach((ex, exIndex) => {
    const card = document.createElement("div");
    card.className = "card workout-exercise-card";
    card.setAttribute("data-exercise-index", exIndex);

    let setsRowsHtml = "";
    (ex.sets || []).forEach((set, sIndex) => {
      const prevStats = getPreviousExerciseStats(ex.name, sIndex);

      // Determine tag label
      let tagLabel = set.setNum || sIndex + 1;
      if (set.type === "Warm-up") tagLabel = "W";
      else if (set.type === "Drop") tagLabel = "D";
      else if (set.type === "Failure") tagLabel = "F";

      setsRowsHtml += `
        <div class="workout-set-row ${set.done ? "workout-set-row--done" : ""}" data-set-index="${sIndex}">
          <button
            type="button"
            class="workout-set-tag-btn tag--${(set.type || "normal").toLowerCase()}"
            title="Set type: ${set.type || "Normal"} (tap to cycle)"
            onclick="cycleSetType(${exIndex}, ${sIndex})"
          >${tagLabel}</button>

          <span class="workout-set-previous" title="Previous: ${prevStats}">${prevStats}</span>

          <div style="display:flex; align-items:center; gap:2px; min-width:0;">
            <input
              type="number"
              step="any"
              min="0"
              max="5000"
              inputmode="decimal"
              class="workout-input workout-input-weight"
              aria-label="Weight for set ${sIndex + 1}"
              placeholder="0"
              value="${(set.weight !== undefined && set.weight !== "" && !isNaN(set.weight)) ? (typeof WorkoutSmart !== 'undefined' && WorkoutSmart.getWeightUnit() === 'lb' ? WorkoutSmart.kgToLb(set.weight) : set.weight) : ""}"
              ${set.done ? "disabled" : ""}
              oninput="updateSetValueLive(${exIndex}, ${sIndex}, 'weight', this.value)"
              onchange="updateSetValue(${exIndex}, ${sIndex}, 'weight', this.value, this)"
            />
            <button
              type="button"
              class="workout-plate-calc-btn-row"
              title="Calculate plates"
              aria-label="Open plate calculator for set ${sIndex + 1}"
              onclick="if (typeof WorkoutSmart !== 'undefined') WorkoutSmart.openPlateCalculator(activeWorkout?.exercises?.[${exIndex}]?.sets?.[${sIndex}]?.weight || 0);"
            >🧮</button>
          </div>

          <input
            type="number"
            step="1"
            min="0"
            max="1000"
            inputmode="numeric"
            class="workout-input workout-input-reps"
            aria-label="Reps for set ${sIndex + 1}"
            placeholder="${set.targetReps || ex.targetReps || 10}"
            value="${set.reps !== undefined && set.reps !== "" ? set.reps : ""}"
            ${set.done ? "disabled" : ""}
            oninput="updateSetValueLive(${exIndex}, ${sIndex}, 'reps', this.value)"
            onchange="updateSetValue(${exIndex}, ${sIndex}, 'reps', this.value, this)"
          />

          <button
            type="button"
            class="workout-set-check-btn ${set.done ? "checked" : ""}"
            onclick="toggleSetDone(${exIndex}, ${sIndex})"
            aria-label="${set.done ? "Unlock set" : "Check set complete"}"
          >${set.done ? "✓" : ""}</button>
        </div>
      `;
    });

    const overloadSugg = typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.computeProgressiveOverload === "function"
      ? WorkoutSmart.computeProgressiveOverload(ex.name, ex.targetReps)
      : null;
    const overloadChipHtml = overloadSugg
      ? `<div><button type="button" class="workout-overload-chip" onclick="WorkoutSmart.applyOverloadSuggestion(${exIndex})" title="Tap to fill empty sets">💡 ${escapeHtml(overloadSugg.chipText)}</button></div>`
      : "";

    card.innerHTML = `
      <div class="workout-exercise-card__header">
        <div>
          <h4 class="workout-exercise-card__title">${escapeHtml(ex.name)}</h4>
          <span style="font-size:0.6875rem; color:var(--text-secondary); text-transform:uppercase; font-weight:600;">${escapeHtml(ex.muscle || "Exercise")}</span>
          ${overloadChipHtml}
        </div>
        <div class="workout-exercise-menu-wrap">
          <button type="button" class="btn-icon btn-icon--sm" onclick="toggleExerciseMenu(${exIndex}, event)" aria-label="Exercise options for ${escapeHtml(ex.name)}">⋮</button>
          <div class="workout-exercise-dropdown" id="exMenu_${exIndex}" style="display:none;">
            <button type="button" onclick="if (typeof WorkoutSmart !== 'undefined') WorkoutSmart.openPlateCalculator();">🏋️ Plate Calculator</button>
            <button type="button" onclick="if (typeof WorkoutSmart !== 'undefined') WorkoutSmart.promptExerciseRestTime(activeWorkout?.exercises?.[${exIndex}]?.name);">⏱️ Set rest time for this exercise</button>
            <button type="button" onclick="openExercisePickerForReplace(${exIndex})">🔄 Replace</button>
            <button type="button" onclick="toggleExerciseNoteField(${exIndex})">📝 ${ex.note || ex.showNote ? "Edit Note" : "Add Note"}</button>
            <button type="button" onclick="deleteExerciseFromActive(${exIndex})" style="color:var(--danger);">🗑️ Delete</button>
          </div>
        </div>
      </div>

      <div class="workout-exercise-note-wrap" id="exNoteWrap_${exIndex}" style="${ex.note || ex.showNote ? "display:block;" : "display:none;"}">
        <input
          type="text"
          class="workout-exercise-note-field"
          aria-label="Note for ${escapeHtml(ex.name)}"
          placeholder="Add note (grip, seat height, form cues)..."
          value="${escapeHtml(ex.note || "")}"
          oninput="updateExerciseNote(${exIndex}, this.value)"
          onchange="updateExerciseNote(${exIndex}, this.value)"
        />
      </div>

      <div class="workout-set-table">
        <div class="workout-set-header-row">
          <span>Set</span>
          <span>Previous</span>
          <span>${getWorkoutWeightUnit()}</span>
          <span>Reps</span>
          <span>✓</span>
        </div>
        <div class="workout-set-rows">
          ${setsRowsHtml}
        </div>
      </div>

      <button type="button" class="btn btn--ghost btn--sm" style="color:var(--text-secondary); width:100%; min-height:44px; margin-top:2px;" onclick="addSetToExercise(${exIndex})">
        + Add Set
      </button>
    `;

    cardsFrag.appendChild(card);
  });
  container.appendChild(cardsFrag);
}

// Toggle three-dot menu on exercise card
function toggleExerciseMenu(exIndex, event) {
  if (event) event.stopPropagation();
  const dropdown = document.getElementById(`exMenu_${exIndex}`);
  if (!dropdown) return;

  const isVisible = dropdown.style.display === "flex";
  // Close any open menus
  document.querySelectorAll(".workout-exercise-dropdown").forEach((el) => {
    el.style.display = "none";
  });

  if (!isVisible) {
    dropdown.style.display = "flex";
    activeOpenDropdownIndex = exIndex;
  } else {
    activeOpenDropdownIndex = null;
  }
}

// Active workout outside-click handler is attached on openActiveWorkoutScreen and removed on closeActiveWorkoutScreen

// Toggle note field for exercise
function toggleExerciseNoteField(exIndex) {
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  activeWorkout.exercises[exIndex].showNote = !activeWorkout.exercises[exIndex].showNote;
  const wrap = document.getElementById(`exNoteWrap_${exIndex}`);
  if (wrap) {
    wrap.style.display = activeWorkout.exercises[exIndex].showNote ? "block" : "none";
    if (activeWorkout.exercises[exIndex].showNote) {
      wrap.querySelector("input")?.focus();
    }
  }
  autoSaveActiveWorkout();
}

// Update exercise note
function updateExerciseNote(exIndex, val) {
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  activeWorkout.exercises[exIndex].note = val.trim();
  autoSaveActiveWorkout();
}

// Delete exercise from active workout
function deleteExerciseFromActive(exIndex) {
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  const ex = activeWorkout.exercises[exIndex];
  if (confirm(`Remove "${ex.name}" from current workout?`)) {
    activeWorkout.exercises.splice(exIndex, 1);
    autoSaveActiveWorkout();
    renderActiveExerciseCards();
    updateActiveVolumeDisplay();
  }
}

// Cycle Set Type: Normal -> Warm-up -> Drop -> Failure -> Normal
function cycleSetType(exIndex, sIndex) {
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  const set = activeWorkout.exercises[exIndex].sets[sIndex];
  if (!set) return;

  const sequence = ["Normal", "Warm-up", "Drop", "Failure"];
  const currentIdx = sequence.indexOf(set.type || "Normal");
  set.type = sequence[(currentIdx + 1) % sequence.length];

  autoSaveActiveWorkout();
  renderActiveExerciseCards();
  updateActiveVolumeDisplay();
}

// Update weight / reps value in set (clamping negative/invalid inputs)
function applySetFieldUpdate(exIndex, sIndex, field, value, inputEl = null) {
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  const set = activeWorkout.exercises[exIndex].sets[sIndex];
  if (!set) return;

  if (field === "weight") {
    if (value !== "" && !isNaN(parseFloat(value))) {
      const isLb = getWorkoutWeightUnit() === "lb";
      const maxVal = isLb ? 11000 : 5000;
      const parsed = Math.max(0, Math.min(maxVal, parseFloat(value)));
      set.weight = isLb ? Math.round((parsed / 2.20462) * 100) / 100 : Math.round(parsed * 100) / 100;
      if (inputEl) {
        inputEl.value = isLb ? Math.round(parsed * 10) / 10 : Math.round(parsed * 100) / 100;
      }
    } else {
      set.weight = "";
      if (inputEl) inputEl.value = "";
    }
  } else if (field === "reps") {
    if (value !== "" && !isNaN(parseInt(value, 10))) {
      const clampedReps = Math.max(0, Math.min(1000, parseInt(value, 10)));
      set.reps = clampedReps;
      if (inputEl) inputEl.value = clampedReps;
    } else {
      set.reps = "";
      if (inputEl) inputEl.value = "";
    }
  }

  autoSaveActiveWorkout();
  updateActiveVolumeDisplay();
}

function updateSetValueLive(exIndex, sIndex, field, value) {
  applySetFieldUpdate(exIndex, sIndex, field, value, null);
}

function updateSetValue(exIndex, sIndex, field, value, inputEl = null) {
  applySetFieldUpdate(exIndex, sIndex, field, value, inputEl);
}

// Add new set to exercise card
function addSetToExercise(exIndex) {
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  const sets = activeWorkout.exercises[exIndex].sets;
  const lastSet = sets[sets.length - 1];

  sets.push({
    setNum: sets.length + 1,
    type: "Normal",
    weight: lastSet ? lastSet.weight : "",
    reps: lastSet ? lastSet.reps : "",
    done: false
  });

  autoSaveActiveWorkout();
  renderActiveExerciseCards();
}

// Toggle set done checkmark
function toggleSetDone(exIndex, sIndex) {
  syncActiveWorkoutInputsFromDOM();
  if (!activeWorkout || !activeWorkout.exercises[exIndex]) return;
  const set = activeWorkout.exercises[exIndex].sets[sIndex];
  if (!set) return;

  set.done = !set.done;

  // Auto-fill from previous set if empty on checking
  if (set.done) {
    if ((set.weight === "" || set.weight === undefined) && sIndex > 0) {
      set.weight = activeWorkout.exercises[exIndex].sets[sIndex - 1].weight;
    }
    if ((set.reps === "" || set.reps === undefined) && sIndex > 0) {
      set.reps = activeWorkout.exercises[exIndex].sets[sIndex - 1].reps;
    }

    // Auto-start rest timer if enabled in preferences
    const prefs = typeof WorkoutSmart !== "undefined" ? WorkoutSmart.getPreferences() : { autoStartRestTimer: true };
    if (prefs.autoStartRestTimer) {
      const restSecs = typeof WorkoutSmart !== "undefined" ? WorkoutSmart.getExerciseRestTime(activeWorkout.exercises[exIndex].name) : 90;
      startRestTimer(restSecs);
    }

    // Check & celebrate PR (Feature C)
    if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.checkAndCelebratePR === "function") {
      WorkoutSmart.checkAndCelebratePR(exIndex, sIndex);
    }
  }

  autoSaveActiveWorkout();
  renderActiveExerciseCards();
  updateActiveVolumeDisplay();
}

// Rest timer logic (timestamp-based, accurate after backgrounding)
let restTimerEndTime = 0;

function syncRestTimerFromTimestamp() {
  if (!restTimerEndTime || restTimerEndTime <= 0) return;
  const remaining = Math.max(0, Math.ceil((restTimerEndTime - Date.now()) / 1000));
  restTimeRemaining = remaining;
  updateRestCountdownDisplay();
  if (restTimeRemaining <= 0) {
    clearInterval(restTimerInterval);
    restTimerInterval = null;
    restTimerEndTime = 0;
    if (activeWorkout && activeWorkout.restTimerEndTime) {
      delete activeWorkout.restTimerEndTime;
      autoSaveActiveWorkout();
    }
    onRestTimerComplete();
  }
}

function startRestTimerFromEndTime(endTimeMs) {
  const remaining = Math.max(0, Math.ceil((endTimeMs - Date.now()) / 1000));
  if (remaining <= 0) return;
  clearTimeout(restTimerHideTimeout);
  restTimerHideTimeout = null;
  restTimerEndTime = endTimeMs;
  restTimeRemaining = remaining;
  const restBar = document.getElementById("workoutRestTimerBar");
  if (!restBar) return;

  restBar.style.display = "flex";
  updateRestCountdownDisplay();

  clearInterval(restTimerInterval);
  restTimerInterval = setInterval(syncRestTimerFromTimestamp, 500);
}

function startRestTimer(seconds) {
  const duration = Math.max(1, parseInt(seconds, 10) || (typeof WorkoutSmart !== "undefined" ? WorkoutSmart.getPreferences().defaultRestSeconds : 90));
  const endTimeMs = Date.now() + duration * 1000;
  if (activeWorkout) {
    activeWorkout.restTimerEndTime = endTimeMs;
    autoSaveActiveWorkout();
  }
  startRestTimerFromEndTime(endTimeMs);
}

function updateRestCountdownDisplay() {
  const cd = document.getElementById("workoutRestCountdown");
  if (!cd) return;
  const mins = Math.floor(restTimeRemaining / 60);
  const secs = restTimeRemaining % 60;
  cd.textContent = `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
}

function onRestTimerComplete() {
  const cd = document.getElementById("workoutRestCountdown");
  if (cd) cd.textContent = "Time's up!";

  const prefs = typeof WorkoutSmart !== "undefined" ? WorkoutSmart.getPreferences() : { soundEnabled: true, vibrationEnabled: true };

  // Device vibration (preferences)
  if (prefs.vibrationEnabled && typeof navigator !== "undefined" && navigator.vibrate) {
    try {
      navigator.vibrate([200, 100, 200]);
    } catch (e) {}
  }

  // Audio chime (preferences) - reuse single AudioContext to prevent hardware leaks
  if (prefs.soundEnabled) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        if (!workoutAudioContext || workoutAudioContext.state === "closed") {
          workoutAudioContext = new AudioCtx();
        }
        if (workoutAudioContext.state === "suspended" && typeof workoutAudioContext.resume === "function") {
          workoutAudioContext.resume().catch(() => {});
        }
        const ctx = workoutAudioContext;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(659.25, ctx.currentTime);
        osc.frequency.setValueAtTime(880, ctx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.2, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.5);
      }
    } catch (e) {}
  }

  clearTimeout(restTimerHideTimeout);
  restTimerHideTimeout = setTimeout(() => {
    const restBar = document.getElementById("workoutRestTimerBar");
    if (restBar && restTimeRemaining <= 0) restBar.style.display = "none";
  }, 3000);
}

// Exercise Picker UI
function openExercisePicker(mode = "add", targetIndex = null) {
  exercisePickerMode = mode;
  exercisePickerTargetIndex = targetIndex;

  const modal = document.getElementById("workoutExercisePickerModal");
  const title = document.getElementById("workoutPickerTitle");
  const searchInput = document.getElementById("workoutExerciseSearch");
  if (!modal) return;

  if (title) {
    if (mode === "replace") title.textContent = "Replace Exercise";
    else if (mode === "routine") title.textContent = "Add to Routine";
    else title.textContent = "Add Exercise";
  }
  if (searchInput) {
    searchInput.value = "";
  }

  // Reset chips to "all"
  document.querySelectorAll("#workoutPickerChips .workout-chip").forEach((chip) => {
    if (chip.getAttribute("data-muscle") === "all") chip.classList.add("active");
    else chip.classList.remove("active");
  });

  renderExercisePickerList("", "all");
  modal.hidden = false;
  setTimeout(() => searchInput?.focus(), 100);
}

function openExercisePickerForReplace(exIndex) {
  openExercisePicker("replace", exIndex);
}

function renderExercisePickerList(searchTerm = "", muscleFilter = "all") {
  const listEl = document.getElementById("workoutExercisePickerList");
  const customWrap = document.getElementById("workoutPickerCustomWrap");
  const customTerm = document.getElementById("customExerciseSearchTerm");
  if (!listEl) return;

  const term = searchTerm.trim().toLowerCase();
  listEl.innerHTML = "";

  const allExercises = getCombinedExerciseLibrary();
  const favs = getWorkoutFavorites();

  const filtered = allExercises.filter((ex) => {
    const matchesMuscle = muscleFilter === "all" || ex.muscle.toLowerCase() === muscleFilter.toLowerCase();
    const matchesSearch = !term || ex.name.toLowerCase().includes(term) || ex.muscle.toLowerCase().includes(term);
    return matchesMuscle && matchesSearch;
  });

  // Sort: Favorites first, Custom next, then alphabetical
  filtered.sort((a, b) => {
    const aFav = favs.includes(a.name) ? 1 : 0;
    const bFav = favs.includes(b.name) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    const aCust = a.isCustom ? 1 : 0;
    const bCust = b.isCustom ? 1 : 0;
    if (aCust !== bCust) return bCust - aCust;
    return a.name.localeCompare(b.name);
  });

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <p style="text-align:center; padding:1.5rem; color:var(--text-secondary); font-size:0.875rem;">
        No exercise matched "${escapeHtml(searchTerm)}".
      </p>
    `;
  } else {
    const favSet = new Set(favs);
    const pickerFrag = document.createDocumentFragment();
    filtered.forEach((ex) => {
      const isFav = favSet.has(ex.name);
      const item = document.createElement("div");
      item.className = "workout-picker-item";
      item.setAttribute("role", "button");
      item.setAttribute("tabindex", "0");
      item.innerHTML = `
        <span class="workout-picker-item-name">${isFav ? '⭐ ' : ''}${escapeHtml(ex.name)}${ex.isCustom ? ' <span style="font-size:10px; color:var(--warning); font-weight:700;">[Custom]</span>' : ''}</span>
        <div style="display:flex; gap:4px; align-items:center;">
          <span class="workout-picker-item-muscle">${escapeHtml(ex.muscle)}</span>
          ${ex.equipment ? `<span class="workout-picker-item-muscle" style="color:var(--text-muted);">${escapeHtml(ex.equipment)}</span>` : ''}
        </div>
      `;
      item.onclick = () => selectExerciseFromPicker(ex.name, ex.muscle, ex.equipment);
      item.onkeydown = (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectExerciseFromPicker(ex.name, ex.muscle, ex.equipment);
        }
      };
      pickerFrag.appendChild(item);
    });
    listEl.appendChild(pickerFrag);
  }

  // Show custom option if search has text
  if (customWrap && customTerm) {
    if (term.length > 0) {
      customWrap.style.display = "block";
      customTerm.textContent = searchTerm.trim();
    } else {
      customWrap.style.display = "none";
    }
  }
}

function selectExerciseFromPicker(name, muscle, equipment) {
  const modal = document.getElementById("workoutExercisePickerModal");
  if (modal) modal.hidden = true;

  if (exercisePickerMode === "routine") {
    addExerciseToCurrentRoutine(name, muscle, equipment);
    return;
  }

  if (!activeWorkout) return;

  if (exercisePickerMode === "replace" && exercisePickerTargetIndex !== null) {
    const target = activeWorkout.exercises[exercisePickerTargetIndex];
    if (target) {
      target.name = name;
      target.muscle = muscle || target.muscle;
    }
  } else {
    activeWorkout.exercises.push({
      id: "ex_" + Date.now() + "_" + Math.random().toString(36).substr(2, 6),
      name: name,
      muscle: muscle || "Other",
      note: "",
      showNote: false,
      targetSets: 3,
      targetReps: 10,
      sets: [
        { setNum: 1, type: "Normal", weight: "", reps: "", targetReps: 10, done: false },
        { setNum: 2, type: "Normal", weight: "", reps: "", targetReps: 10, done: false },
        { setNum: 3, type: "Normal", weight: "", reps: "", targetReps: 10, done: false }
      ]
    });
  }

  autoSaveActiveWorkout();
  renderActiveExerciseCards();
  updateActiveVolumeDisplay();
}

// Finish workout flow
function handleFinishWorkoutClick() {
  if (!activeWorkout) return;
  syncActiveWorkoutInputsFromDOM();

  // Check for unchecked sets
  let totalSets = 0;
  let doneSets = 0;
  activeWorkout.exercises.forEach((ex) => {
    (ex.sets || []).forEach((s) => {
      totalSets++;
      if (s.done) doneSets++;
    });
  });

  const uncheckedCount = totalSets - doneSets;
  if (uncheckedCount > 0) {
    const confirmModal = document.getElementById("workoutFinishConfirmModal");
    const confirmMsg = document.getElementById("workoutFinishConfirmMsg");
    if (confirmMsg) {
      confirmMsg.textContent = `You have ${uncheckedCount} unfinished set(s). Unchecked sets will be excluded from volume and PRs. Finish workout now?`;
    }
    if (confirmModal) {
      confirmModal.hidden = false;
      return;
    }
  }

  proceedWithFinishWorkout();
}

function proceedWithFinishWorkout() {
  const finishConfirmModal = document.getElementById("workoutFinishConfirmModal");
  if (finishConfirmModal) finishConfirmModal.hidden = true;

  if (!activeWorkout) return;
  syncActiveWorkoutInputsFromDOM();

  const endMs = Date.now();
  const startMs =
    activeWorkout.startTime && !isNaN(activeWorkout.startTime) && activeWorkout.startTime <= endMs
      ? activeWorkout.startTime
      : endMs;
  const durationSeconds = Math.max(1, Math.floor((endMs - startMs) / 1000));

  // PR store snapshot (for identifying new PRs achieved in this session)
  const workoutPrs = workoutSafeGetJSON("workout_prs", {}) || {};

  const savedExercises = [];
  const prsAchieved = [];
  let totalDoneSets = 0;

  (activeWorkout.exercises || []).forEach((ex) => {
    const allSets = (ex.sets || []).map((s, idx) => ({
      setNum: s.setNum || idx + 1,
      weight: Math.max(0, parseFloat(s.weight) || 0),
      reps: Math.max(0, parseFloat(s.reps) || 0),
      type: s.type || "Normal",
      done: !!s.done
    }));

    const doneSets = allSets.filter((s) => s.done);
    totalDoneSets += doneSets.length;

    let topWeight = 0;
    let topReps = 0;
    let maxWeight = 0;
    let max1RM = 0;

    doneSets.forEach((s) => {
      const wt = s.weight;
      const reps = s.reps;
      const isWarmup = String(s.type || "").toLowerCase() === "warm-up";
      if (!isWarmup && (wt > topWeight || (wt === topWeight && reps > topReps))) {
        topWeight = wt;
        topReps = reps;
      }
      // Warm-up sets excluded from PRs
      if (!isWarmup && wt > 0) {
        if (wt > maxWeight) maxWeight = wt;
        const est1RM = reps > 0 ? wt * (1 + reps / 30) : wt;
        if (est1RM > max1RM) max1RM = est1RM;
      }
    });

    // Fallback topWeight/topReps if only warm-up sets were done
    if (topWeight === 0 && topReps === 0 && doneSets.length > 0) {
      doneSets.forEach((s) => {
        if (s.weight > topWeight || (s.weight === topWeight && s.reps > topReps)) {
          topWeight = s.weight;
          topReps = s.reps;
        }
      });
    }

    const prevPr = workoutPrs[ex.name] || {};
    const prevBestWeight = prevPr.bestWeight || 0;
    const prevBest1RM = prevPr.best1RM || 0;

    let isNewPR = false;
    let prReason = "";

    if (maxWeight > 0) {
      if (maxWeight > prevBestWeight && max1RM > prevBest1RM && prevBestWeight > 0) {
        isNewPR = true;
        prReason = `+${(maxWeight - prevBestWeight).toFixed(1)}kg & +${(max1RM - prevBest1RM).toFixed(1)}kg 1RM`;
      } else if (maxWeight > prevBestWeight) {
        isNewPR = prevBestWeight > 0;
        prReason = prevBestWeight > 0 ? `+${(maxWeight - prevBestWeight).toFixed(1)}kg` : "Baseline recorded";
      } else if (max1RM > prevBest1RM && max1RM > 0) {
        isNewPR = prevBest1RM > 0;
        prReason = prevBest1RM > 0 ? `1RM: ${Math.round(max1RM)}kg` : "Baseline recorded";
      }

      if (isNewPR) {
        prsAchieved.push({
          exercise: ex.name,
          bestWeight: maxWeight,
          best1RM: Math.round(max1RM * 10) / 10,
          reason: prReason
        });
      }
    }

    savedExercises.push({
      name: ex.name || "Exercise",
      muscle: ex.muscle || "Other",
      note: ex.note || "",
      setsCount: doneSets.length,
      topWeight: topWeight,
      topReps: topReps,
      isNewPR: isNewPR,
      prReason: prReason,
      sets: allSets
    });
  });

  const totalVolume = computeWorkoutVolumeKg(savedExercises);
  const estimatedCalories = calculateWorkoutCalories({
    startTime: startMs,
    endTime: endMs,
    durationSeconds: durationSeconds,
    exercises: savedExercises,
    totalVolumeKg: totalVolume
  });

  // Construct saved workout record with real start/end timestamps and every set
  const savedWorkout = {
    id: activeWorkout.id || endMs,
    date: getWorkoutISTYMD(endMs),
    isoDate: new Date(endMs).toISOString(),
    startTime: startMs,
    endTime: endMs,
    duration: durationSeconds,
    splitName: activeWorkout.splitName || "Workout",
    exercises: savedExercises,
    sets: totalDoneSets,
    totalVolume: totalVolume,
    calories: estimatedCalories,
    estimatedCalories: estimatedCalories,
    prsAchieved: prsAchieved
  };

  // Prepend to premiumWorkoutData
  premiumWorkoutData.unshift(savedWorkout);

  // Clear in-progress workout before recalculating so Dashboard Resume banner hides immediately
  workoutSafeRemove("workout_active");
  activeWorkout = null;

  // Recalculate PRs, volume, calories & immediately refresh every screen
  recalculateAll();

  // Show summary modal
  showWorkoutSummaryModal(savedWorkout, durationSeconds, totalVolume, totalDoneSets, estimatedCalories);
}

// Show Workout Complete Summary Modal
function showWorkoutSummaryModal(workout, durationSeconds, volume, setsDone, calories) {
  closeActiveWorkoutScreen();

  const modal = document.getElementById("workoutSummaryModal");
  if (!modal) {
    renderWorkouts();
    return;
  }

  const dateEl = document.getElementById("workoutSummaryDate");
  const durationEl = document.getElementById("workoutSummaryDuration");
  const volumeEl = document.getElementById("workoutSummaryVolume");
  const setsEl = document.getElementById("workoutSummarySets");
  const caloriesEl = document.getElementById("workoutSummaryCalories");
  const listEl = document.getElementById("workoutSummaryExercisesList");

  const summaryUnit = getWorkoutWeightUnit();
  if (dateEl) dateEl.textContent = `${workout.splitName || "Workout"} • ${workout.date || getWorkoutISTYMD(Date.now())}`;
  if (durationEl) durationEl.textContent = formatWorkoutDuration(durationSeconds);
  if (volumeEl) volumeEl.textContent = `${formatWorkoutVolumeVal(volume).toLocaleString()} ${summaryUnit}`;
  if (setsEl) setsEl.textContent = `${setsDone} sets`;
  if (caloriesEl) caloriesEl.textContent = `${calories} kcal`;

  const prsBox = document.getElementById("workoutSummaryPrsBox");
  const prsCountEl = document.getElementById("workoutSummaryPrsCount");
  const prCount = (workout.prsAchieved && Array.isArray(workout.prsAchieved))
    ? workout.prsAchieved.length
    : (workout.exercises || []).filter((e) => e.isNewPR).length;

  if (prsBox && prsCountEl) {
    if (prCount > 0) {
      prsCountEl.textContent = prCount.toString();
      prsBox.style.display = "flex";
    } else {
      prsBox.style.display = "none";
    }
  }

  if (listEl) {
    listEl.innerHTML = "";
    const completedExs = (workout.exercises || []).filter((ex) => (ex.setsCount || 0) > 0);
    if (completedExs.length === 0) {
      listEl.innerHTML = `<p style="color:var(--text-secondary); text-align:center; padding:0.5rem;">No completed sets recorded.</p>`;
    } else {
      completedExs.forEach((ex) => {
        const item = document.createElement("div");
        item.className = "workout-summary-item";

        const prBadgeHtml = ex.isNewPR
          ? `<span class="workout-pr-badge">🔥 New PR!</span>`
          : "";

        const topSetInfo = ex.topWeight > 0 ? ` • Top: ${formatWorkoutWeightVal(ex.topWeight)}${summaryUnit} × ${ex.topReps}` : "";

        item.innerHTML = `
          <div>
            <strong style="color:var(--text); font-size:0.875rem;">${escapeHtml(ex.name)}</strong>
            ${prBadgeHtml}
            <small style="display:block; color:var(--text-secondary); font-size:0.75rem;">${ex.setsCount} ${ex.setsCount === 1 ? "set" : "sets"}${topSetInfo}</small>
          </div>
        `;
        listEl.appendChild(item);
      });
    }
  }

  modal.hidden = false;
}

// Main Render Workouts function
function renderWorkouts() {
  const logList = document.getElementById("workoutLogList");
  const prsList = document.getElementById("workoutPRsList");
  const todayCalsEl = document.getElementById("workoutTodayCals");
  const streakEl = document.getElementById("workoutStreak");
  const totalVolumeEl = document.getElementById("workoutTotalVolume");
  const currentWeightInput = document.getElementById("workoutCurrentWeight");
  const goalWeightInput = document.getElementById("workoutGoalWeight");
  const resumeCard = document.getElementById("workoutResumeCard");
  const resumeSplitName = document.getElementById("workoutResumeSplitName");
  const resumeDetails = document.getElementById("workoutResumeDetails");

  const todayYmd = getWorkoutISTYMD(Date.now());
  lastWorkoutRenderedDayKey = todayYmd;

  // 1. Check & Render Resume Card if unfinished workout exists
  const rawSavedActive = workoutSafeGetJSON("workout_active", null);
  const savedActive = rawSavedActive && typeof rawSavedActive === "object" && Array.isArray(rawSavedActive.exercises)
    ? rawSavedActive
    : null;

  if (savedActive && resumeCard) {
    if (!savedActive.startTime || isNaN(savedActive.startTime)) savedActive.startTime = Date.now();
    activeWorkout = savedActive;
    resumeCard.style.display = "block";
    if (resumeSplitName) {
      resumeSplitName.textContent = savedActive.splitName || "Active Workout";
    }
    if (resumeDetails) {
      const exCount = savedActive.exercises.length;
      const elapsedMin = Math.max(0, Math.floor((Date.now() - savedActive.startTime) / 60000));
      resumeDetails.textContent = `In progress • ${exCount} ${exCount === 1 ? "exercise" : "exercises"} • ${elapsedMin < 1 ? "< 1 min" : elapsedMin + " min"} elapsed`;
    }
  } else if (resumeCard) {
    resumeCard.style.display = "none";
  }

  // 2-4. Cached dashboard metrics (Today's workouts/calories, Total Volume, Streak)
  ensureWorkoutCacheFresh(todayYmd);
  if (!workoutDerivedCache.dashboardMetrics) {
    const todayWorkoutsList = [];
    let todayCalsSum = 0;
    let totalVolSum = 0;
    premiumWorkoutData.forEach((w) => {
      const ts = getWorkoutTimestampSafe(w);
      if (ts > 0 && getWorkoutISTYMD(ts) === todayYmd) {
        todayWorkoutsList.push(w);
        todayCalsSum += parseFloat(w.calories || w.estimatedCalories) || 0;
      }
      if (typeof w.totalVolume === "number" && !isNaN(w.totalVolume)) {
        totalVolSum += w.totalVolume;
      } else if (w.exercises && Array.isArray(w.exercises)) {
        let vol = 0;
        w.exercises.forEach((ex) => {
          (ex.sets || []).forEach((s) => {
            if (s.done !== false && s.type !== "Warm-up") {
              vol += (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0);
            }
          });
        });
        totalVolSum += vol;
      } else {
        totalVolSum += (w.sets || 0) * (w.reps || 0) * (w.weight || 0);
      }
    });
    workoutDerivedCache.dashboardMetrics = {
      todayWorkouts: todayWorkoutsList,
      todayCals: todayCalsSum,
      totalVolume: totalVolSum,
      streak: calculateWorkoutStreak(premiumWorkoutData)
    };
  }
  const { todayWorkouts, todayCals, totalVolume, streak } = workoutDerivedCache.dashboardMetrics;

  if (todayCalsEl) todayCalsEl.textContent = Math.round(todayCals) + " kcal";
  const currentUnit = getWorkoutWeightUnit();
  const totalVolumeLabelEl = document.getElementById("workoutTotalVolumeLabel");
  if (totalVolumeLabelEl) totalVolumeLabelEl.textContent = `Total Volume (${currentUnit})`;
  const displayVol = formatWorkoutVolumeVal(totalVolume);
  if (totalVolumeEl) totalVolumeEl.textContent = displayVol.toLocaleString() + " " + currentUnit;
  if (streakEl) streakEl.textContent = `${streak} ${streak === 1 ? "Day" : "Days"}`;

  // 5. Render Today's Log (safe rendering with fallbacks — never shows undefined or NaN)
  if (logList) {
    logList.innerHTML = "";
    if (todayWorkouts.length === 0) {
      logList.innerHTML =
        '<p style="color:var(--text-secondary); text-align:center; padding:1rem;">No exercises logged today.</p>';
    } else {
      todayWorkouts.forEach((w) => {
        const cardDiv = document.createElement("div");
        cardDiv.className = "stat-card";
        cardDiv.style.cssText = "display:flex; flex-direction:column; gap:8px; padding: 12px;";

        const safeSplitName =
          (w.splitName && String(w.splitName) !== "undefined" ? String(w.splitName) : "") ||
          (w.name && String(w.name) !== "undefined" ? String(w.name) : "") ||
          "Workout";
        const workoutCals = Math.max(0, Math.round(parseFloat(w.calories || w.estimatedCalories) || 0));
        const durationMin = w.duration ? Math.max(1, Math.round((parseFloat(w.duration) || 0) / 60)) : 0;
        const durationText = durationMin > 0 ? `${durationMin} min • ` : "";
        const workoutVol = formatWorkoutVolumeVal(parseFloat(w.totalVolume) || 0);
        const safeIdAttr = escapeHtml(String(w.id));

        const exercisesList = Array.isArray(w.exercises) ? w.exercises : [];
        let exercisesHtml = "";

        if (exercisesList.length > 0) {
          exercisesList.forEach((ex) => {
            if (!ex || typeof ex !== "object") return;
            const exName =
              ex.name && String(ex.name).trim() && String(ex.name) !== "undefined"
                ? String(ex.name).trim()
                : "Exercise";
            const doneSets = Array.isArray(ex.sets)
              ? ex.sets.filter((s) => s && s.done === true)
              : [];
            const setCount = doneSets.length;

            let topWeight = 0;
            let topReps = 0;
            doneSets.forEach((s) => {
              const isWarmup = String(s.type || "").toLowerCase() === "warm-up";
              const wt = Math.max(0, parseFloat(s.weight) || 0);
              const r = Math.max(0, parseFloat(s.reps) || 0);
              if (!isWarmup && (wt > topWeight || (wt === topWeight && r > topReps))) {
                topWeight = wt;
                topReps = r;
              }
            });
            if (topWeight === 0 && topReps === 0 && doneSets.length > 0) {
              doneSets.forEach((s) => {
                const wt = Math.max(0, parseFloat(s.weight) || 0);
                const r = Math.max(0, parseFloat(s.reps) || 0);
                if (wt > topWeight || (wt === topWeight && r > topReps)) {
                  topWeight = wt;
                  topReps = r;
                }
              });
            }

            let detailText = `${setCount} ${setCount === 1 ? "set" : "sets"}`;
            if (topWeight > 0 && topReps > 0) {
              detailText += `, top set ${formatWorkoutWeightVal(topWeight)} ${currentUnit} × ${Math.round(topReps)}`;
            } else if (topWeight > 0) {
              detailText += `, top set ${formatWorkoutWeightVal(topWeight)} ${currentUnit}`;
            } else if (topReps > 0) {
              detailText += `, top set ${Math.round(topReps)} reps`;
            }

            exercisesHtml += `
              <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:0.875rem; flex-wrap:wrap;">
                <span style="color:var(--text); font-weight:600;">${escapeHtml(exName)}:</span>
                <span style="color:var(--text-secondary); font-size:0.8125rem;">${detailText}</span>
              </div>
            `;
          });
        } else {
          exercisesHtml = `<div style="font-size:0.8125rem; color:var(--text-secondary);">0 completed sets recorded</div>`;
        }

        cardDiv.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-light); padding-bottom:6px; gap:8px;">
            <div>
              <strong style="color:var(--text); font-size:0.9375rem;">${escapeHtml(safeSplitName)}</strong>
              <small style="display:block; color:var(--text-muted); font-size:0.75rem;">${durationText}${workoutCals} kcal • Vol: ${workoutVol.toLocaleString()} ${currentUnit}</small>
            </div>
            <button type="button" class="btn btn--ghost btn--sm" onclick="deletePremiumWorkout('${safeIdAttr}')" title="Delete workout" aria-label="Delete workout ${escapeHtml(safeSplitName)}" style="min-width:44px; min-height:44px; padding:4px 8px;">🗑️</button>
          </div>
          <div style="display:flex; flex-direction:column; gap:4px; padding-top:2px;">
            ${exercisesHtml}
          </div>
        `;
        logList.appendChild(cardDiv);
      });
    }
  }

  // 6. Integration: Today's Routine Banner & Start Bottom Sheet
  renderTodayRoutineChip();
  renderStartWorkoutBottomSheet();

  // 7. Render Routines, Library & PRs tabs
  renderRoutinesList();
  renderPRsList();
  renderExerciseLibraryList();

  // 7. Populate Body Metrics (respecting active unit)
  if (currentWeightInput && workoutBodyMetrics.currentWeight !== null)
    currentWeightInput.value = formatWorkoutWeightVal(workoutBodyMetrics.currentWeight);
  if (goalWeightInput && workoutBodyMetrics.goalWeight !== null)
    goalWeightInput.value = formatWorkoutWeightVal(workoutBodyMetrics.goalWeight);

  // Smart Features Integration: Plateau / Deload Alerts & Muscle Recovery Map
  if (typeof WorkoutSmart !== "undefined" && typeof WorkoutSmart.renderDashboardWidgets === "function") {
    WorkoutSmart.renderDashboardWidgets(premiumWorkoutData);
  }

  // Mark analytics tabs dirty and render only if analytics view is visible
  workoutAnalyticsDirty = { stats: true, history: true, body: true };
  const analyticsView = document.getElementById("view-workout-analytics");
  if (analyticsView && analyticsView.style.display !== "none" && analyticsView.classList.contains("active")) {
    renderWorkoutAnalytics();
  }
}

function deletePremiumWorkout(id) {
  const target = premiumWorkoutData.find((w) => String(w.id) === String(id));
  const label = target ? (target.splitName || target.name || "this workout") : "this workout";
  if (!confirm(`Delete "${label}"?`)) return;
  premiumWorkoutData = premiumWorkoutData.filter((w) => String(w.id) !== String(id));
  recalculateAll();
}

function renderCalorieChart() {
  const chartEl = document.getElementById("workoutCalorieChart");
  if (!chartEl) return;
  chartEl.innerHTML = "";

  const nowMs = Date.now();
  const todayKey = getWorkoutISTYMD(nowMs);
  ensureWorkoutCacheFresh(todayKey);

  let dayCals;
  let maxCal = 0;
  if (workoutDerivedCache.calorieChart7d) {
    dayCals = workoutDerivedCache.calorieChart7d.dayCals;
    maxCal = workoutDerivedCache.calorieChart7d.maxCal;
  } else {
    const calsByYmd = new Map();
    const last7Days = [];
    for (let i = 6; i >= 0; i--) {
      const parts = getWorkoutISTParts(nowMs - i * 86400000);
      last7Days.push({ ymd: parts.ymd, label: `${parts.day}/${parts.month}` });
      calsByYmd.set(parts.ymd, 0);
    }

    premiumWorkoutData.forEach((w) => {
      const ts = getWorkoutTimestampSafe(w);
      if (ts <= 0) return;
      const ymd = getWorkoutISTYMD(ts);
      if (calsByYmd.has(ymd)) {
        calsByYmd.set(ymd, calsByYmd.get(ymd) + (parseFloat(w.calories || w.estimatedCalories) || 0));
      }
    });

    dayCals = last7Days.map((d) => {
      const cals = calsByYmd.get(d.ymd) || 0;
      if (cals > maxCal) maxCal = cals;
      return { label: d.label, cals };
    });
    workoutDerivedCache.calorieChart7d = { dayCals, maxCal };
  }

  if (maxCal === 0) maxCal = 100;

  dayCals.forEach((day) => {
    const height = (day.cals / maxCal) * 100;
    const barWrap = document.createElement("div");
    barWrap.style.cssText =
      "display:flex; flex-direction:column; align-items:center; gap:4px; height:100%; justify-content:flex-end; width:12%;";
    barWrap.innerHTML = `
      <div style="font-size:10px; color:var(--text-secondary);">${Math.round(day.cals)}</div>
      <div style="width:100%; background:var(--primary); border-radius:4px 4px 0 0; height:${height}%; min-height:4px;"></div>
      <div style="font-size:10px; color:var(--text-secondary);">${day.label}</div>
    `;
    chartEl.appendChild(barWrap);
  });
}

// --- WORKOUT ANALYTICS & TRANSFORMATION MODULE FUNCTIONS ---

let currentAnalyticsTab = "stats"; // 'stats' | 'history' | 'body'
const _initWorkoutIST = getWorkoutISTParts(Date.now());
let calendarCurrentYear = _initWorkoutIST.year;
let calendarCurrentMonth = _initWorkoutIST.month - 1; // 0-11
let calendarSelectedDate = null; // YYYY-MM-DD or null

let exerciseProgressMetric = "topWeight"; // 'topWeight' | 'est1RM' | 'volume'
let exerciseProgressRange = "3M"; // '1M' | '3M' | 'ALL'
let exerciseProgressSelected = "";

let muscleSplitTimeframe = "week"; // 'week' | 'month'
let weightTrendRange = "3M"; // '1M' | '3M' | 'ALL'
let measurementGraphType = "chest"; // 'chest' | 'shoulders' | 'arms' | 'waist' | 'thighs'

let currentEditingHistoryWorkout = null;

// Tab Switcher for Analytics (Stats | History | Body)
function switchWorkoutAnalyticsTab(tabName) {
  currentAnalyticsTab = tabName;
  document.querySelectorAll("#workoutAnalyticsTabsBar .workout-tab-btn").forEach((btn) => {
    const isAct = btn.getAttribute("data-tab") === tabName;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-selected", String(isAct));
  });

  const statsPanel = document.getElementById("workoutAnalyticsPanelStats");
  const historyPanel = document.getElementById("workoutAnalyticsPanelHistory");
  const bodyPanel = document.getElementById("workoutAnalyticsPanelBody");

  if (statsPanel) statsPanel.style.display = tabName === "stats" ? "block" : "none";
  if (historyPanel) historyPanel.style.display = tabName === "history" ? "block" : "none";
  if (bodyPanel) bodyPanel.style.display = tabName === "body" ? "block" : "none";

  renderWorkoutAnalytics();
}

// Main Analytics Render Function
function renderWorkoutAnalytics() {
  if (currentAnalyticsTab === "stats") {
    renderWorkoutStatsTab();
  } else if (currentAnalyticsTab === "history") {
    renderWorkoutHistoryTab();
  } else if (currentAnalyticsTab === "body") {
    renderWorkoutBodyTab();
  }
}

// Single Shared Recalculation & Refresh Function (Finish, Edit, Delete, Import, Body Weight update, Startup)
function recalculateAll() {
  // 1. Safely migrate any legacy/malformed entries without deleting saved workouts
  migrateWorkoutDataSafely();

  // 2. Recalculate duration, totalVolume (done working sets only), sets count, top sets, and calories
  premiumWorkoutData.forEach((w) => {
    if (w.startTime && w.endTime && w.endTime > w.startTime) {
      w.duration = Math.max(1, Math.floor((w.endTime - w.startTime) / 1000));
    }
    let doneSets = 0;
    if (Array.isArray(w.exercises)) {
      w.exercises.forEach((ex) => {
        let topWt = 0;
        let topReps = 0;
        let exDone = 0;
        (ex.sets || []).forEach((s) => {
          if (s && s.done === true) {
            exDone++;
            doneSets++;
            const wt = Math.max(0, parseFloat(s.weight) || 0);
            const r = Math.max(0, parseFloat(s.reps) || 0);
            const isWarmup = String(s.type || "").toLowerCase() === "warm-up";
            if (!isWarmup && (wt > topWt || (wt === topWt && r > topReps))) {
              topWt = wt;
              topReps = r;
            }
          }
        });
        if (topWt === 0 && topReps === 0 && exDone > 0) {
          (ex.sets || []).forEach((s) => {
            if (s && s.done === true) {
              const wt = Math.max(0, parseFloat(s.weight) || 0);
              const r = Math.max(0, parseFloat(s.reps) || 0);
              if (wt > topWt || (wt === topWt && r > topReps)) {
                topWt = wt;
                topReps = r;
              }
            }
          });
        }
        ex.topWeight = topWt;
        ex.topReps = topReps;
        ex.setsCount = exDone;
      });
      w.totalVolume = computeWorkoutVolumeKg(w.exercises);
      w.sets = doneSets;
    } else {
      w.totalVolume = 0;
      w.sets = 0;
    }

    const recalcCals = calculateWorkoutCalories(w);
    w.calories = recalcCals;
    w.estimatedCalories = recalcCals;
  });

  workoutSafeSetJSON("lifeflow_premium_workouts", premiumWorkoutData);

  // 3. Rebuild workout_prs completely from scratch (DONE working sets only, ignoring Warm-up)
  const rebuiltPrs = {};
  const sorted = [...premiumWorkoutData].sort((a, b) => getWorkoutTimestampSafe(a) - getWorkoutTimestampSafe(b));

  sorted.forEach((w) => {
    const wTime = getWorkoutTimestampSafe(w) || Date.now();
    const wDate = w.date || getWorkoutISTYMD(wTime);
    if (Array.isArray(w.exercises)) {
      w.exercises.forEach((ex) => {
        (ex.sets || []).forEach((s) => {
          const isWarmup = String(s.type || "").toLowerCase() === "warm-up";
          if (s && s.done === true && !isWarmup) {
            const wt = parseFloat(s.weight) || 0;
            const r = parseFloat(s.reps) || 0;
            if (wt > 0) {
              const est1RM = r > 0 ? Math.round(wt * (1 + r / 30) * 10) / 10 : wt;
              if (!rebuiltPrs[ex.name]) {
                rebuiltPrs[ex.name] = {
                  bestWeight: wt,
                  best1RM: est1RM,
                  date: wDate,
                  achievedAt: wTime
                };
              } else {
                const current = rebuiltPrs[ex.name];
                let changed = false;
                if (wt > current.bestWeight) {
                  current.bestWeight = wt;
                  current.date = wDate;
                  current.achievedAt = wTime;
                  changed = true;
                }
                if (est1RM > current.best1RM) {
                  current.best1RM = est1RM;
                  if (!changed) {
                    current.date = wDate;
                    current.achievedAt = wTime;
                  }
                }
              }
            }
          }
        });
      });
    }
  });

  workoutSafeSetJSON("workout_prs", rebuiltPrs);
  bumpWorkoutRevision();

  // 4. Immediately refresh every Workout screen so all views stay in sync without reload
  renderWorkouts();
  renderWorkoutStatsTab();
  renderWorkoutHistoryTab();
  renderWorkoutBodyTab();
}

function rebuildWorkoutDerivedData() {
  return recalculateAll();
}
window.recalculateAll = recalculateAll;
window.rebuildWorkoutDerivedData = recalculateAll;

function getCachedStatsSummary() {
  const todayKey = getWorkoutISTYMD(Date.now());
  if (
    workoutDerivedCache.revision === workoutDataRevision &&
    workoutDerivedCache.dayKey === todayKey &&
    workoutDerivedCache.statsSummary
  ) {
    return workoutDerivedCache.statsSummary;
  }

  const todayParts = getWorkoutISTParts(Date.now());
  const weekStartMs = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day - todayParts.weekdayIdx, 0, 0, 0, 0) - WORKOUT_IST_OFFSET_MS;

  let totalVol = 0;
  let thisWeekCount = 0;
  let totalSec = 0;
  const exerciseSet = new Set();

  premiumWorkoutData.forEach((w) => {
    totalVol += typeof w.totalVolume === "number" ? w.totalVolume : 0;
    totalSec += parseInt(w.duration, 10) || 0;
    const t = getWorkoutTimestampSafe(w);
    if (t >= weekStartMs) thisWeekCount++;
    (w.exercises || []).forEach((ex) => {
      if (ex && ex.name) exerciseSet.add(ex.name);
    });
  });

  const totalCount = premiumWorkoutData.length;
  const summary = {
    totalCount,
    totalVolKg: totalVol,
    thisWeekCount,
    avgMin: totalCount > 0 ? Math.round(totalSec / totalCount / 60) : 0,
    exerciseNames: Array.from(exerciseSet).sort()
  };

  if (workoutDerivedCache.revision !== workoutDataRevision || workoutDerivedCache.dayKey !== todayKey) {
    workoutDerivedCache.revision = workoutDataRevision;
    workoutDerivedCache.dayKey = todayKey;
    workoutDerivedCache.weeklyVolume = null;
  }
  workoutDerivedCache.statsSummary = summary;
  return summary;
}

// 1. STATS TAB
function renderWorkoutStatsTab() {
  workoutAnalyticsDirty.stats = false;
  const emptyState = document.getElementById("workoutStatsEmptyState");
  const totalWorkoutsEl = document.getElementById("statTotalWorkouts");
  const totalVolumeEl = document.getElementById("statTotalVolume");
  const thisWeekEl = document.getElementById("statThisWeekWorkouts");
  const avgDurationEl = document.getElementById("statAvgDuration");

  const summary = getCachedStatsSummary();
  const unit = getWorkoutWeightUnit();

  if (emptyState) {
    emptyState.style.display = summary.totalCount === 0 ? "block" : "none";
  }

  if (totalWorkoutsEl) totalWorkoutsEl.textContent = summary.totalCount;
  if (totalVolumeEl) totalVolumeEl.textContent = formatWorkoutVolumeVal(summary.totalVolKg).toLocaleString() + " " + unit;
  if (thisWeekEl) thisWeekEl.textContent = summary.thisWeekCount;
  if (avgDurationEl) avgDurationEl.textContent = summary.avgMin > 0 ? `${summary.avgMin} min` : "0 min";

  renderCalorieChart();
  renderWeeklyVolumeChart();
  renderExerciseProgressSection();
  renderMuscleSplitSection();
}

// Weekly Volume (Last 8 Weeks) Bar Chart (cached)
function renderWeeklyVolumeChart() {
  const chartEl = document.getElementById("workoutWeeklyVolumeChart");
  const avgEl = document.getElementById("statWeeklyVolumeAvg");
  if (!chartEl) return;
  chartEl.innerHTML = "";

  const todayKey = getWorkoutISTYMD(Date.now());
  let weeks;
  if (
    workoutDerivedCache.revision === workoutDataRevision &&
    workoutDerivedCache.dayKey === todayKey &&
    workoutDerivedCache.weeklyVolume
  ) {
    weeks = workoutDerivedCache.weeklyVolume;
  } else {
    const todayParts = getWorkoutISTParts(Date.now());
    const currentWeekMondayMs = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day - todayParts.weekdayIdx, 0, 0, 0, 0) - WORKOUT_IST_OFFSET_MS;
    weeks = [];
    for (let i = 7; i >= 0; i--) {
      const start = currentWeekMondayMs - i * 7 * 86400000;
      const end = start + 7 * 86400000 - 1;
      const label = i === 0 ? "Now" : `W-${i}`;
      weeks.push({ start, end, label, volume: 0 });
    }

    premiumWorkoutData.forEach((w) => {
      const t = getWorkoutTimestampSafe(w);
      const vol = typeof w.totalVolume === "number" ? w.totalVolume : 0;
      for (let wk of weeks) {
        if (t >= wk.start && t <= wk.end) {
          wk.volume += vol;
          break;
        }
      }
    });

    workoutDerivedCache.revision = workoutDataRevision;
    workoutDerivedCache.dayKey = todayKey;
    workoutDerivedCache.weeklyVolume = weeks;
  }

  const unit = getWorkoutWeightUnit();
  const displayWeeks = weeks.map((wk) => ({
    label: wk.label,
    volume: formatWorkoutVolumeVal(wk.volume)
  }));

  const maxVol = Math.max(...displayWeeks.map((w) => w.volume), 100);
  const totalVol = displayWeeks.reduce((sum, w) => sum + w.volume, 0);
  const avgVol = Math.round(totalVol / displayWeeks.length);

  if (avgEl) {
    avgEl.textContent = avgVol > 0 ? `Avg: ${avgVol.toLocaleString()} ${unit}/wk` : "";
  }

  displayWeeks.forEach((wk) => {
    const height = Math.max(4, (wk.volume / maxVol) * 100);
    const barWrap = document.createElement("div");
    barWrap.style.cssText =
      "display:flex; flex-direction:column; align-items:center; gap:4px; height:100%; justify-content:flex-end; width:10%;";
    const volLabel = wk.volume >= 1000 ? `${(wk.volume / 1000).toFixed(1)}k` : (wk.volume > 0 ? Math.round(wk.volume) : "0");
    barWrap.innerHTML = `
      <div style="font-size:9px; color:var(--text-secondary);">${volLabel}</div>
      <div style="width:100%; background:var(--primary); border-radius:4px 4px 0 0; height:${height}%; min-height:4px;" title="${wk.label}: ${wk.volume.toLocaleString()} ${unit}"></div>
      <div style="font-size:9px; color:var(--text-secondary);">${wk.label}</div>
    `;
    chartEl.appendChild(barWrap);
  });
}

// Per-Exercise Progress Section
function renderExerciseProgressSection() {
  const selectEl = document.getElementById("workoutProgressExerciseSelect");
  const chartContainer = document.getElementById("workoutProgressChartContainer");
  const latestValEl = document.getElementById("workoutProgressLatestVal");
  const deltaEl = document.getElementById("workoutProgressDelta");

  if (!selectEl || !chartContainer) return;

  const exerciseNames = getCachedStatsSummary().exerciseNames;

  // Populate dropdown
  const prevVal = exerciseProgressSelected || selectEl.value;
  selectEl.innerHTML = "";

  if (exerciseNames.length === 0) {
    selectEl.innerHTML = '<option value="">No exercises with logged data</option>';
    if (latestValEl) latestValEl.textContent = "—";
    if (deltaEl) deltaEl.textContent = "";
    chartContainer.innerHTML = `
      <div style="height:140px; display:flex; align-items:center; justify-content:center; color:var(--text-secondary); font-size:0.8125rem;">
        Log a workout to view exercise progress.
      </div>
    `;
    return;
  }

  exerciseNames.forEach((name) => {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    selectEl.appendChild(opt);
  });

  if (exerciseNames.includes(prevVal)) {
    selectEl.value = prevVal;
    exerciseProgressSelected = prevVal;
  } else {
    selectEl.value = exerciseNames[0];
    exerciseProgressSelected = exerciseNames[0];
  }

  // Extract data points for selected exercise
  const cutoffDays = exerciseProgressRange === "1M" ? 30 : (exerciseProgressRange === "3M" ? 90 : 3650);
  const cutoffTime = Date.now() - cutoffDays * 86400000;

  const points = [];

  premiumWorkoutData.forEach((w) => {
    const t = getWorkoutTimestampSafe(w);
    if (t < cutoffTime) return;

    const matchEx = (w.exercises || []).find((e) => e.name.toLowerCase() === exerciseProgressSelected.toLowerCase());
    if (!matchEx) return;

    let val = 0;
    if (exerciseProgressMetric === "topWeight") {
      val = matchEx.topWeight || 0;
      if (!val && matchEx.sets) {
        matchEx.sets.forEach((s) => {
          const wt = parseFloat(s.weight) || 0;
          if (wt > val) val = wt;
        });
      }
    } else if (exerciseProgressMetric === "est1RM") {
      let max1RM = 0;
      (matchEx.sets || []).forEach((s) => {
        if (s.type !== "Warm-up") {
          const wt = parseFloat(s.weight) || 0;
          const r = parseInt(s.reps) || 0;
          const est = r > 0 ? wt * (1 + r / 30) : wt;
          if (est > max1RM) max1RM = est;
        }
      });
      val = Math.round(max1RM * 10) / 10;
    } else if (exerciseProgressMetric === "volume") {
      let exVol = 0;
      (matchEx.sets || []).forEach((s) => {
        if (s.type !== "Warm-up") {
          exVol += (parseFloat(s.weight) || 0) * (parseInt(s.reps) || 0);
        }
      });
      val = Math.round(exVol);
    }

    if (val > 0) {
      const p = getWorkoutISTParts(t);
      const dStr = `${p.day}/${p.month}`;
      const convertedVal = exerciseProgressMetric === "volume" ? formatWorkoutVolumeVal(val) : formatWorkoutWeightVal(val);
      points.push({ date: dStr, val: convertedVal, timestamp: t });
    }
  });

  // Sort ascending by time
  points.sort((a, b) => a.timestamp - b.timestamp);

  const unit = getWorkoutWeightUnit();
  if (points.length === 0) {
    if (latestValEl) latestValEl.textContent = "—";
    if (deltaEl) deltaEl.textContent = "";
    chartContainer.innerHTML = `
      <div style="height:140px; display:flex; align-items:center; justify-content:center; color:var(--text-secondary); font-size:0.8125rem;">
        No data logged for "${escapeHtml(exerciseProgressSelected)}" in this period.
      </div>
    `;
    return;
  }

  // Summary values
  const latest = points[points.length - 1].val;
  const first = points[0].val;
  const delta = Math.round((latest - first) * 10) / 10;

  if (latestValEl) {
    latestValEl.textContent = `${latest} ${exerciseProgressMetric === "volume" ? unit + " vol" : unit}`;
  }

  if (deltaEl) {
    if (points.length === 1) {
      deltaEl.textContent = "First logged record";
      deltaEl.style.color = "var(--text-secondary)";
    } else if (delta > 0) {
      deltaEl.textContent = `+${delta} ${unit}`;
      deltaEl.style.color = "var(--primary)";
    } else if (delta < 0) {
      deltaEl.textContent = `${delta} ${unit}`;
      deltaEl.style.color = "var(--streak)";
    } else {
      deltaEl.textContent = `0 ${unit} (no change)`;
      deltaEl.style.color = "var(--text-secondary)";
    }
  }

  chartContainer.innerHTML = generateSvgLineChart(points, 340, 160, unit);
}

// Muscle Split Section (Horizontal progress bars)
function renderMuscleSplitSection() {
  const container = document.getElementById("workoutMuscleSplitBars");
  if (!container) return;
  container.innerHTML = "";

  const todayParts = getWorkoutISTParts(Date.now());
  ensureWorkoutCacheFresh(todayParts.ymd);
  let cachedSplit = workoutDerivedCache.muscleSplit[muscleSplitTimeframe];
  if (!cachedSplit) {
    let cutoff = 0;
    if (muscleSplitTimeframe === "week") {
      cutoff = Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day - todayParts.weekdayIdx, 0, 0, 0, 0) - WORKOUT_IST_OFFSET_MS;
    } else {
      cutoff = Date.UTC(todayParts.year, todayParts.month - 1, 1, 0, 0, 0, 0) - WORKOUT_IST_OFFSET_MS;
    }

    const muscleCounts = {
      Chest: 0,
      Back: 0,
      Shoulders: 0,
      Biceps: 0,
      Triceps: 0,
      Legs: 0,
      Core: 0,
      Other: 0
    };

    let totalSetsCalc = 0;

    premiumWorkoutData.forEach((w) => {
      const t = getWorkoutTimestampSafe(w);
      if (t < cutoff) return;

      (w.exercises || []).forEach((ex) => {
        let m = ex.muscle;
        if (!m || m === "Other") {
          const found = WORKOUT_DB_MAP.get((ex.name || "").toLowerCase());
          m = found ? found.muscle : "Other";
        }
        if (!Object.prototype.hasOwnProperty.call(muscleCounts, m)) {
          if (m === "Arms") m = "Biceps";
          else m = "Other";
        }

        const setsDone = (ex.sets || []).filter((s) => s.done !== false && s.type !== "Warm-up").length;
        muscleCounts[m] += setsDone;
        totalSetsCalc += setsDone;
      });
    });

    cachedSplit = {
      totalSets: totalSetsCalc,
      sortedMuscles: Object.entries(muscleCounts)
        .filter(([_, count]) => count > 0)
        .sort((a, b) => b[1] - a[1])
    };
    workoutDerivedCache.muscleSplit[muscleSplitTimeframe] = cachedSplit;
  }

  const totalSets = cachedSplit.totalSets;
  const sortedMuscles = cachedSplit.sortedMuscles;

  if (sortedMuscles.length === 0) {
    container.innerHTML = `
      <p style="color:var(--text-secondary); text-align:center; padding:1.25rem; font-size:0.875rem;">
        No completed sets recorded ${muscleSplitTimeframe === "week" ? "this week" : "this month"}.
      </p>
    `;
    return;
  }

  sortedMuscles.forEach(([muscle, count]) => {
    const pct = totalSets > 0 ? Math.round((count / totalSets) * 100) : 0;
    const row = document.createElement("div");
    row.className = "workout-muscle-bar-row";
    row.innerHTML = `
      <div class="workout-muscle-bar-header">
        <strong style="color:var(--text); font-size:0.8125rem;">${escapeHtml(muscle)}</strong>
        <span style="color:var(--text-secondary); font-size:0.75rem;">${count} sets • ${pct}%</span>
      </div>
      <div class="workout-muscle-bar-track">
        <div class="workout-muscle-bar-fill" style="width: ${pct}%;"></div>
      </div>
    `;
    container.appendChild(row);
  });
}

// 2. HISTORY TAB
function renderWorkoutHistoryTab() {
  workoutAnalyticsDirty.history = false;
  renderHistoryCalendar();
  renderHistoryWorkoutsList();
}

// Month Calendar
function renderHistoryCalendar() {
  const grid = document.getElementById("workoutCalendarGrid");
  const title = document.getElementById("workoutCalMonthTitle");
  if (!grid || !title) return;

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];
  title.textContent = `${monthNames[calendarCurrentMonth]} ${calendarCurrentYear}`;
  grid.innerHTML = "";

  const firstDay = new Date(calendarCurrentYear, calendarCurrentMonth, 1);
  const lastDay = new Date(calendarCurrentYear, calendarCurrentMonth + 1, 0);
  const totalDays = lastDay.getDate();
  const startDayIndex = (firstDay.getDay() + 6) % 7; // Mon=0, Sun=6

  // Previous month filler days
  const prevMonthLastDay = new Date(calendarCurrentYear, calendarCurrentMonth, 0).getDate();
  for (let i = startDayIndex - 1; i >= 0; i--) {
    const cell = document.createElement("div");
    cell.className = "workout-cal-cell is-other-month";
    cell.textContent = prevMonthLastDay - i;
    grid.appendChild(cell);
  }

  // Workouts set for this month (IST)
  const workoutDaysMap = new Map();
  premiumWorkoutData.forEach((w) => {
    const ts = getWorkoutTimestampSafe(w);
    if (ts > 0) {
      const parts = getWorkoutISTParts(ts);
      if (parts.year === calendarCurrentYear && parts.month - 1 === calendarCurrentMonth) {
        workoutDaysMap.set(parts.day, (workoutDaysMap.get(parts.day) || 0) + 1);
      }
    }
  });

  const todayParts = getWorkoutISTParts(Date.now());
  const isCurrentMonth = todayParts.year === calendarCurrentYear && todayParts.month - 1 === calendarCurrentMonth;

  for (let day = 1; day <= totalDays; day++) {
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "workout-cal-cell";
    cell.style.border = "none";
    cell.style.background = "transparent";
    cell.textContent = day;

    if (isCurrentMonth && todayParts.day === day) {
      cell.classList.add("is-today");
    }

    if (workoutDaysMap.has(day)) {
      const dot = document.createElement("div");
      dot.className = "workout-cal-dot";
      cell.appendChild(dot);
    }

    const dateKey = `${calendarCurrentYear}-${String(calendarCurrentMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    cell.setAttribute("aria-label", `Filter workouts on ${dateKey}${workoutDaysMap.has(day) ? ", has workouts" : ""}`);
    if (calendarSelectedDate === dateKey) {
      cell.classList.add("is-selected");
    }

    cell.addEventListener("click", () => {
      workoutHistoryVisibleCount = 25;
      if (calendarSelectedDate === dateKey) {
        calendarSelectedDate = null;
      } else {
        calendarSelectedDate = dateKey;
      }
      renderWorkoutHistoryTab();
    });

    grid.appendChild(cell);
  }

  // Active filter bar
  const filterBar = document.getElementById("workoutCalActiveFilter");
  const filterText = document.getElementById("workoutCalFilterText");
  if (filterBar && filterText) {
    if (calendarSelectedDate) {
      filterBar.style.display = "flex";
      filterText.textContent = `Filtered to ${calendarSelectedDate}`;
    } else {
      filterBar.style.display = "none";
    }
  }
}

// History Workouts List
let workoutHistoryVisibleCount = 25;

function renderHistoryWorkoutsList() {
  const container = document.getElementById("workoutHistoryList");
  const countEl = document.getElementById("workoutHistoryCount");
  const emptyState = document.getElementById("workoutHistoryEmptyState");

  if (!container) return;
  container.innerHTML = "";

  let list = getCachedSortedWorkouts();

  if (calendarSelectedDate) {
    list = list.filter((w) => {
      const ts = getWorkoutTimestampSafe(w);
      return ts > 0 && getWorkoutISTYMD(ts) === calendarSelectedDate;
    });
  }

  if (countEl) {
    countEl.textContent = `${list.length} ${list.length === 1 ? "workout" : "workouts"}`;
  }

  if (list.length === 0) {
    if (emptyState) emptyState.style.display = "block";
    return;
  } else {
    if (emptyState) emptyState.style.display = "none";
  }

  const unit = getWorkoutWeightUnit();
  const visibleList = list.slice(0, workoutHistoryVisibleCount);
  const frag = document.createDocumentFragment();

  visibleList.forEach((w) => {
    const card = document.createElement("div");
    card.className = "workout-history-card";
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");

    const hasPR = (w.prsAchieved && w.prsAchieved.length > 0) || (w.exercises || []).some((e) => e.isNewPR);
    const durationMin = w.duration ? Math.round(w.duration / 60) : 0;
    const vol = formatWorkoutVolumeVal(w.totalVolume || 0);
    const setCount = typeof w.sets === "number" ? w.sets : (w.exercises || []).reduce((sum, e) => sum + (e.sets || []).filter((s) => s && s.done === true).length, 0);
    const cals = Math.max(0, Math.round(parseFloat(w.calories || w.estimatedCalories) || 0));

    const exSummary = (w.exercises || [])
      .map((e) => `${e.name || "Exercise"} (${(e.sets || []).filter((s) => s && s.done === true).length})`)
      .slice(0, 4)
      .join(", ");

    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <strong style="color:var(--text); font-size:0.9375rem;">${escapeHtml(w.splitName || "Workout")}</strong>
          <small style="display:block; color:var(--text-secondary); font-size:0.75rem;">${escapeHtml(w.date || "Past Session")}</small>
        </div>
        ${hasPR ? '<span class="workout-history-badge-pr">🏆 PR</span>' : ''}
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:10px; font-size:0.75rem; color:var(--text-secondary); padding-top:2px;">
        <span><i class="fa-solid fa-clock" style="color:var(--primary); margin-right:3px;"></i>${durationMin} min</span>
        <span><i class="fa-solid fa-weight-hanging" style="color:var(--primary); margin-right:3px;"></i>${vol.toLocaleString()} ${unit}</span>
        <span><i class="fa-solid fa-layer-group" style="color:var(--primary); margin-right:3px;"></i>${setCount} sets</span>
        <span><i class="fa-solid fa-fire" style="color:var(--primary); margin-right:3px;"></i>${cals} kcal</span>
      </div>
      ${exSummary ? `<div style="font-size:0.75rem; color:var(--text-muted); border-top:1px solid var(--border-light); padding-top:4px;">${escapeHtml(exSummary)}</div>` : ''}
    `;

    card.addEventListener("click", () => openHistoryWorkoutDetail(w.id));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openHistoryWorkoutDetail(w.id);
      }
    });
    frag.appendChild(card);
  });

  container.appendChild(frag);

  if (list.length > visibleList.length) {
    const loadMoreBtn = document.createElement("button");
    loadMoreBtn.type = "button";
    loadMoreBtn.className = "btn btn--secondary";
    loadMoreBtn.style.cssText = "width: 100%; min-height: 44px; margin-top: 0.5rem; font-weight: 700;";
    loadMoreBtn.textContent = `Load More Workouts (${list.length - visibleList.length} remaining)`;
    loadMoreBtn.onclick = () => {
      workoutHistoryVisibleCount += 25;
      renderHistoryWorkoutsList();
    };
    container.appendChild(loadMoreBtn);
  }
}

// Open Workout History Detail / Edit Screen
function openHistoryWorkoutDetail(workoutId) {
  const modal = document.getElementById("workoutHistoryDetailModal");
  if (!modal) return;

  const found = premiumWorkoutData.find((w) => w.id === workoutId);
  if (!found) return;

  // Deep clone to allow safe editing
  currentEditingHistoryWorkout = JSON.parse(JSON.stringify(found));

  const splitInput = document.getElementById("historyDetailSplitName");
  const dateEl = document.getElementById("historyDetailDate");
  const durEl = document.getElementById("historyDetailDuration");
  const volEl = document.getElementById("historyDetailVolume");
  const setsEl = document.getElementById("historyDetailSets");
  const calEl = document.getElementById("historyDetailCalories");
  const prsContainer = document.getElementById("historyDetailPrsBadgeContainer");

  const detailUnit = getWorkoutWeightUnit();
  if (splitInput) splitInput.value = currentEditingHistoryWorkout.splitName || "Workout";
  if (dateEl) dateEl.textContent = currentEditingHistoryWorkout.date || "";
  if (durEl) durEl.textContent = `${Math.round((currentEditingHistoryWorkout.duration || 0) / 60)} min`;
  if (volEl) volEl.textContent = `${formatWorkoutVolumeVal(currentEditingHistoryWorkout.totalVolume || 0).toLocaleString()} ${detailUnit}`;
  if (setsEl) setsEl.textContent = currentEditingHistoryWorkout.sets || 0;
  if (calEl) calEl.textContent = `${Math.round(currentEditingHistoryWorkout.calories || currentEditingHistoryWorkout.estimatedCalories || 0)} kcal`;

  if (prsContainer) {
    if (currentEditingHistoryWorkout.prsAchieved && currentEditingHistoryWorkout.prsAchieved.length > 0) {
      prsContainer.style.display = "block";
      prsContainer.innerHTML = `
        <div style="background:rgba(225,29,72,0.1); border:1px solid var(--primary); border-radius:var(--radius-xs); padding:8px 10px; font-size:0.75rem;">
          <strong style="color:var(--primary);">🏆 PRs Achieved:</strong>
          <span style="color:var(--text); margin-left:4px;">
            ${currentEditingHistoryWorkout.prsAchieved.map((p) => `${escapeHtml(p.exercise)} (${formatWorkoutWeightVal(p.bestWeight)}${detailUnit})`).join(", ")}
          </span>
        </div>
      `;
    } else {
      prsContainer.style.display = "none";
    }
  }

  renderHistoryDetailExercises();
  modal.hidden = false;
}

// Render Exercises in History Detail Modal
function renderHistoryDetailExercises() {
  const container = document.getElementById("historyDetailExercisesList");
  if (!container || !currentEditingHistoryWorkout) return;
  container.innerHTML = "";

  (currentEditingHistoryWorkout.exercises || []).forEach((ex, exIdx) => {
    const exCard = document.createElement("div");
    exCard.className = "stat-card";
    exCard.style.cssText = "padding:12px; display:flex; flex-direction:column; gap:8px;";

    let setsRowsHtml = "";
    (ex.sets || []).forEach((set, sIdx) => {
      setsRowsHtml += `
        <div style="display:flex; align-items:center; gap:6px; font-size:0.75rem;">
          <span style="width:20px; color:var(--text-secondary); font-weight:700;">#${sIdx + 1}</span>
          <select class="input" aria-label="Set ${sIdx + 1} type" style="padding:4px 6px; min-height:44px; font-size:0.75rem; width:84px;" onchange="updateHistorySetType(${exIdx}, ${sIdx}, this.value)">
            <option value="Normal" ${set.type === "Normal" || !set.type ? "selected" : ""}>Normal</option>
            <option value="Warm-up" ${set.type === "Warm-up" ? "selected" : ""}>Warm-up</option>
            <option value="Drop" ${set.type === "Drop" || set.type === "Drop set" ? "selected" : ""}>Drop</option>
            <option value="Failure" ${set.type === "Failure" ? "selected" : ""}>Failure</option>
          </select>
          <div style="display:flex; align-items:center; gap:3px; flex:1;">
            <input type="number" step="any" min="0" max="11000" class="input" aria-label="Set ${sIdx + 1} weight" style="padding:4px 6px; min-height:44px; font-size:0.8125rem; width:100%; text-align:center;" value="${formatWorkoutWeightVal(set.weight || 0)}" onchange="updateHistorySetWeight(${exIdx}, ${sIdx}, this.value, this)" />
            <span style="color:var(--text-muted); font-size:0.6875rem;">${getWorkoutWeightUnit()}</span>
          </div>
          <div style="display:flex; align-items:center; gap:3px; flex:1;">
            <input type="number" step="1" min="0" max="1000" class="input" aria-label="Set ${sIdx + 1} reps" style="padding:4px 6px; min-height:44px; font-size:0.8125rem; width:100%; text-align:center;" value="${set.reps || 0}" onchange="updateHistorySetReps(${exIdx}, ${sIdx}, this.value, this)" />
            <span style="color:var(--text-muted); font-size:0.6875rem;">reps</span>
          </div>
          <button type="button" class="btn btn--ghost btn--sm" style="min-height:44px; min-width:44px; padding:0; color:var(--danger);" onclick="deleteHistorySet(${exIdx}, ${sIdx})" title="Delete set" aria-label="Delete set ${sIdx + 1}">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      `;
    });

    exCard.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid var(--border-light); padding-bottom:6px;">
        <strong style="color:var(--text); font-size:0.875rem;">${escapeHtml(ex.name)}</strong>
        <button type="button" class="btn btn--ghost btn--sm" style="min-height:44px; font-size:0.75rem; color:var(--primary); padding:2px 8px;" onclick="addHistorySet(${exIdx})">
          <i class="fa-solid fa-plus"></i> Add Set
        </button>
      </div>
      <div style="display:flex; flex-direction:column; gap:6px;">
        ${setsRowsHtml}
      </div>
    `;

    container.appendChild(exCard);
  });
}

function updateHistorySetType(exIdx, sIdx, val) {
  if (currentEditingHistoryWorkout?.exercises?.[exIdx]?.sets?.[sIdx]) {
    currentEditingHistoryWorkout.exercises[exIdx].sets[sIdx].type = val;
  }
}

function updateHistorySetWeight(exIdx, sIdx, val, inputEl = null) {
  if (currentEditingHistoryWorkout?.exercises?.[exIdx]?.sets?.[sIdx]) {
    const maxVal = getWorkoutWeightUnit() === "lb" ? 11000 : 5000;
    const clamped = Math.max(0, Math.min(maxVal, parseFloat(val) || 0));
    currentEditingHistoryWorkout.exercises[exIdx].sets[sIdx].weight = inputToWorkoutKg(clamped);
    if (inputEl) inputEl.value = Math.round(clamped * 10) / 10;
  }
}

function updateHistorySetReps(exIdx, sIdx, val, inputEl = null) {
  if (currentEditingHistoryWorkout?.exercises?.[exIdx]?.sets?.[sIdx]) {
    const clamped = Math.max(0, Math.min(1000, parseInt(val, 10) || 0));
    currentEditingHistoryWorkout.exercises[exIdx].sets[sIdx].reps = clamped;
    if (inputEl) inputEl.value = clamped;
  }
}

function addHistorySet(exIdx) {
  if (currentEditingHistoryWorkout?.exercises?.[exIdx]) {
    const sets = currentEditingHistoryWorkout.exercises[exIdx].sets || [];
    const last = sets[sets.length - 1];
    sets.push({
      weight: last ? last.weight : 20,
      reps: last ? last.reps : 10,
      type: "Normal",
      done: true
    });
    currentEditingHistoryWorkout.exercises[exIdx].sets = sets;
    renderHistoryDetailExercises();
  }
}

function deleteHistorySet(exIdx, sIdx) {
  if (currentEditingHistoryWorkout?.exercises?.[exIdx]?.sets) {
    currentEditingHistoryWorkout.exercises[exIdx].sets.splice(sIdx, 1);
    renderHistoryDetailExercises();
  }
}

// Save History Workout Edits
function saveHistoryWorkoutEdit() {
  if (!currentEditingHistoryWorkout) return;

  const splitInput = document.getElementById("historyDetailSplitName");
  if (splitInput) {
    currentEditingHistoryWorkout.splitName = splitInput.value.trim() || "Workout";
  }

  const idx = premiumWorkoutData.findIndex((w) => w.id === currentEditingHistoryWorkout.id);
  if (idx >= 0) {
    premiumWorkoutData[idx] = currentEditingHistoryWorkout;
    workoutSafeSetJSON("lifeflow_premium_workouts", premiumWorkoutData);
    bumpWorkoutRevision();
    rebuildWorkoutDerivedData();
  }

  const modal = document.getElementById("workoutHistoryDetailModal");
  if (modal) modal.hidden = true;
}

// Delete History Workout
function deleteHistoryWorkout() {
  if (!currentEditingHistoryWorkout) return;
  if (confirm(`Are you sure you want to delete this workout (${currentEditingHistoryWorkout.splitName || "Workout"})?`)) {
    premiumWorkoutData = premiumWorkoutData.filter((w) => w.id !== currentEditingHistoryWorkout.id);
    workoutSafeSetJSON("lifeflow_premium_workouts", premiumWorkoutData);
    bumpWorkoutRevision();
    rebuildWorkoutDerivedData();

    const modal = document.getElementById("workoutHistoryDetailModal");
    if (modal) modal.hidden = true;
  }
}

// 3. BODY TAB
function renderWorkoutBodyTab() {
  workoutAnalyticsDirty.body = false;
  renderBodyTransformationSection();
  renderBodyWeightChart();
  renderBodyWeightLogList();
  renderBodyMeasurementsSection();
  renderMeasurementChart();
  renderMeasurementsLogList();
}

// Body Transformation Section
function renderBodyTransformationSection() {
  const currentWeightInput = document.getElementById("workoutCurrentWeight");
  const goalWeightInput = document.getElementById("workoutGoalWeight");
  const currentLabel = document.getElementById("workoutCurrentWeightLabel");
  const goalLabel = document.getElementById("workoutGoalWeightLabel");
  const wordingEl = document.getElementById("workoutGoalWording");
  const pctEl = document.getElementById("workoutGoalPercentage");
  const barEl = document.getElementById("workoutGoalProgressBar");

  const unit = getWorkoutWeightUnit();
  if (currentLabel) currentLabel.textContent = `Current Weight (${unit})`;
  if (goalLabel) goalLabel.textContent = `Goal Weight (${unit})`;

  const cW = workoutBodyMetrics.currentWeight !== null && !isNaN(workoutBodyMetrics.currentWeight) && workoutBodyMetrics.currentWeight > 0
    ? workoutBodyMetrics.currentWeight
    : 59;
  const gW = workoutBodyMetrics.goalWeight !== null && !isNaN(workoutBodyMetrics.goalWeight) && workoutBodyMetrics.goalWeight > 0
    ? workoutBodyMetrics.goalWeight
    : 75;

  if (currentWeightInput && document.activeElement !== currentWeightInput) {
    currentWeightInput.value = formatWorkoutWeightVal(cW);
  }
  if (goalWeightInput && document.activeElement !== goalWeightInput) {
    goalWeightInput.value = formatWorkoutWeightVal(gW);
  }

  const weightLog = getBodyWeightLog();
  const startWeight = weightLog.length > 0 ? weightLog[0].weight : cW;

  const dispCW = formatWorkoutWeightVal(cW);
  const dispGW = formatWorkoutWeightVal(gW);
  const diff = Math.abs(dispGW - dispCW);
  let wording = "";
  let progressPct = 0;

  if (gW > cW) {
    wording = `Gain ${diff.toFixed(1)} ${unit} to reach your goal (${dispGW} ${unit})`;
    if (gW > startWeight) {
      progressPct = Math.max(0, Math.min(100, Math.round(((cW - startWeight) / (gW - startWeight)) * 100)));
    } else {
      progressPct = 0;
    }
  } else if (gW < cW) {
    wording = `Lose ${diff.toFixed(1)} ${unit} to reach your goal (${dispGW} ${unit})`;
    if (startWeight > gW) {
      progressPct = Math.max(0, Math.min(100, Math.round(((startWeight - cW) / (startWeight - gW)) * 100)));
    } else {
      progressPct = 0;
    }
  } else {
    wording = `Goal reached! Excellent job maintaining ${dispGW} ${unit}!`;
    progressPct = 100;
  }

  if (wordingEl) wordingEl.textContent = wording;
  if (pctEl) pctEl.textContent = `${progressPct}%`;
  if (barEl) barEl.style.width = `${progressPct}%`;
}

function saveBodyMetricsFromInputs() {
  const cWInput = document.getElementById("workoutCurrentWeight");
  const gWInput = document.getElementById("workoutGoalWeight");

  const rawCW = cWInput ? parseFloat(cWInput.value) : NaN;
  const rawGW = gWInput ? parseFloat(gWInput.value) : NaN;

  if (isNaN(rawCW) || rawCW <= 0 || rawCW > 1100) {
    showWorkoutToastFallback("Please enter a valid positive current weight.");
    cWInput?.focus();
    return;
  }
  if (isNaN(rawGW) || rawGW <= 0 || rawGW > 1100) {
    showWorkoutToastFallback("Please enter a valid positive goal weight.");
    gWInput?.focus();
    return;
  }

  const cW = inputToWorkoutKg(rawCW);
  const gW = inputToWorkoutKg(rawGW);

  workoutBodyMetrics.currentWeight = cW;
  workoutBodyMetrics.goalWeight = gW;
  workoutSafeSetJSON("lifeflow_workout_metrics", workoutBodyMetrics);

  // Add or update today's entry in body weight log (Asia/Kolkata day key)
  const todayYmd = getWorkoutISTYMD(Date.now());
  const todayStr = todayYmd;
  const log = getBodyWeightLog();
  const existingIdx = log.findIndex((e) => e.isoDate === todayYmd || getWorkoutISTYMD(e.timestamp || e.date) === todayYmd);

  if (existingIdx >= 0) {
    log[existingIdx].weight = cW;
    log[existingIdx].timestamp = Date.now();
  } else {
    log.push({
      id: "bw_" + Date.now(),
      date: todayStr,
      isoDate: todayYmd,
      weight: cW,
      timestamp: Date.now()
    });
  }

  log.sort((a, b) => a.timestamp - b.timestamp);
  saveBodyWeightLog(log);

  recalculateAll();
  showWorkoutToastFallback("✅ Body metrics saved!");
}

// Body Weight Trend SVG Line Chart
function renderBodyWeightChart() {
  const container = document.getElementById("workoutWeightChartContainer");
  if (!container) return;

  const log = getBodyWeightLog();
  const cutoffDays = weightTrendRange === "1M" ? 30 : (weightTrendRange === "3M" ? 90 : 3650);
  const cutoffTime = Date.now() - cutoffDays * 86400000;
  const unit = getWorkoutWeightUnit();

  const points = log
    .filter((e) => e.timestamp >= cutoffTime && e.weight > 0)
    .map((e) => {
      const p = getWorkoutISTParts(e.timestamp || e.isoDate || e.date);
      return { date: `${p.day}/${p.month}`, val: formatWorkoutWeightVal(e.weight), timestamp: e.timestamp };
    });

  points.sort((a, b) => a.timestamp - b.timestamp);

  if (points.length === 0) {
    container.innerHTML = `
      <div style="height:140px; display:flex; align-items:center; justify-content:center; color:var(--text-secondary); font-size:0.8125rem;">
        No weight entries for this timeframe. Tap "Add Entry" to log.
      </div>
    `;
    return;
  }

  container.innerHTML = generateSvgLineChart(points, 340, 160, unit);
}

// Logged Weights List
function renderBodyWeightLogList() {
  const container = document.getElementById("workoutWeightLogList");
  if (!container) return;
  container.innerHTML = "";

  const log = getBodyWeightLog();
  const sorted = [...log].sort((a, b) => b.timestamp - a.timestamp);
  const unit = getWorkoutWeightUnit();

  if (sorted.length === 0) {
    container.innerHTML = '<p style="color:var(--text-secondary); text-align:center; font-size:0.75rem; padding:0.5rem;">No weights logged yet.</p>';
    return;
  }

  sorted.forEach((item, idx) => {
    const older = sorted[idx + 1];
    let deltaText = "";
    if (older) {
      const diff = Math.round((formatWorkoutWeightVal(item.weight) - formatWorkoutWeightVal(older.weight)) * 10) / 10;
      if (diff > 0) deltaText = `<span style="color:var(--primary); font-size:0.6875rem;">(+${diff} ${unit})</span>`;
      else if (diff < 0) deltaText = `<span style="color:var(--streak); font-size:0.6875rem;">(${diff} ${unit})</span>`;
    }

    const row = document.createElement("div");
    row.className = "workout-log-entry-row";
    row.innerHTML = `
      <div>
        <strong style="color:var(--text); font-size:0.875rem;">${formatWorkoutWeightVal(item.weight)} ${unit}</strong>
        ${deltaText}
        <small style="display:block; color:var(--text-secondary); font-size:0.6875rem;">${escapeHtml(item.isoDate || item.date)}</small>
      </div>
      <button type="button" class="btn btn--ghost btn--sm" style="min-height:44px; min-width:44px; padding:0; color:var(--danger);" onclick="deleteLogWeightEntry('${escapeHtml(item.id)}')" title="Delete entry" aria-label="Delete weight entry">
        <i class="fa-solid fa-trash"></i>
      </button>
    `;
    container.appendChild(row);
  });
}

function deleteLogWeightEntry(id) {
  let log = getBodyWeightLog();
  if (confirm("Delete this weight log entry?")) {
    log = log.filter((item) => item.id !== id);
    saveBodyWeightLog(log);
    renderWorkoutBodyTab();
  }
}

// Open / Save Log Weight Modal
function openLogWeightModal() {
  const modal = document.getElementById("workoutLogWeightModal");
  const dateInput = document.getElementById("logWeightDateInput");
  const valInput = document.getElementById("logWeightValueInput");
  const valLabel = document.getElementById("logWeightValueLabel");
  const errorEl = document.getElementById("logWeightError");

  const unit = getWorkoutWeightUnit();
  if (!modal) return;
  if (valLabel) valLabel.textContent = `Weight (${unit})`;
  if (dateInput) dateInput.value = getWorkoutISTYMD(Date.now());
  if (valInput) valInput.value = workoutBodyMetrics.currentWeight ? formatWorkoutWeightVal(workoutBodyMetrics.currentWeight) : "";
  if (errorEl) errorEl.style.display = "none";

  modal.hidden = false;
  setTimeout(() => valInput?.focus(), 100);
}

function saveLogWeightEntry() {
  const dateInput = document.getElementById("logWeightDateInput");
  const valInput = document.getElementById("logWeightValueInput");
  const errorEl = document.getElementById("logWeightError");

  const unit = getWorkoutWeightUnit();
  const rawWt = valInput ? parseFloat(valInput.value) : NaN;
  const dateVal = dateInput ? dateInput.value : "";

  if (isNaN(rawWt) || rawWt <= 0 || rawWt > 1100) {
    if (errorEl) {
      errorEl.textContent = `Please enter a valid positive weight in ${unit}.`;
      errorEl.style.display = "block";
    }
    valInput?.focus();
    return;
  }

  const wt = inputToWorkoutKg(rawWt);
  if (errorEl) errorEl.style.display = "none";

  const ymd = dateVal || getWorkoutISTYMD(Date.now());
  const parsedDate = parseWorkoutDateSafely(ymd) || new Date();
  const dStr = ymd;

  const log = getBodyWeightLog();
  const existIdx = log.findIndex((e) => e.isoDate === ymd || e.date === dStr);

  if (existIdx >= 0) {
    log[existIdx].weight = wt;
    log[existIdx].timestamp = parsedDate.getTime();
  } else {
    log.push({
      id: "bw_" + Date.now(),
      date: dStr,
      isoDate: ymd,
      weight: wt,
      timestamp: parsedDate.getTime()
    });
  }

  log.sort((a, b) => a.timestamp - b.timestamp);
  saveBodyWeightLog(log);

  // Update current weight if today (IST)
  if (ymd === getWorkoutISTYMD(Date.now())) {
    workoutBodyMetrics.currentWeight = wt;
    workoutSafeSetJSON("lifeflow_workout_metrics", workoutBodyMetrics);
    recalculateAll();
  } else {
    renderWorkoutBodyTab();
  }

  const modal = document.getElementById("workoutLogWeightModal");
  if (modal) modal.hidden = true;
}

// Body Measurements Section
function renderBodyMeasurementsSection() {
  const grid = document.getElementById("workoutLatestMeasurementsGrid");
  if (!grid) return;
  grid.innerHTML = "";

  const measurements = getBodyMeasurements();
  measurements.sort((a, b) => a.timestamp - b.timestamp);

  const parts = ["chest", "shoulders", "arms", "waist", "thighs"];
  const labels = {
    chest: "Chest",
    shoulders: "Shoulders",
    arms: "Arms",
    waist: "Waist",
    thighs: "Thighs"
  };

  parts.forEach((part) => {
    // Find latest and previous entries with this part recorded
    const entriesWithPart = measurements.filter((m) => typeof m[part] === "number" && m[part] > 0);
    const latest = entriesWithPart[entriesWithPart.length - 1];
    const prev = entriesWithPart[entriesWithPart.length - 2];

    let deltaHtml = '<small style="color:var(--text-muted); font-size:0.6875rem;">—</small>';
    if (latest && prev) {
      const diff = Math.round((latest[part] - prev[part]) * 10) / 10;
      if (diff > 0) deltaHtml = `<small style="color:var(--primary); font-size:0.6875rem;">+${diff} cm</small>`;
      else if (diff < 0) deltaHtml = `<small style="color:var(--streak); font-size:0.6875rem;">${diff} cm</small>`;
      else deltaHtml = `<small style="color:var(--text-secondary); font-size:0.6875rem;">0 cm</small>`;
    }

    const card = document.createElement("div");
    card.className = "workout-measurement-stat-card";
    card.innerHTML = `
      <div style="font-size:0.6875rem; color:var(--text-secondary); font-weight:700;">${labels[part]}</div>
      <strong style="color:var(--text); font-size:0.9375rem; display:block; margin:2px 0;">${latest ? `${latest[part]} cm` : "—"}</strong>
      ${deltaHtml}
    `;
    grid.appendChild(card);
  });
}

// Measurement Trend Chart
function renderMeasurementChart() {
  const container = document.getElementById("workoutMeasurementChartContainer");
  if (!container) return;

  const measurements = getBodyMeasurements();
  measurements.sort((a, b) => a.timestamp - b.timestamp);

  const points = measurements
    .filter((m) => typeof m[measurementGraphType] === "number" && m[measurementGraphType] > 0)
    .map((m) => {
      const p = getWorkoutISTParts(m.timestamp || m.isoDate || m.date);
      return { date: `${p.day}/${p.month}`, val: m[measurementGraphType], timestamp: m.timestamp };
    });

  if (points.length === 0) {
    container.innerHTML = `
      <div style="height:140px; display:flex; align-items:center; justify-content:center; color:var(--text-secondary); font-size:0.8125rem;">
        No measurements logged for this body part. Tap "Log Measurements" to start.
      </div>
    `;
    return;
  }

  container.innerHTML = generateSvgLineChart(points, 340, 160, "cm");
}

// Past Measurements Log List
function renderMeasurementsLogList() {
  const container = document.getElementById("workoutMeasurementsLogList");
  if (!container) return;
  container.innerHTML = "";

  const measurements = getBodyMeasurements();
  const sorted = [...measurements].sort((a, b) => b.timestamp - a.timestamp);

  if (sorted.length === 0) {
    container.innerHTML = '<p style="color:var(--text-secondary); text-align:center; font-size:0.75rem; padding:0.5rem;">No measurements logged yet.</p>';
    return;
  }

  sorted.forEach((item) => {
    const details = [];
    if (item.chest) details.push(`Chest: ${item.chest}cm`);
    if (item.shoulders) details.push(`Shoulders: ${item.shoulders}cm`);
    if (item.arms) details.push(`Arms: ${item.arms}cm`);
    if (item.waist) details.push(`Waist: ${item.waist}cm`);
    if (item.thighs) details.push(`Thighs: ${item.thighs}cm`);

    const row = document.createElement("div");
    row.className = "workout-log-entry-row";
    row.innerHTML = `
      <div>
        <strong style="color:var(--text); font-size:0.8125rem;">${item.date}</strong>
        <small style="display:block; color:var(--text-secondary); font-size:0.6875rem;">${details.join(" • ")}</small>
      </div>
      <button type="button" class="btn btn--ghost btn--sm" style="min-height:44px; min-width:44px; padding:0; color:var(--danger);" onclick="deleteMeasurementsEntry('${escapeHtml(item.id)}')" title="Delete entry" aria-label="Delete measurement entry">
        <i class="fa-solid fa-trash"></i>
      </button>
    `;
    container.appendChild(row);
  });
}

function deleteMeasurementsEntry(id) {
  let list = getBodyMeasurements();
  if (confirm("Delete this measurement entry?")) {
    list = list.filter((item) => item.id !== id);
    saveBodyMeasurements(list);
    renderWorkoutBodyTab();
  }
}

// Open / Save Measurements Modal
function openLogMeasurementsModal() {
  const modal = document.getElementById("workoutMeasurementsModal");
  const dateInput = document.getElementById("measurementDateInput");
  const errorEl = document.getElementById("measurementsError");

  if (!modal) return;
  if (dateInput) dateInput.value = getWorkoutISTYMD(Date.now());
  if (errorEl) errorEl.style.display = "none";

  modal.hidden = false;
}

function saveMeasurementsEntry() {
  const dateInput = document.getElementById("measurementDateInput");
  const chestInput = document.getElementById("measureChestInput");
  const shoulInput = document.getElementById("measureShouldersInput");
  const armsInput = document.getElementById("measureArmsInput");
  const waistInput = document.getElementById("measureWaistInput");
  const thighsInput = document.getElementById("measureThighsInput");
  const errorEl = document.getElementById("measurementsError");

  const cVal = parseFloat(chestInput?.value);
  const sVal = parseFloat(shoulInput?.value);
  const aVal = parseFloat(armsInput?.value);
  const wVal = parseFloat(waistInput?.value);
  const tVal = parseFloat(thighsInput?.value);

  const hasAny = [cVal, sVal, aVal, wVal, tVal].some((v) => !isNaN(v) && v > 0);
  if (!hasAny) {
    if (errorEl) {
      errorEl.textContent = "Please enter at least one valid measurement in cm.";
      errorEl.style.display = "block";
    }
    chestInput?.focus();
    return;
  }

  if (errorEl) errorEl.style.display = "none";

  const dateVal = dateInput?.value || "";
  const ymd = dateVal || getWorkoutISTYMD(Date.now());
  const d = parseWorkoutDateSafely(ymd) || new Date();

  const entry = {
    id: "m_" + Date.now(),
    date: ymd,
    isoDate: ymd,
    timestamp: d.getTime(),
    chest: !isNaN(cVal) && cVal > 0 ? cVal : null,
    shoulders: !isNaN(sVal) && sVal > 0 ? sVal : null,
    arms: !isNaN(aVal) && aVal > 0 ? aVal : null,
    waist: !isNaN(wVal) && wVal > 0 ? wVal : null,
    thighs: !isNaN(tVal) && tVal > 0 ? tVal : null
  };

  const list = getBodyMeasurements();
  list.push(entry);
  list.sort((a, b) => a.timestamp - b.timestamp);
  saveBodyMeasurements(list);

  renderWorkoutBodyTab();

  const modal = document.getElementById("workoutMeasurementsModal");
  if (modal) modal.hidden = true;
}

// Danger Zone: Confirm Reset Modal & Execution
function openDangerResetModal() {
  const modal = document.getElementById("workoutResetDangerModal");
  const input = document.getElementById("resetConfirmTextInput");
  const btn = document.getElementById("btnConfirmDangerReset");

  if (!modal) return;
  if (input) input.value = "";
  if (btn) btn.disabled = true;

  modal.hidden = false;
  setTimeout(() => input?.focus(), 100);
}

function executeDangerReset() {
  // Clear only workout_ keys and premium workout storage
  const workoutStorageKeys = [
    "lifeflow_premium_workouts",
    "lifeflow_workout_metrics",
    "workout_prs",
    "workout_active",
    "workout_routines",
    "workout_custom_exercises",
    "workout_favorites",
    "workout_body_weight_log",
    "workout_body_measurements",
    "workout_plateau_dismissed",
    "workout_deload_dismissed"
  ];
  workoutStorageKeys.forEach((key) => workoutSafeRemove(key));

  // Reset in-memory state
  premiumWorkoutData = [];
  activeWorkout = null;
  workoutBodyMetrics = { currentWeight: 59, goalWeight: 75 };
  userRoutines = getMigratedDefaultRoutines();
  saveUserRoutines();
  bumpWorkoutRevision();

  // Fresh initial weight baseline (IST)
  const todayYmd = getWorkoutISTYMD(Date.now());
  saveBodyWeightLog([
    {
      id: "bw_init",
      date: todayYmd,
      isoDate: todayYmd,
      weight: 59,
      timestamp: Date.now()
    }
  ]);

  const modal = document.getElementById("workoutResetDangerModal");
  if (modal) modal.hidden = true;

  renderWorkouts();
  alert("All workout data has been permanently reset.");
}

// Lightweight Responsive Inline SVG Line Chart Generator
function generateSvgLineChart(points, width = 340, height = 160, unit = "kg") {
  if (!points || points.length === 0) {
    return `<div style="height:${height}px; display:flex; align-items:center; justify-content:center; color:var(--text-secondary); font-size:0.8125rem;">No data for selected period</div>`;
  }

  const padLeft = 44;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const vals = points.map((p) => p.val);
  let minV = Math.min(...vals);
  let maxV = Math.max(...vals);

  if (minV === maxV) {
    minV = Math.max(0, minV - 5);
    maxV = maxV + 5;
  } else {
    const range = maxV - minV;
    minV = Math.max(0, Math.floor(minV - range * 0.1));
    maxV = Math.ceil(maxV + range * 0.1);
  }

  const vRange = maxV - minV || 1;

  // Single point handling
  if (points.length === 1) {
    const cx = padLeft + plotW / 2;
    const cy = padTop + plotH / 2;
    return `
      <svg viewBox="0 0 ${width} ${height}" style="width:100%; height:${height}px; display:block;">
        <line x1="${padLeft}" y1="${cy}" x2="${width - padRight}" y2="${cy}" stroke="var(--border)" stroke-dasharray="3,3" opacity="0.6" />
        <text x="${padLeft - 6}" y="${cy + 4}" fill="var(--text-secondary)" font-size="10" text-anchor="end">${points[0].val}</text>
        <circle cx="${cx}" cy="${cy}" r="5" fill="var(--primary)" stroke="#1a1e29" stroke-width="2" />
        <text x="${cx}" y="${cy - 10}" fill="var(--text)" font-size="11" font-weight="700" text-anchor="middle">${points[0].val} ${unit}</text>
        <text x="${cx}" y="${height - 6}" fill="var(--text-secondary)" font-size="10" text-anchor="middle">${points[0].date}</text>
      </svg>
    `;
  }

  const coords = points.map((p, idx) => {
    const x = padLeft + (idx / (points.length - 1)) * plotW;
    const y = padTop + plotH - ((p.val - minV) / vRange) * plotH;
    return { x, y, p };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  const midV = Math.round((minV + maxV) / 2);
  const midY = padTop + plotH / 2;

  let circlesSvg = "";
  coords.forEach((c) => {
    circlesSvg += `
      <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="var(--primary)" stroke="#1a1e29" stroke-width="2">
        <title>${c.p.date}: ${c.p.val} ${unit}</title>
      </circle>
    `;
  });

  // X-axis labels (first, mid, last)
  let xLabels = `<text x="${coords[0].x}" y="${height - 6}" fill="var(--text-secondary)" font-size="9" text-anchor="start">${points[0].date}</text>`;
  if (points.length > 2) {
    const midIdx = Math.floor(points.length / 2);
    xLabels += `<text x="${coords[midIdx].x}" y="${height - 6}" fill="var(--text-secondary)" font-size="9" text-anchor="middle">${points[midIdx].date}</text>`;
  }
  xLabels += `<text x="${coords[coords.length - 1].x}" y="${height - 6}" fill="var(--text-secondary)" font-size="9" text-anchor="end">${points[points.length - 1].date}</text>`;

  return `
    <svg viewBox="0 0 ${width} ${height}" style="width:100%; height:${height}px; display:block;">
      <line x1="${padLeft}" y1="${padTop}" x2="${width - padRight}" y2="${padTop}" stroke="var(--border)" stroke-dasharray="3,3" opacity="0.6" />
      <text x="${padLeft - 6}" y="${padTop + 3}" fill="var(--text-secondary)" font-size="9" text-anchor="end">${maxV}</text>
      
      <line x1="${padLeft}" y1="${midY}" x2="${width - padRight}" y2="${midY}" stroke="var(--border)" stroke-dasharray="3,3" opacity="0.6" />
      <text x="${padLeft - 6}" y="${midY + 3}" fill="var(--text-secondary)" font-size="9" text-anchor="end">${midV}</text>

      <line x1="${padLeft}" y1="${padTop + plotH}" x2="${width - padRight}" y2="${padTop + plotH}" stroke="var(--border)" opacity="0.8" />
      <text x="${padLeft - 6}" y="${padTop + plotH + 3}" fill="var(--text-secondary)" font-size="9" text-anchor="end">${minV}</text>

      <polyline fill="none" stroke="var(--primary)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${polylinePoints}" />
      ${circlesSvg}
      ${xLabels}
    </svg>
  `;
}

// --- ROUTINES, EXERCISE LIBRARY & PRS MODULE FUNCTIONS ---

let currentEditingRoutine = null;
let currentEditingCustomExercise = null;

// Tab Switching (Routines | Exercises | PRs)
function switchWorkoutTab(tabName) {
  document.querySelectorAll("#view-workout-routines .workout-tab-btn").forEach((btn) => {
    const isAct = btn.getAttribute("data-tab") === tabName;
    btn.classList.toggle("active", isAct);
    btn.setAttribute("aria-selected", String(isAct));
  });

  const routinesPanel = document.getElementById("workoutTabPanelRoutines");
  const exercisesPanel = document.getElementById("workoutTabPanelExercises");
  const prsPanel = document.getElementById("workoutTabPanelPRs");

  if (routinesPanel) routinesPanel.style.display = tabName === "routines" ? "block" : "none";
  if (exercisesPanel) exercisesPanel.style.display = tabName === "exercises" ? "block" : "none";
  if (prsPanel) prsPanel.style.display = tabName === "prs" ? "block" : "none";

  if (tabName === "routines") renderRoutinesList();
  else if (tabName === "exercises") renderExerciseLibraryList();
  else if (tabName === "prs") renderPRsList();
}

// 1. Dashboard: Today's Routine Banner
function renderTodayRoutineChip() {
  const banner = document.getElementById("workoutTodayRoutineBanner");
  const nameEl = document.getElementById("workoutTodayRoutineName");
  const startBtn = document.getElementById("btnStartTodayRoutine");
  if (!banner) return;

  const istDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const todayDay = istDays[getWorkoutISTParts(Date.now()).weekdayIdx];

  const scheduledRoutine = userRoutines.find(
    (r) => Array.isArray(r.days) && r.days.includes(todayDay)
  );

  if (scheduledRoutine) {
    if (nameEl) nameEl.textContent = scheduledRoutine.name;
    if (startBtn) {
      startBtn.onclick = () => startNewActiveWorkout(scheduledRoutine.id);
    }
    banner.style.display = "block";
  } else {
    banner.style.display = "none";
  }
}

// 2. Dashboard: Start Workout Bottom Sheet Options
function renderStartWorkoutBottomSheet() {
  const container = document.getElementById("workoutStartSheetOptions");
  if (!container) return;
  container.innerHTML = "";

  // "Empty Workout" option
  const emptyBtn = document.createElement("button");
  emptyBtn.type = "button";
  emptyBtn.className = "workout-split-option";
  emptyBtn.setAttribute("data-split", "empty");
  emptyBtn.innerHTML = `
    <div class="workout-split-icon">➕</div>
    <div class="workout-split-text">
      <strong>Empty Workout</strong>
      <small>Start from scratch, add exercises as you go</small>
    </div>
  `;
  emptyBtn.onclick = () => {
    const sheet = document.getElementById("workoutStartBottomSheet");
    if (sheet) sheet.hidden = true;
    startNewActiveWorkout("empty");
  };
  container.appendChild(emptyBtn);

  // User routines
  userRoutines.forEach((routine) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "workout-split-option";
    btn.setAttribute("data-split", routine.id);
    const count = (routine.exercises || []).length;
    const meta = routine.muscleGroups || (routine.days && routine.days.length > 0 ? routine.days.join(", ") : "");
    btn.innerHTML = `
      <div class="workout-split-icon">🏋️</div>
      <div class="workout-split-text">
        <strong>${escapeHtml(routine.name)}</strong>
        <small>${count} ${count === 1 ? "exercise" : "exercises"}${meta ? " • " + escapeHtml(meta) : ""}</small>
      </div>
    `;
    btn.onclick = () => {
      const sheet = document.getElementById("workoutStartBottomSheet");
      if (sheet) sheet.hidden = true;
      startNewActiveWorkout(routine.id);
    };
    container.appendChild(btn);
  });
}

// 3. Routines List & Templates
function renderRoutinesList() {
  const listEl = document.getElementById("workoutRoutinesList");
  if (!listEl) return;
  listEl.innerHTML = "";

  if (userRoutines.length === 0) {
    listEl.innerHTML = `
      <div style="text-align:center; padding: 2.25rem 1rem; background: var(--bg-card); border: 1px dashed var(--border); border-radius: var(--radius); margin-bottom: 1.5rem;">
        <div style="font-size: 2.25rem; margin-bottom: 0.5rem;">📋</div>
        <h4 style="color: var(--text); font-size: 1.125rem; font-weight: 700; margin-bottom: 0.25rem;">No Saved Routines</h4>
        <p style="color: var(--text-secondary); font-size: 0.8125rem; max-width: 300px; margin: 0 auto 1.25rem;">
          Create a new routine or copy one from the templates below to get started.
        </p>
        <button type="button" class="btn btn--primary" id="btnEmptyStateNewRoutine" style="min-height: 44px;">
          + New Routine
        </button>
      </div>
    `;
    document.getElementById("btnEmptyStateNewRoutine")?.addEventListener("click", () => openRoutineEditor(null));
    renderTemplatesList();
    return;
  }

  userRoutines.forEach((routine) => {
    const card = document.createElement("div");
    card.className = "workout-routine-card";
    const exCount = (routine.exercises || []).length;
    const daysText = routine.days && routine.days.length > 0 ? routine.days.join(", ") : "No assigned days";

    card.innerHTML = `
      <div class="workout-routine-card__header">
        <div>
          <h4 class="workout-routine-card__title">${escapeHtml(routine.name)}</h4>
          <small style="color:var(--text-secondary); font-size:0.75rem; display:block; margin-top:2px;">
            ${routine.muscleGroups ? escapeHtml(routine.muscleGroups) : "Custom Split"}
          </small>
        </div>
        <button type="button" class="btn btn--primary btn--sm routine-start-btn" style="min-height:44px; min-width:64px; padding:0 14px;" title="Start Workout">
          Start
        </button>
      </div>
      <div class="workout-routine-card__meta">
        <span class="workout-routine-badge">${exCount} ${exCount === 1 ? "exercise" : "exercises"}</span>
        <span class="workout-routine-badge workout-routine-badge--days">${escapeHtml(daysText)}</span>
      </div>
    `;

    const startBtn = card.querySelector(".routine-start-btn");
    if (startBtn) {
      startBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        startNewActiveWorkout(routine.id);
      });
    }
    card.addEventListener("click", (e) => {
      if (e.target.closest(".routine-start-btn")) return;
      openRoutineEditor(routine);
    });

    listEl.appendChild(card);
  });

  renderTemplatesList();
}

function renderTemplatesList() {
  const container = document.getElementById("workoutTemplatesList");
  if (!container) return;
  container.innerHTML = "";

  WORKOUT_TEMPLATES.forEach((tmpl) => {
    const item = document.createElement("div");
    item.className = "workout-template-card";
    const exNames = tmpl.exercises.map((e) => e.name).slice(0, 3).join(", ") + (tmpl.exercises.length > 3 ? "..." : "");
    item.innerHTML = `
      <div class="workout-template-card__info">
        <strong>${escapeHtml(tmpl.name)} <span style="font-size:0.6875rem; color:var(--primary); font-weight:600;">[${escapeHtml(tmpl.category)}]</span></strong>
        <small>${tmpl.exercises.length} exercises (${escapeHtml(exNames)})</small>
      </div>
      <button type="button" class="btn btn--secondary btn--sm template-use-btn" style="min-height:44px; white-space:nowrap;">
        Use Template
      </button>
    `;
    item.querySelector(".template-use-btn").onclick = () => copyTemplateToRoutines(tmpl.id);
    container.appendChild(item);
  });
}

function copyTemplateToRoutines(templateId) {
  const tmpl = WORKOUT_TEMPLATES.find((t) => t.id === templateId);
  if (!tmpl) return;
  const newRoutine = {
    id: "routine_" + Date.now() + "_" + Math.random().toString(36).substr(2, 4),
    name: tmpl.name,
    muscleGroups: tmpl.muscleGroups,
    days: [...(tmpl.days || [])],
    exercises: JSON.parse(JSON.stringify(tmpl.exercises))
  };
  userRoutines.push(newRoutine);
  saveUserRoutines();
  renderRoutinesList();
  renderStartWorkoutBottomSheet();
  renderTodayRoutineChip();
  alert(`Routine "${newRoutine.name}" added to your routines!`);
}

// 4. Routine Editor UI & Actions
function openRoutineEditor(routine = null) {
  currentEditingRoutine = routine
    ? JSON.parse(JSON.stringify(routine))
    : {
        id: "routine_" + Date.now(),
        name: "",
        muscleGroups: "",
        days: [],
        exercises: [],
        isNew: true
      };

  const modal = document.getElementById("workoutRoutineEditorModal");
  const title = document.getElementById("routineEditorTitle");
  const nameInput = document.getElementById("routineEditorName");
  const errorEl = document.getElementById("routineEditorNameError");
  const deleteBtn = document.getElementById("btnDeleteRoutine");

  if (!modal) return;
  if (title) title.textContent = routine ? "Edit Routine" : "New Routine";
  if (nameInput) nameInput.value = currentEditingRoutine.name || "";
  if (errorEl) errorEl.style.display = "none";
  if (deleteBtn) deleteBtn.style.display = routine ? "inline-flex" : "none";

  // Set day chips active
  const activeDays = new Set(currentEditingRoutine.days || []);
  document.querySelectorAll("#routineEditorDayChips .workout-chip").forEach((chip) => {
    const day = chip.getAttribute("data-day");
    if (activeDays.has(day)) chip.classList.add("active");
    else chip.classList.remove("active");
  });

  renderRoutineEditorExercises();
  modal.hidden = false;
  setTimeout(() => nameInput?.focus(), 100);
}

function renderRoutineEditorExercises() {
  const listEl = document.getElementById("routineEditorExercisesList");
  const labelEl = document.getElementById("routineEditorExercisesLabel");
  if (!listEl || !currentEditingRoutine) return;

  const count = (currentEditingRoutine.exercises || []).length;
  if (labelEl) labelEl.textContent = `Exercises (${count})`;
  listEl.innerHTML = "";

  if (count === 0) {
    listEl.innerHTML = `
      <p style="color:var(--text-secondary); text-align:center; padding:1.5rem; font-size:0.8125rem; border:1px dashed var(--border); border-radius:var(--radius-xs);">
        No exercises added yet. Tap <strong>+ Add Exercise</strong> above to add exercises.
      </p>
    `;
    return;
  }

  currentEditingRoutine.exercises.forEach((ex, idx) => {
    const item = document.createElement("div");
    item.className = "routine-exercise-item";
    const sets = ex.targetSets || 3;
    const reps = ex.targetReps || 10;

    item.innerHTML = `
      <div class="routine-exercise-item__info">
        <div class="routine-exercise-item__title">${escapeHtml(ex.name)}</div>
        <div class="routine-exercise-item__targets">
          <input
            type="number"
            min="1"
            max="20"
            class="routine-target-input routine-target-sets"
            value="${sets}"
            title="Target sets"
          /> sets ×
          <input
            type="number"
            min="1"
            max="100"
            class="routine-target-input routine-target-reps"
            value="${reps}"
            title="Target reps"
          /> reps
          <span style="color:var(--text-muted); font-size:0.6875rem; margin-left:4px;">(${escapeHtml(ex.muscle || "Other")})</span>
        </div>
      </div>
      <div class="routine-exercise-item__controls">
        <button type="button" class="routine-icon-btn btn-move-up" title="Move up" aria-label="Move ${escapeHtml(ex.name)} up" ${idx === 0 ? "disabled" : ""}>▲</button>
        <button type="button" class="routine-icon-btn btn-move-down" title="Move down" aria-label="Move ${escapeHtml(ex.name)} down" ${idx === count - 1 ? "disabled" : ""}>▼</button>
        <button type="button" class="routine-icon-btn routine-icon-btn--del btn-del-ex" title="Remove exercise" aria-label="Remove ${escapeHtml(ex.name)}">🗑️</button>
      </div>
    `;

    item.querySelector(".routine-target-sets").addEventListener("change", (e) => {
      updateRoutineExerciseTarget(idx, "targetSets", e.target.value);
    });
    item.querySelector(".routine-target-reps").addEventListener("change", (e) => {
      updateRoutineExerciseTarget(idx, "targetReps", e.target.value);
    });
    item.querySelector(".btn-move-up").addEventListener("click", () => moveRoutineExercise(idx, -1));
    item.querySelector(".btn-move-down").addEventListener("click", () => moveRoutineExercise(idx, 1));
    item.querySelector(".btn-del-ex").addEventListener("click", () => deleteRoutineExercise(idx));

    listEl.appendChild(item);
  });
}

function moveRoutineExercise(index, direction) {
  if (!currentEditingRoutine || !currentEditingRoutine.exercises) return;
  const targetIndex = index + direction;
  if (targetIndex < 0 || targetIndex >= currentEditingRoutine.exercises.length) return;
  const temp = currentEditingRoutine.exercises[index];
  currentEditingRoutine.exercises[index] = currentEditingRoutine.exercises[targetIndex];
  currentEditingRoutine.exercises[targetIndex] = temp;
  renderRoutineEditorExercises();
}

function deleteRoutineExercise(index) {
  if (!currentEditingRoutine || !currentEditingRoutine.exercises) return;
  currentEditingRoutine.exercises.splice(index, 1);
  renderRoutineEditorExercises();
}

function updateRoutineExerciseTarget(index, field, value) {
  if (!currentEditingRoutine || !currentEditingRoutine.exercises[index]) return;
  const parsed = parseInt(value, 10);
  if (!isNaN(parsed) && parsed > 0) {
    currentEditingRoutine.exercises[index][field] = parsed;
  }
}

function addExerciseToCurrentRoutine(name, muscle, equipment) {
  if (!currentEditingRoutine) return;
  if (!currentEditingRoutine.exercises) currentEditingRoutine.exercises = [];
  currentEditingRoutine.exercises.push({
    name: name,
    muscle: muscle || "Other",
    equipment: equipment || "Other",
    targetSets: 3,
    targetReps: 10
  });
  renderRoutineEditorExercises();
}

function saveCurrentRoutine() {
  if (!currentEditingRoutine) return false;
  const nameInput = document.getElementById("routineEditorName");
  const errorEl = document.getElementById("routineEditorNameError");
  const name = nameInput ? nameInput.value.trim() : "";

  if (!name) {
    if (errorEl) errorEl.style.display = "block";
    nameInput?.focus();
    return false;
  }
  if (errorEl) errorEl.style.display = "none";

  currentEditingRoutine.name = name;

  // Selected days
  const selectedDays = [];
  document.querySelectorAll("#routineEditorDayChips .workout-chip.active").forEach((chip) => {
    const d = chip.getAttribute("data-day");
    if (d) selectedDays.push(d);
  });
  currentEditingRoutine.days = selectedDays;

  // Derive muscle groups
  const muscles = [...new Set((currentEditingRoutine.exercises || []).map((e) => e.muscle).filter(Boolean))];
  currentEditingRoutine.muscleGroups = muscles.slice(0, 3).join(", ");

  const existingIdx = userRoutines.findIndex((r) => r.id === currentEditingRoutine.id);
  delete currentEditingRoutine.isNew;

  if (existingIdx >= 0) {
    userRoutines[existingIdx] = currentEditingRoutine;
  } else {
    userRoutines.push(currentEditingRoutine);
  }

  saveUserRoutines();
  renderRoutinesList();
  renderStartWorkoutBottomSheet();
  renderTodayRoutineChip();

  const modal = document.getElementById("workoutRoutineEditorModal");
  if (modal) modal.hidden = true;
  return true;
}

function startFromRoutineEditor() {
  if (!saveCurrentRoutine()) return;
  const routineId = currentEditingRoutine.id;
  startNewActiveWorkout(routineId);
}

function deleteCurrentRoutine() {
  if (!currentEditingRoutine) return;
  if (confirm(`Are you sure you want to delete "${currentEditingRoutine.name}"?`)) {
    userRoutines = userRoutines.filter((r) => r.id !== currentEditingRoutine.id);
    saveUserRoutines();
    renderRoutinesList();
    renderStartWorkoutBottomSheet();
    renderTodayRoutineChip();
    const modal = document.getElementById("workoutRoutineEditorModal");
    if (modal) modal.hidden = true;
  }
}

// 5. Exercise Library UI & Filtering
function renderExerciseLibraryList() {
  const listEl = document.getElementById("workoutLibraryList");
  if (!listEl) return;

  const searchInput = document.getElementById("workoutLibrarySearch");
  const term = (searchInput ? searchInput.value : "").trim().toLowerCase();

  const activeMuscleChip = document.querySelector("#workoutLibraryMuscleChips .workout-chip.active");
  const muscleFilter = activeMuscleChip ? activeMuscleChip.getAttribute("data-muscle") : "all";

  const activeEquipChip = document.querySelector("#workoutLibraryEquipmentChips .workout-chip.active");
  const equipFilter = activeEquipChip ? activeEquipChip.getAttribute("data-equipment") : "all";

  const allExercises = getCombinedExerciseLibrary();
  const favs = getWorkoutFavorites();

  const filtered = allExercises.filter((ex) => {
    const matchesSearch =
      !term || ex.name.toLowerCase().includes(term) || ex.muscle.toLowerCase().includes(term);
    const matchesMuscle =
      muscleFilter === "all" ||
      (muscleFilter === "favorites" ? favs.includes(ex.name) : ex.muscle.toLowerCase() === muscleFilter.toLowerCase());
    const matchesEquip =
      equipFilter === "all" || (ex.equipment && ex.equipment.toLowerCase() === equipFilter.toLowerCase());
    return matchesSearch && matchesMuscle && matchesEquip;
  });

  listEl.innerHTML = "";

  if (filtered.length === 0) {
    listEl.innerHTML = `
      <p style="text-align:center; padding:2rem 1rem; color:var(--text-secondary); font-size:0.875rem;">
        No exercises found matching your filters.
      </p>
    `;
    return;
  }

  const favSet = new Set(favs);
  const libFrag = document.createDocumentFragment();
  filtered.forEach((ex) => {
    const isFav = favSet.has(ex.name);
    const row = document.createElement("div");
    row.className = "workout-library-row";
    row.setAttribute("role", "button");
    row.setAttribute("tabindex", "0");
    row.innerHTML = `
      <div class="workout-library-row__main">
        <div class="workout-library-row__name">${escapeHtml(ex.name)}</div>
        <div class="workout-library-row__tags">
          <span class="workout-tag-chip">${escapeHtml(ex.muscle)}</span>
          <span class="workout-tag-chip">${escapeHtml(ex.equipment || "Other")}</span>
          ${ex.isCustom ? '<span class="workout-tag-chip workout-tag-chip--custom">Custom</span>' : ''}
        </div>
      </div>
      <button type="button" class="workout-fav-btn ${isFav ? 'is-fav' : ''}" title="${isFav ? 'Remove from favorites' : 'Add to favorites'}" aria-label="${isFav ? 'Remove ' + escapeHtml(ex.name) + ' from favorites' : 'Add ' + escapeHtml(ex.name) + ' to favorites'}">
        ${isFav ? '⭐' : '☆'}
      </button>
    `;

    row.querySelector(".workout-fav-btn").onclick = (e) => {
      e.stopPropagation();
      toggleExerciseFavorite(ex.name);
      renderExerciseLibraryList();
    };

    row.onclick = () => openExerciseDetailSheet(ex.name);
    row.onkeydown = (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openExerciseDetailSheet(ex.name);
      }
    };

    libFrag.appendChild(row);
  });
  listEl.appendChild(libFrag);
}

// 6. Exercise Detail Sheet
function openExerciseDetailSheet(exerciseName) {
  const modal = document.getElementById("workoutExerciseDetailModal");
  const nameEl = document.getElementById("exerciseDetailName");
  const tagsEl = document.getElementById("exerciseDetailTags");
  const bestWeightEl = document.getElementById("exerciseDetailBestWeight");
  const best1RMEl = document.getElementById("exerciseDetailBest1RM");
  const prDateEl = document.getElementById("exerciseDetailPRDate");
  const sessionsList = document.getElementById("exerciseDetailSessionsList");
  const customActions = document.getElementById("exerciseDetailCustomActions");

  if (!modal) return;

  const library = getCombinedExerciseLibrary();
  const ex = library.find((e) => e.name.toLowerCase() === exerciseName.toLowerCase()) || {
    name: exerciseName,
    muscle: "Other",
    equipment: "Other"
  };

  if (nameEl) nameEl.textContent = ex.name;
  if (tagsEl) {
    tagsEl.innerHTML = `
      <span class="workout-tag-chip">${escapeHtml(ex.muscle)}</span>
      <span class="workout-tag-chip">${escapeHtml(ex.equipment || "Other")}</span>
      ${ex.isCustom ? '<span class="workout-tag-chip workout-tag-chip--custom">Custom</span>' : ''}
    `;
  }

  // Personal Best lookup
  const prsMap = workoutSafeGetJSON("workout_prs", {}) || {};
  const prData = prsMap[ex.name] || null;

  let bestWeight = prData ? (prData.bestWeight || 0) : 0;
  let best1RM = prData ? (prData.best1RM || 0) : 0;
  let prDate = prData ? (prData.date || "") : "";

  // Check history for top set if prData missing
  const recentSessions = [];
  premiumWorkoutData.forEach((w) => {
    if (w.exercises && Array.isArray(w.exercises)) {
      const match = w.exercises.find((item) => item.name.toLowerCase() === ex.name.toLowerCase());
      if (match) {
        let topWt = match.topWeight || 0;
        let topR = match.topReps || 0;
        (match.sets || []).forEach((s) => {
          if (s.done && (parseFloat(s.weight) || 0) > topWt) {
            topWt = parseFloat(s.weight) || 0;
            topR = parseInt(s.reps) || 0;
          }
        });
        if (topWt > bestWeight) {
          bestWeight = topWt;
          best1RM = topR > 0 ? Math.round(topWt * (1 + topR / 30) * 10) / 10 : topWt;
          if (!prDate) prDate = w.date || "";
        }
        recentSessions.push({
          date: w.date || "Past session",
          topWeight: topWt,
          topReps: topR,
          setsCount: match.setsCount || (match.sets || []).length
        });
      }
    }
  });

  const detailUnit = getWorkoutWeightUnit();
  if (bestWeightEl) bestWeightEl.textContent = bestWeight > 0 ? `${formatWorkoutWeightVal(bestWeight)} ${detailUnit}` : "—";
  if (best1RMEl) best1RMEl.textContent = best1RM > 0 ? `${formatWorkoutWeightVal(best1RM)} ${detailUnit}` : "—";
  if (prDateEl) prDateEl.textContent = prDate ? `Achieved on ${prDate}` : (bestWeight > 0 ? "" : "No personal record set yet");

  // Last 5 Sessions
  if (sessionsList) {
    sessionsList.innerHTML = "";
    const top5 = recentSessions.slice(0, 5);
    if (top5.length === 0) {
      sessionsList.innerHTML = `
        <p style="color:var(--text-secondary); text-align:center; padding:0.75rem; font-size:0.8125rem;">
          No workout sessions recorded yet.
        </p>
      `;
    } else {
      top5.forEach((s) => {
        const row = document.createElement("div");
        row.className = "workout-detail-session-row";
        const topSetInfo = s.topWeight > 0 ? `${formatWorkoutWeightVal(s.topWeight)}${detailUnit} × ${s.topReps}` : `${s.setsCount} sets completed`;
        row.innerHTML = `
          <span style="color:var(--text); font-weight:600;">${escapeHtml(s.date)}</span>
          <span style="color:var(--text-secondary); font-size:0.8125rem;">${escapeHtml(topSetInfo)}</span>
        `;
        sessionsList.appendChild(row);
      });
    }
  }

  // Custom exercise controls
  if (customActions) {
    if (ex.isCustom) {
      customActions.style.display = "flex";
      const editBtn = document.getElementById("btnEditCurrentCustomExercise");
      const delBtn = document.getElementById("btnDeleteCurrentCustomExercise");
      if (editBtn) {
        editBtn.onclick = () => {
          modal.hidden = true;
          openCustomExerciseModal(ex);
        };
      }
      if (delBtn) {
        delBtn.onclick = () => deleteCustomExercise(ex.id);
      }
    } else {
      customActions.style.display = "none";
    }
  }

  modal.hidden = false;
}

// 7. Custom Exercise Modal & Management
function openCustomExerciseModal(exercise = null) {
  currentEditingCustomExercise = exercise;
  const modal = document.getElementById("workoutCustomExerciseModal");
  const title = document.getElementById("customExerciseModalTitle");
  const nameInput = document.getElementById("customExerciseNameInput");
  const muscleSelect = document.getElementById("customExerciseMuscleSelect");
  const equipSelect = document.getElementById("customExerciseEquipmentSelect");
  const errorEl = document.getElementById("customExerciseError");

  if (!modal) return;
  if (title) title.textContent = exercise ? "Edit Custom Exercise" : "Add Custom Exercise";
  if (nameInput) nameInput.value = exercise ? exercise.name : "";
  if (muscleSelect && exercise) muscleSelect.value = exercise.muscle;
  if (equipSelect && exercise) equipSelect.value = exercise.equipment;
  if (errorEl) errorEl.style.display = "none";

  modal.hidden = false;
  setTimeout(() => nameInput?.focus(), 100);
}

function saveCustomExercise() {
  const nameInput = document.getElementById("customExerciseNameInput");
  const muscleSelect = document.getElementById("customExerciseMuscleSelect");
  const equipSelect = document.getElementById("customExerciseEquipmentSelect");
  const errorEl = document.getElementById("customExerciseError");

  const name = nameInput ? nameInput.value.trim() : "";
  const muscle = muscleSelect ? muscleSelect.value : "Chest";
  const equipment = equipSelect ? equipSelect.value : "Barbell";

  if (!name) {
    if (errorEl) {
      errorEl.textContent = "Exercise name is required.";
      errorEl.style.display = "block";
    }
    nameInput?.focus();
    return;
  }

  // Check duplicate (case-insensitive) in database and custom list
  const lowerName = name.toLowerCase();
  const dbMatch = WORKOUT_EXERCISES_DATABASE.some((e) => e.name.toLowerCase() === lowerName);
  const customList = getCustomExercises();
  const customMatch = customList.some((e) =>
    e.name.toLowerCase() === lowerName && (!currentEditingCustomExercise || e.id !== currentEditingCustomExercise.id)
  );

  if (dbMatch || customMatch) {
    if (errorEl) {
      errorEl.textContent = `An exercise named "${name}" already exists.`;
      errorEl.style.display = "block";
    }
    nameInput?.focus();
    return;
  }

  if (errorEl) errorEl.style.display = "none";

  if (currentEditingCustomExercise) {
    const idx = customList.findIndex((e) => e.id === currentEditingCustomExercise.id);
    if (idx >= 0) {
      customList[idx].name = name;
      customList[idx].muscle = muscle;
      customList[idx].equipment = equipment;
    }
  } else {
    customList.push({
      id: "cust_" + Date.now(),
      name: name,
      muscle: muscle,
      equipment: equipment,
      isCustom: true
    });
  }

  saveCustomExercises(customList);
  renderExerciseLibraryList();

  const modal = document.getElementById("workoutCustomExerciseModal");
  if (modal) modal.hidden = true;
}

function deleteCustomExercise(id) {
  let customList = getCustomExercises();
  const ex = customList.find((e) => e.id === id);
  if (!ex) return;
  if (confirm(`Delete custom exercise "${ex.name}"?`)) {
    customList = customList.filter((e) => e.id !== id);
    saveCustomExercises(customList);
    renderExerciseLibraryList();
    const detailModal = document.getElementById("workoutExerciseDetailModal");
    if (detailModal) detailModal.hidden = true;
  }
}

// 8. PRs Tab (Reading from workout_prs store, sorted by most recent)
function renderPRsList() {
  const prsList = document.getElementById("workoutPRsList");
  if (!prsList) return;
  prsList.innerHTML = "";

  const storedPrs = getCachedWorkoutPRs();
  const prUnit = getWorkoutWeightUnit();

  const prEntries = Object.entries(storedPrs)
    .map(([name, data]) => {
      const bestWeight = typeof data === "number" ? data : (data.bestWeight || 0);
      const best1RM = typeof data === "object" && data.best1RM ? data.best1RM : Math.round(bestWeight * (1 + 10 / 30) * 10) / 10;
      const date = typeof data === "object" && data.date ? data.date : "";
      const achievedAt = typeof data === "object" && data.achievedAt ? data.achievedAt : 0;
      return { name, bestWeight, best1RM, date, achievedAt };
    })
    .filter((pr) => pr.bestWeight > 0);

  // Sort by most recent
  prEntries.sort((a, b) => {
    if (a.achievedAt && b.achievedAt) return b.achievedAt - a.achievedAt;
    if (a.date && b.date) {
      const da = parseWorkoutDateSafely(a.date)?.getTime() || 0;
      const db = parseWorkoutDateSafely(b.date)?.getTime() || 0;
      if (da && db) return db - da;
    }
    return b.bestWeight - a.bestWeight;
  });

  if (prEntries.length === 0) {
    prsList.innerHTML = `
      <p style="color:var(--text-secondary); text-align:center; padding:1.5rem; font-size:0.875rem;">
        Finish a workout to set your first PR.
      </p>
    `;
    return;
  }

  const prFrag = document.createDocumentFragment();
  prEntries.forEach((pr) => {
    const div = document.createElement("div");
    div.className = "stat-card";
    div.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding: 12px 16px;";
    div.innerHTML = `
      <div>
        <strong style="color:var(--text); font-size:0.9375rem;">${escapeHtml(pr.name)}</strong>
        <small style="display:block; color:var(--text-secondary); font-size:0.75rem; margin-top:2px;">
          ${pr.best1RM > 0 ? `Est. 1RM: ${formatWorkoutWeightVal(pr.best1RM)} ${prUnit}` : ""}${pr.date ? (pr.best1RM > 0 ? ` • ${escapeHtml(pr.date)}` : escapeHtml(pr.date)) : ""}
        </small>
      </div>
      <div style="font-weight:700; color:var(--primary); font-size:1.125rem;">
        ${formatWorkoutWeightVal(pr.bestWeight)} ${prUnit}
      </div>
    `;
    prFrag.appendChild(div);
  });
  prsList.appendChild(prFrag);
}

// Attach All Workout Listeners (guarded against double binding)
let workoutListenersAttached = false;
const attachWorkoutListeners = () => {
  if (workoutListenersAttached) return;
  workoutListenersAttached = true;

  // Background/foreground sync, auto-save on hide, and midnight rollover detection
  const syncActiveTimersIfVisible = () => {
    const nowDayKey = getWorkoutISTYMD(Date.now());
    if (nowDayKey !== lastWorkoutRenderedDayKey) {
      bumpWorkoutRevision();
      renderWorkouts();
    }
    const activeScreen = document.getElementById("workoutActiveScreen");
    if (activeWorkout && activeScreen && activeScreen.style.display !== "none") {
      updateActiveTimerDisplay();
      syncRestTimerFromTimestamp();
    }
  };
  const handleWorkoutVisibility = () => {
    if (document.visibilityState === "hidden") {
      if (activeWorkout) autoSaveActiveWorkout();
      return;
    }
    syncActiveTimersIfVisible();
  };
  document.addEventListener("visibilitychange", handleWorkoutVisibility);
  window.addEventListener("focus", syncActiveTimersIfVisible);
  window.addEventListener("pagehide", () => {
    if (activeWorkout) autoSaveActiveWorkout();
    clearInterval(activeWorkoutTimerInterval);
    clearInterval(restTimerInterval);
    clearTimeout(restTimerHideTimeout);
  });

  // 1. "+ Start Workout" Button on Dashboard
  document.getElementById("btnStartWorkout")?.addEventListener("click", () => {
    const startSheet = document.getElementById("workoutStartBottomSheet");
    if (startSheet) startSheet.hidden = false;
  });

  // 2. Start Workout Bottom Sheet Split Options
  document.querySelectorAll(".workout-split-option").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const splitType = e.currentTarget.getAttribute("data-split");
      const startSheet = document.getElementById("workoutStartBottomSheet");
      if (startSheet) startSheet.hidden = true;
      startNewActiveWorkout(splitType);
    });
  });

  // Close Start Sheet
  document.getElementById("btnCloseStartSheet")?.addEventListener("click", () => {
    const startSheet = document.getElementById("workoutStartBottomSheet");
    if (startSheet) startSheet.hidden = true;
  });

  // 2b. In-Progress Workout Choice Modal ("Resume current workout or start new?")
  document.getElementById("btnChoiceResumeWorkout")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutInProgressChoiceModal");
    if (modal) modal.hidden = true;
    pendingStartWorkoutSplitKey = null;
    if (getExistingInProgressWorkout()) {
      openActiveWorkoutScreen();
    }
  });
  document.getElementById("btnChoiceStartNewWorkout")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutInProgressChoiceModal");
    if (modal) modal.hidden = true;
    const keyToStart = pendingStartWorkoutSplitKey;
    pendingStartWorkoutSplitKey = null;
    startNewActiveWorkout(keyToStart, { forceNew: true });
  });
  document.getElementById("btnChoiceCancelWorkout")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutInProgressChoiceModal");
    if (modal) modal.hidden = true;
    pendingStartWorkoutSplitKey = null;
  });

  // Migrate any legacy workout entries & recalculate stale calories/volume on startup
  if (Array.isArray(premiumWorkoutData) && premiumWorkoutData.length > 0) {
    recalculateAll();
  }

  // 3. Resume & Discard Workout Banner Buttons
  document.getElementById("btnResumeActiveWorkout")?.addEventListener("click", () => {
    if (activeWorkout) {
      openActiveWorkoutScreen();
    }
  });

  document.getElementById("btnDiscardResumeWorkout")?.addEventListener("click", () => {
    if (confirm("Are you sure you want to discard the active workout?")) {
      workoutSafeRemove("workout_active");
      activeWorkout = null;
      renderWorkouts();
    }
  });

  // 4. Active Workout Topbar Back Button -> Confirm Discard Dialog
  document.getElementById("btnActiveBack")?.addEventListener("click", () => {
    const discardModal = document.getElementById("workoutDiscardModal");
    if (discardModal) discardModal.hidden = false;
  });

  // Confirm Discard Actions
  document.getElementById("btnConfirmDiscardWorkout")?.addEventListener("click", () => {
    const discardModal = document.getElementById("workoutDiscardModal");
    if (discardModal) discardModal.hidden = true;
    workoutSafeRemove("workout_active");
    activeWorkout = null;
    closeActiveWorkoutScreen();
    renderWorkouts();
  });

  document.getElementById("btnKeepWorkout")?.addEventListener("click", () => {
    const discardModal = document.getElementById("workoutDiscardModal");
    if (discardModal) discardModal.hidden = true;
    closeActiveWorkoutScreen();
    renderWorkouts();
  });

  // 5. Active Workout Topbar Red Finish Button
  document.getElementById("btnActiveFinish")?.addEventListener("click", handleFinishWorkoutClick);

  // Unchecked sets confirm actions
  document.getElementById("btnCancelFinish")?.addEventListener("click", () => {
    const confirmModal = document.getElementById("workoutFinishConfirmModal");
    if (confirmModal) confirmModal.hidden = true;
  });

  document.getElementById("btnProceedFinish")?.addEventListener("click", proceedWithFinishWorkout);

  // 6. Summary Done Button
  document.getElementById("btnSummaryDone")?.addEventListener("click", () => {
    const summaryModal = document.getElementById("workoutSummaryModal");
    if (summaryModal) summaryModal.hidden = true;
    renderWorkouts();
  });

  // 7. Active Workout "+ Add Exercise" Button
  document.getElementById("btnActiveAddExercise")?.addEventListener("click", () => {
    openExercisePicker("add");
  });

  // Exercise Picker Close
  document.getElementById("btnCloseExercisePicker")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutExercisePickerModal");
    if (modal) modal.hidden = true;
  });

  // Exercise Picker Search
  const searchInput = document.getElementById("workoutExerciseSearch");
  searchInput?.addEventListener("input", (e) => {
    const activeChip = document.querySelector("#workoutPickerChips .workout-chip.active");
    const muscle = activeChip ? activeChip.getAttribute("data-muscle") : "all";
    renderExercisePickerList(e.target.value, muscle);
  });

  // Exercise Picker Muscle Chips
  document.querySelectorAll("#workoutPickerChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutPickerChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      const muscle = e.currentTarget.getAttribute("data-muscle") || "all";
      const query = document.getElementById("workoutExerciseSearch")?.value || "";
      renderExercisePickerList(query, muscle);
    });
  });

  // Custom Exercise Add Button in Picker
  document.getElementById("btnAddCustomExerciseBtn")?.addEventListener("click", () => {
    const customName = document.getElementById("customExerciseSearchTerm")?.textContent || "";
    if (customName.trim()) {
      const activeChip = document.querySelector("#workoutPickerChips .workout-chip.active");
      const muscle = (activeChip && activeChip.getAttribute("data-muscle") !== "all")
        ? activeChip.getAttribute("data-muscle")
        : "Other";
      selectExerciseFromPicker(customName.trim(), muscle);
    }
  });

  // 8. Rest Timer Floating Bar Buttons
  document.getElementById("btnRestMinus15")?.addEventListener("click", () => {
    restTimerEndTime = Math.max(Date.now(), (restTimerEndTime || (Date.now() + restTimeRemaining * 1000)) - 15000);
    restTimeRemaining = Math.max(0, Math.ceil((restTimerEndTime - Date.now()) / 1000));
    if (activeWorkout) {
      if (restTimeRemaining > 0) activeWorkout.restTimerEndTime = restTimerEndTime;
      else delete activeWorkout.restTimerEndTime;
      autoSaveActiveWorkout();
    }
    updateRestCountdownDisplay();
    if (restTimeRemaining <= 0) {
      clearInterval(restTimerInterval);
      restTimerInterval = null;
      restTimerEndTime = 0;
      onRestTimerComplete();
    }
  });

  document.getElementById("btnRestPlus15")?.addEventListener("click", () => {
    clearTimeout(restTimerHideTimeout);
    restTimerHideTimeout = null;
    restTimerEndTime = (restTimerEndTime || (Date.now() + restTimeRemaining * 1000)) + 15000;
    restTimeRemaining = Math.max(0, Math.ceil((restTimerEndTime - Date.now()) / 1000));
    if (activeWorkout) {
      activeWorkout.restTimerEndTime = restTimerEndTime;
      autoSaveActiveWorkout();
    }
    updateRestCountdownDisplay();
    if (!restTimerInterval) {
      restTimerInterval = setInterval(syncRestTimerFromTimestamp, 500);
    }
  });

  document.getElementById("btnRestSkip")?.addEventListener("click", () => {
    clearInterval(restTimerInterval);
    restTimerInterval = null;
    clearTimeout(restTimerHideTimeout);
    restTimerHideTimeout = null;
    restTimerEndTime = 0;
    restTimeRemaining = 0;
    if (activeWorkout && activeWorkout.restTimerEndTime) {
      delete activeWorkout.restTimerEndTime;
      autoSaveActiveWorkout();
    }
    const restBar = document.getElementById("workoutRestTimerBar");
    if (restBar) restBar.style.display = "none";
  });

  // 9. Upgraded Body Metrics Save & Danger Zone Reset
  document.getElementById("btnSaveBodyMetrics")?.addEventListener("click", saveBodyMetricsFromInputs);
  document.getElementById("btnResetWorkoutData")?.addEventListener("click", openDangerResetModal);

  // 9b. Analytics Tabs Switching
  document.getElementById("tabBtnAnalyticsStats")?.addEventListener("click", () => switchWorkoutAnalyticsTab("stats"));
  document.getElementById("tabBtnAnalyticsHistory")?.addEventListener("click", () => switchWorkoutAnalyticsTab("history"));
  document.getElementById("tabBtnAnalyticsBody")?.addEventListener("click", () => switchWorkoutAnalyticsTab("body"));

  // 9c. Exercise Progress Controls
  document.getElementById("workoutProgressExerciseSelect")?.addEventListener("change", (e) => {
    exerciseProgressSelected = e.target.value;
    renderExerciseProgressSection();
  });

  document.querySelectorAll("#workoutProgressMetricChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutProgressMetricChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      exerciseProgressMetric = e.currentTarget.getAttribute("data-metric") || "topWeight";
      renderExerciseProgressSection();
    });
  });

  document.querySelectorAll("#workoutProgressRangeChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutProgressRangeChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      exerciseProgressRange = e.currentTarget.getAttribute("data-range") || "3M";
      renderExerciseProgressSection();
    });
  });

  // 9d. Muscle Split Timeframe Chips
  document.querySelectorAll("#workoutMuscleSplitTimeChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutMuscleSplitTimeChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      muscleSplitTimeframe = e.currentTarget.getAttribute("data-timeframe") || "week";
      renderMuscleSplitSection();
    });
  });

  // 9e. History Calendar Navigation & Clear Filter
  document.getElementById("btnCalPrevMonth")?.addEventListener("click", () => {
    if (calendarCurrentMonth === 0) {
      calendarCurrentMonth = 11;
      calendarCurrentYear--;
    } else {
      calendarCurrentMonth--;
    }
    calendarSelectedDate = null;
    renderWorkoutHistoryTab();
  });

  document.getElementById("btnCalNextMonth")?.addEventListener("click", () => {
    if (calendarCurrentMonth === 11) {
      calendarCurrentMonth = 0;
      calendarCurrentYear++;
    } else {
      calendarCurrentMonth++;
    }
    calendarSelectedDate = null;
    renderWorkoutHistoryTab();
  });

  document.getElementById("btnClearCalFilter")?.addEventListener("click", () => {
    calendarSelectedDate = null;
    renderWorkoutHistoryTab();
  });

  // 9f. History Detail Modal Actions
  document.getElementById("btnCloseHistoryDetailModal")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutHistoryDetailModal");
    if (modal) modal.hidden = true;
  });

  document.getElementById("btnCancelHistoryEdit")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutHistoryDetailModal");
    if (modal) modal.hidden = true;
  });

  document.getElementById("btnSaveHistoryWorkoutEdit")?.addEventListener("click", saveHistoryWorkoutEdit);
  document.getElementById("btnDeleteHistoryWorkout")?.addEventListener("click", deleteHistoryWorkout);

  // 9g. Weight Trend Range Chips & Modals
  document.querySelectorAll("#workoutWeightRangeChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutWeightRangeChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      weightTrendRange = e.currentTarget.getAttribute("data-range") || "3M";
      renderBodyWeightChart();
    });
  });

  document.getElementById("btnOpenAddWeightModal")?.addEventListener("click", openLogWeightModal);
  document.getElementById("btnCloseLogWeightModal")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutLogWeightModal");
    if (modal) modal.hidden = true;
  });
  document.getElementById("btnCancelLogWeight")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutLogWeightModal");
    if (modal) modal.hidden = true;
  });
  document.getElementById("btnSaveLogWeight")?.addEventListener("click", saveLogWeightEntry);

  // 9h. Measurements Modals & Graph Chips
  document.getElementById("btnOpenLogMeasurementsModal")?.addEventListener("click", openLogMeasurementsModal);
  document.getElementById("btnCloseMeasurementsModal")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutMeasurementsModal");
    if (modal) modal.hidden = true;
  });
  document.getElementById("btnCancelMeasurements")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutMeasurementsModal");
    if (modal) modal.hidden = true;
  });
  document.getElementById("btnSaveMeasurements")?.addEventListener("click", saveMeasurementsEntry);

  document.querySelectorAll("#workoutMeasurementTypeChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutMeasurementTypeChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      measurementGraphType = e.currentTarget.getAttribute("data-type") || "chest";
      renderMeasurementChart();
    });
  });

  // 9i. Strong Danger Zone Confirm Modal
  const resetInput = document.getElementById("resetConfirmTextInput");
  resetInput?.addEventListener("input", (e) => {
    const btn = document.getElementById("btnConfirmDangerReset");
    if (btn) {
      btn.disabled = e.target.value.trim() !== "RESET";
    }
  });

  document.getElementById("btnCancelDangerReset")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutResetDangerModal");
    if (modal) modal.hidden = true;
  });

  document.getElementById("btnConfirmDangerReset")?.addEventListener("click", executeDangerReset);

  // 9j. Re-render Analytics on View Switch (click or swipe)
  document.querySelectorAll('[data-view="workout-analytics"]').forEach((el) => {
    el.addEventListener("click", () => {
      renderWorkoutAnalytics();
    });
  });
  const analyticsViewNode = document.getElementById("view-workout-analytics");
  if (analyticsViewNode && typeof MutationObserver !== "undefined") {
    const analyticsVisObserver = new MutationObserver(() => {
      if (
        analyticsViewNode.classList.contains("active") &&
        analyticsViewNode.style.display !== "none" &&
        workoutAnalyticsDirty[currentAnalyticsTab]
      ) {
        renderWorkoutAnalytics();
      }
    });
    analyticsVisObserver.observe(analyticsViewNode, { attributes: true, attributeFilter: ["class", "style"] });
  }

  // 10. Prevent touch swipe tab-switching while interacting with Active Workout
  const activeScreenEl = document.getElementById("workoutActiveScreen");
  if (activeScreenEl) {
    activeScreenEl.addEventListener("touchstart", (e) => {
      e.stopPropagation();
    }, { passive: true });
  }

  // 11. Routines & PRs Tabs Switching
  document.getElementById("tabBtnWorkoutRoutines")?.addEventListener("click", () => switchWorkoutTab("routines"));
  document.getElementById("tabBtnWorkoutExercises")?.addEventListener("click", () => switchWorkoutTab("exercises"));
  document.getElementById("tabBtnWorkoutPRs")?.addEventListener("click", () => switchWorkoutTab("prs"));

  // 12. Routine Management Listeners
  document.getElementById("btnCreateNewRoutine")?.addEventListener("click", () => openRoutineEditor(null));
  document.getElementById("btnCloseRoutineEditor")?.addEventListener("click", () => {
    const modal = document.getElementById("workoutRoutineEditorModal");
    if (modal) modal.hidden = true;
  });
  document.getElementById("btnRoutineAddExercise")?.addEventListener("click", () => openExercisePicker("routine"));
  document.getElementById("btnSaveRoutine")?.addEventListener("click", saveCurrentRoutine);
  document.getElementById("btnRoutineStartNow")?.addEventListener("click", startFromRoutineEditor);
  document.getElementById("btnDeleteRoutine")?.addEventListener("click", deleteCurrentRoutine);

  document.querySelectorAll("#routineEditorDayChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      e.currentTarget.classList.toggle("active");
    });
  });

  // 13. Exercise Library Search & Filter Chips
  const librarySearch = document.getElementById("workoutLibrarySearch");
  librarySearch?.addEventListener("input", renderExerciseLibraryList);

  document.querySelectorAll("#workoutLibraryMuscleChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutLibraryMuscleChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      renderExerciseLibraryList();
    });
  });

  document.querySelectorAll("#workoutLibraryEquipmentChips .workout-chip").forEach((chip) => {
    chip.addEventListener("click", (e) => {
      document.querySelectorAll("#workoutLibraryEquipmentChips .workout-chip").forEach((c) => c.classList.remove("active"));
      e.currentTarget.classList.add("active");
      renderExerciseLibraryList();
    });
  });

  // 14. Custom Exercise Modal
  document.getElementById("btnOpenCustomExerciseModal")?.addEventListener("click", () => openCustomExerciseModal(null));
  document.getElementById("btnCloseCustomExerciseModal")?.addEventListener("click", () => {
    const m = document.getElementById("workoutCustomExerciseModal");
    if (m) m.hidden = true;
  });
  document.getElementById("btnCancelCustomExercise")?.addEventListener("click", () => {
    const m = document.getElementById("workoutCustomExerciseModal");
    if (m) m.hidden = true;
  });
  document.getElementById("btnSaveCustomExercise")?.addEventListener("click", saveCustomExercise);

  // 15. Exercise Detail Sheet
  document.getElementById("btnCloseExerciseDetail")?.addEventListener("click", () => {
    const m = document.getElementById("workoutExerciseDetailModal");
    if (m) m.hidden = true;
  });
};

document.addEventListener("DOMContentLoaded", attachWorkoutListeners);
if (
  document.readyState === "complete" ||
  document.readyState === "interactive"
) {
  setTimeout(attachWorkoutListeners, 100);
}

// --- SLEEP TRACKER ---
const renderSleep = (function initSleepTrackerUI() {
  const E = window.SleepEngine;
  if (!E) {
    console.error("SleepEngine not loaded.");
    return function noop() {};
  }

  const HERO_RING_R = 92;
  const HERO_RING_C = 2 * Math.PI * HERO_RING_R;
  const SCORE_RING_R = 46;
  const SCORE_RING_C = 2 * Math.PI * SCORE_RING_R;

  let logFilter = "7"; // "7" | "30" | "all"
  let statsPeriod = "week"; // "day" | "week" | "month"
  let statsMetric = "duration"; // "duration" | "score"
  let statsAnchorKey = E.getLocalDateKey(new Date());
  const nowInit = new Date();
  let calYear = nowInit.getFullYear();
  let calMonth = nowInit.getMonth();
  let selectedCalDateKey = null;
  let lastSavedLiveRecord = null;
  let liveTimerId = null;

  function scoreStrokeColor(metaKey) {
    if (metaKey === "excellent") return "var(--success)";
    if (metaKey === "good") return "var(--streak)";
    if (metaKey === "fair") return "var(--warning)";
    if (metaKey === "poor") return "var(--danger)";
    return "var(--border)";
  }

  function setRingProgress(circleEl, circumference, ratio) {
    if (!circleEl) return;
    const clamped = Number.isFinite(ratio) ? Math.max(0, Math.min(1, ratio)) : 0;
    circleEl.style.strokeDasharray = String(circumference);
    circleEl.style.strokeDashoffset = String(circumference * (1 - clamped));
  }

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ===== Live Session Timer Lifecycle (cleaned up when leaving Dash or hiding tab) =====

  function isSleepDashVisible() {
    if (document.hidden) return false;
    if (document.body.getAttribute("data-active-module") !== "sleep") return false;
    const dash = document.getElementById("view-sleep-dashboard");
    return Boolean(dash && dash.classList.contains("active"));
  }

  function stopLiveTimer() {
    if (liveTimerId !== null) {
      clearInterval(liveTimerId);
      liveTimerId = null;
    }
  }

  function updateLiveSessionTick() {
    const session = E.getActiveSession();
    if (!session) {
      stopLiveTimer();
      return;
    }
    const elapsedMs = Math.max(0, Date.now() - session.startTs);
    const elapsedHours = elapsedMs / 3600000;

    const elapsedEl = document.getElementById("sleepLiveElapsed");
    const heroDurEl = document.getElementById("sleepHeroDuration");
    const heroProg = document.getElementById("sleepHeroProgress");
    const heroSvg = document.getElementById("sleepHeroSvg");

    if (elapsedEl) elapsedEl.textContent = E.formatElapsedHMS(elapsedMs);
    if (heroDurEl) heroDurEl.textContent = E.formatDurationHM(elapsedHours);
    setRingProgress(heroProg, HERO_RING_C, elapsedHours / E.GOAL_HOURS);
    if (heroSvg) {
      heroSvg.setAttribute(
        "aria-label",
        `Active sleep session: ${E.formatDurationHM(elapsedHours)} elapsed of 8 hour goal`
      );
    }
  }

  function syncLiveTimer() {
    const session = E.getActiveSession();
    if (session && isSleepDashVisible()) {
      updateLiveSessionTick();
      if (liveTimerId === null) {
        liveTimerId = window.setInterval(updateLiveSessionTick, 1000);
      }
    } else {
      stopLiveTimer();
    }
  }

  // ===== Native Dialogs =====

  function openSleepConfirmDialog({
    title,
    message,
    confirmLabel = "Confirm",
    confirmClass = "btn--danger",
  }) {
    const dialog = document.getElementById("sleepConfirmDialog");
    const titleEl = document.getElementById("sleepConfirmTitle");
    const msgEl = document.getElementById("sleepConfirmMessage");
    const okBtn = document.getElementById("btnSleepConfirmOk");
    const cancelBtn = document.getElementById("btnSleepConfirmCancel");

    if (!dialog || typeof dialog.showModal !== "function") {
      return Promise.resolve(window.confirm(message ? `${title}\n${message}` : title));
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) {
      msgEl.textContent = message || "";
      msgEl.hidden = !message;
    }
    if (okBtn) {
      okBtn.textContent = confirmLabel;
      okBtn.className = `btn ${confirmClass} sleep-action-btn`;
    }

    return new Promise((resolve) => {
      const onClose = () => {
        const accepted = dialog.returnValue === "confirm";
        dialog.returnValue = "";
        dialog.removeEventListener("close", onClose);
        resolve(accepted);
      };
      dialog.returnValue = "";
      dialog.addEventListener("close", onClose);
      dialog.showModal();
      cancelBtn?.focus();
    });
  }

  function openManualDialog(prefill) {
    const dialog = document.getElementById("sleepManualDialog");
    const dateInput = document.getElementById("sleepManualDate");
    const bedInput = document.getElementById("sleepBedtime");
    const wakeInput = document.getElementById("sleepWakeTime");
    const previewEl = document.getElementById("sleepManualPreview");
    if (!dialog || !dateInput || !bedInput || !wakeInput) return;

    if (prefill) {
      dateInput.value = prefill.date || E.getLocalDateKey(new Date());
      bedInput.value = prefill.bedtime || "";
      wakeInput.value = prefill.waketime || "";
    } else {
      dateInput.value = E.getLocalDateKey(new Date());
      bedInput.value = "";
      wakeInput.value = "";
    }
    if (previewEl) previewEl.textContent = "";
    updateManualPreview();

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
      bedInput.focus();
    }
  }

  function updateManualPreview() {
    const dateVal = document.getElementById("sleepManualDate")?.value;
    const bedVal = document.getElementById("sleepBedtime")?.value;
    const wakeVal = document.getElementById("sleepWakeTime")?.value;
    const previewEl = document.getElementById("sleepManualPreview");
    if (!previewEl) return;

    if (!bedVal || !wakeVal) {
      previewEl.textContent = "";
      return;
    }
    const timing = E.computeSleepTiming(bedVal, wakeVal, dateVal || E.getLocalDateKey(new Date()));
    if (!timing) {
      previewEl.textContent = "";
      return;
    }
    const warn = E.isUnusualDuration(timing.duration) ? " (unusual duration)" : "";
    previewEl.textContent = `Calculated duration: ${E.formatDurationHM(timing.duration)}${warn}`;
  }

  function openEditDialog(recordId) {
    const record = E.getRecordById(recordId);
    if (!record) return;
    const dialog = document.getElementById("sleepEditDialog");
    const idInput = document.getElementById("sleepEditRecordId");
    const dateInput = document.getElementById("sleepEditDate");
    const bedInput = document.getElementById("sleepEditBedtime");
    const wakeInput = document.getElementById("sleepEditWakeTime");
    if (!dialog || !idInput || !dateInput || !bedInput || !wakeInput) return;

    idInput.value = String(record.id);
    dateInput.value = record.wakeDate || E.getLocalDateKey(new Date());
    bedInput.value = E.parseTimeHHMM(record.bedtime)?.normalized || "";
    wakeInput.value = E.parseTimeHHMM(record.waketime)?.normalized || "";

    if (typeof dialog.showModal === "function") {
      dialog.showModal();
      bedInput.focus();
    }
  }

  // ===== 1. Render DASH Tab =====

  function renderDash(records, sortedDesc) {
    const session = E.getActiveSession();
    const last = sortedDesc.length > 0 ? sortedDesc[0] : null;

    // Result card (shown after Wake Up)
    const resultCard = document.getElementById("sleepResultCard");
    if (resultCard) {
      if (lastSavedLiveRecord && !session) {
        const fresh = E.getRecordById(lastSavedLiveRecord.id) || lastSavedLiveRecord;
        const meta = E.getScoreMeta(fresh.score);
        resultCard.hidden = false;
        const titleEl = document.getElementById("sleepResultTitle");
        const durEl = document.getElementById("sleepResultDuration");
        const timesEl = document.getElementById("sleepResultTimes");
        const badgeEl = document.getElementById("sleepResultScoreBadge");
        const numEl = document.getElementById("sleepResultScoreNum");
        const lblEl = document.getElementById("sleepResultScoreLabel");
        if (titleEl) titleEl.textContent = `Logged · ${E.formatRowDate(fresh.wakeDate)}`;
        if (durEl) durEl.textContent = E.formatDurationHM(fresh.duration);
        if (timesEl) timesEl.textContent = `${fresh.bedtime || "--:--"} – ${fresh.waketime || "--:--"}`;
        if (badgeEl) badgeEl.className = `sleep-log-row__score-box ${meta.cls}`;
        if (numEl) numEl.textContent = Number.isFinite(fresh.score) ? String(fresh.score) : "--";
        if (lblEl) lblEl.textContent = meta.label;
      } else {
        resultCard.hidden = true;
      }
    }

    // Hero Ring & Live State
    const heroProg = document.getElementById("sleepHeroProgress");
    const heroSvg = document.getElementById("sleepHeroSvg");
    const heroLabel = document.getElementById("sleepHeroLabel");
    const heroDur = document.getElementById("sleepHeroDuration");
    const heroSub = document.getElementById("sleepHeroSub");
    const heroBed = document.getElementById("sleepHeroBedtime");
    const heroWake = document.getElementById("sleepHeroWaketime");
    const liveBanner = document.getElementById("sleepLiveBanner");
    const liveSince = document.getElementById("sleepLiveSince");
    const emptyState = document.getElementById("sleepEmptyState");
    const ctaBtn = document.getElementById("btnSleepNow");
    const cancelBtn = document.getElementById("btnSleepCancelSession");

    if (session) {
      const startTimeStr = E.formatTimeFromTs(session.startTs);
      const elapsedMs = Math.max(0, Date.now() - session.startTs);
      const elapsedHours = elapsedMs / 3600000;

      if (heroLabel) heroLabel.textContent = "Sleep Duration";
      if (heroDur) heroDur.textContent = E.formatDurationHM(elapsedHours);
      if (heroSub) heroSub.textContent = `Sleeping since ${startTimeStr}`;
      setRingProgress(heroProg, HERO_RING_C, elapsedHours / E.GOAL_HOURS);
      if (heroSvg) {
        heroSvg.setAttribute(
          "aria-label",
          `Active sleep session since ${startTimeStr}, ${E.formatDurationHM(elapsedHours)} elapsed`
        );
      }

      if (liveBanner) liveBanner.hidden = false;
      if (liveSince) liveSince.textContent = `Sleeping since ${startTimeStr}`;
      const liveElapsed = document.getElementById("sleepLiveElapsed");
      if (liveElapsed) liveElapsed.textContent = E.formatElapsedHMS(elapsedMs);
      if (emptyState) emptyState.hidden = true;

      if (heroBed) heroBed.textContent = startTimeStr;
      if (heroWake) heroWake.textContent = "In progress";

      if (ctaBtn) {
        ctaBtn.textContent = "Wake Up";
        ctaBtn.classList.add("sleep-primary-cta--active");
      }
      if (cancelBtn) cancelBtn.hidden = false;
    } else if (last) {
      const safeDur = Number.isFinite(last.duration) ? last.duration : 0;
      const bedNorm = E.parseTimeHHMM(last.bedtime)?.normalized || "--:--";
      const wakeNorm = E.parseTimeHHMM(last.waketime)?.normalized || "--:--";

      if (heroLabel) heroLabel.textContent = "Sleep Duration";
      if (heroDur) heroDur.textContent = E.formatDurationHM(safeDur);
      if (heroSub) heroSub.textContent = `Goal: ${E.GOAL_HOURS}h · ${E.formatRowDate(last.wakeDate)}`;
      setRingProgress(heroProg, HERO_RING_C, safeDur / E.GOAL_HOURS);
      if (heroSvg) {
        heroSvg.setAttribute(
          "aria-label",
          `Last night sleep duration: ${E.formatDurationHM(safeDur)} of 8 hour goal`
        );
      }

      if (liveBanner) liveBanner.hidden = true;
      if (emptyState) emptyState.hidden = true;
      if (heroBed) heroBed.textContent = bedNorm;
      if (heroWake) heroWake.textContent = wakeNorm;

      if (ctaBtn) {
        ctaBtn.textContent = "Sleep Now";
        ctaBtn.classList.remove("sleep-primary-cta--active");
      }
      if (cancelBtn) cancelBtn.hidden = true;
    } else {
      if (heroLabel) heroLabel.textContent = "Sleep Duration";
      if (heroDur) heroDur.textContent = "--";
      if (heroSub) heroSub.textContent = `Goal: ${E.GOAL_HOURS}h`;
      setRingProgress(heroProg, HERO_RING_C, 0);
      if (heroSvg) heroSvg.setAttribute("aria-label", "No sleep logged yet");

      if (liveBanner) liveBanner.hidden = true;
      if (emptyState) emptyState.hidden = false;
      if (heroBed) heroBed.textContent = "--:--";
      if (heroWake) heroWake.textContent = "--:--";

      if (ctaBtn) {
        ctaBtn.textContent = "Sleep Now";
        ctaBtn.classList.remove("sleep-primary-cta--active");
      }
      if (cancelBtn) cancelBtn.hidden = true;
    }

    // Sleep Score Card
    const scoreProg = document.getElementById("sleepDashScoreProgress");
    const scoreSvg = document.getElementById("sleepDashScoreSvg");
    const scoreVal = document.getElementById("sleepDashScoreVal");
    const scoreLbl = document.getElementById("sleepDashScoreLabel");
    const scoreNote = document.getElementById("sleepDashScoreNote");

    if (last && Number.isFinite(last.score)) {
      const meta = E.getScoreMeta(last.score);
      setRingProgress(scoreProg, SCORE_RING_C, last.score / 100);
      if (scoreProg) scoreProg.style.stroke = scoreStrokeColor(meta.key);
      if (scoreVal) scoreVal.textContent = String(last.score);
      if (scoreLbl) {
        scoreLbl.textContent = meta.label;
        scoreLbl.className = `sleep-score-badge ${meta.cls}`;
      }
      if (scoreNote) {
        scoreNote.textContent = `Last logged night (${E.formatRowDate(last.wakeDate)}): ${E.formatDurationHM(last.duration)}`;
      }
      if (scoreSvg) {
        scoreSvg.setAttribute("aria-label", `Sleep score ${last.score} out of 100, ${meta.label}`);
      }
    } else {
      setRingProgress(scoreProg, SCORE_RING_C, 0);
      if (scoreProg) scoreProg.style.stroke = "var(--border)";
      if (scoreVal) scoreVal.textContent = "--";
      if (scoreLbl) {
        scoreLbl.textContent = "No data yet";
        scoreLbl.className = "sleep-score-badge";
      }
      if (scoreNote) {
        scoreNote.textContent = "Based on duration vs. 8h goal and bedtime consistency.";
      }
      if (scoreSvg) scoreSvg.setAttribute("aria-label", "No sleep score yet");
    }

    // 3 Mini Cards (7 days)
    const weekly = E.computeWeeklyStats(records);
    const miniAvg = document.getElementById("sleepMiniAvgDur");
    const miniDebt = document.getElementById("sleepMiniDebt");
    const miniDebtSub = document.getElementById("sleepMiniDebtSub");
    const miniCons = document.getElementById("sleepMiniConsistency");
    const miniConsSub = document.getElementById("sleepMiniConsistencySub");

    if (miniAvg) {
      miniAvg.textContent =
        weekly.avgDuration !== null ? E.formatDurationHM(weekly.avgDuration) : "--";
    }

    if (miniDebt) {
      miniDebt.classList.remove("sleep-text--debt", "sleep-text--surplus");
      if (weekly.debtHours === null) {
        miniDebt.textContent = "--";
        if (miniDebtSub) miniDebtSub.textContent = "7 days";
      } else if (weekly.debtHours > 0.05) {
        miniDebt.textContent = `${E.formatDurationCompact(weekly.debtHours)} debt`;
        miniDebt.classList.add("sleep-text--debt");
        if (miniDebtSub) miniDebtSub.textContent = `${weekly.loggedDays}d logged`;
      } else if (weekly.debtHours < -0.05) {
        miniDebt.textContent = `${E.formatDurationCompact(Math.abs(weekly.debtHours))} surplus`;
        miniDebt.classList.add("sleep-text--surplus");
        if (miniDebtSub) miniDebtSub.textContent = `${weekly.loggedDays}d logged`;
      } else {
        miniDebt.textContent = "0m surplus";
        miniDebt.classList.add("sleep-text--surplus");
        if (miniDebtSub) miniDebtSub.textContent = `${weekly.loggedDays}d logged`;
      }
    }

    if (miniCons) {
      if (weekly.consistency.hasEnoughData) {
        miniCons.textContent = `${weekly.consistency.percentage}%`;
        if (miniConsSub) miniConsSub.textContent = "7 days";
      } else {
        miniCons.textContent = "--";
        if (miniConsSub) miniConsSub.textContent = "Need 3+ nights";
      }
    }

    syncLiveTimer();
  }

  // ===== 2. Render LOG Tab (Sleep Journal) =====

  function renderJournal(sortedDesc) {
    document.querySelectorAll("#sleepLogFilters .sleep-filter-chip").forEach((chip) => {
      const isActive = chip.getAttribute("data-sleep-range") === logFilter;
      chip.classList.toggle("active", isActive);
      chip.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    const listEl = document.getElementById("sleepRecordsList");
    if (!listEl) return;

    let filtered = sortedDesc;
    if (logFilter === "7" || logFilter === "30") {
      const allowedKeys = new Set(E.getLastNDaysKeys(parseInt(logFilter, 10)));
      filtered = sortedDesc.filter((r) => allowedKeys.has(r.wakeDate));
    }

    if (filtered.length === 0) {
      listEl.innerHTML =
        '<p class="sleep-empty-state">No sleep records in this period.</p>';
      return;
    }

    const groups = new Map();
    filtered.forEach((rec) => {
      const key = rec.wakeDate || "unknown";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(rec);
    });

    const parts = [];
    groups.forEach((recs, dateKey) => {
      parts.push('<div class="sleep-date-group">');
      parts.push(`<div class="sleep-date-group__header">${escapeHtml(E.formatGroupDate(dateKey))}</div>`);

      recs.forEach((s) => {
        const safeDur = Number.isFinite(s.duration) ? s.duration : 0;
        const safeScore = Number.isFinite(s.score) ? s.score : 0;
        const scoreMeta = E.getScoreMeta(safeScore);
        const parsedBed = E.parseTimeHHMM(s.bedtime);
        const parsedWake = E.parseTimeHHMM(s.waketime);
        const timeRange =
          parsedBed && parsedWake
            ? `${parsedBed.normalized} – ${parsedWake.normalized}`
            : "Invalid time";
        const durLabel = E.formatDurationHM(safeDur);

        let durColor = "var(--warning)";
        if (safeDur >= 7 && safeDur <= 9) durColor = "var(--success)";
        else if (safeDur < 6 || safeDur > 11) durColor = "var(--danger)";

        const safeId = escapeHtml(String(s.id));
        const rowDate = escapeHtml(E.formatRowDate(s.wakeDate));

        parts.push(`
          <div class="stat-card sleep-log-row${s.needsReview ? " sleep-log-row--review" : ""}" data-sleep-id="${safeId}">
            <button
              type="button"
              class="sleep-log-row__body"
              data-sleep-action="edit"
              data-sleep-id="${safeId}"
              aria-label="Edit sleep record for ${rowDate}, ${escapeHtml(durLabel)}"
            >
              <div class="sleep-log-row__info">
                <div class="sleep-log-row__date-line">
                  <strong class="sleep-log-row__date">${rowDate}</strong>
                  ${s.needsReview ? '<span class="sleep-review-badge">Check this</span>' : ""}
                </div>
                <small class="sleep-log-row__meta" style="color:${durColor};">
                  ${escapeHtml(durLabel)}
                  <span class="sleep-log-row__times">· ${escapeHtml(timeRange)}</span>
                </small>
              </div>
              <div class="sleep-log-row__score-box ${scoreMeta.cls}">
                <span class="sleep-log-row__score-num">${safeScore}</span>
                <span class="sleep-log-row__score-label">${escapeHtml(scoreMeta.label)}</span>
              </div>
            </button>
            <button
              type="button"
              class="sleep-delete-btn"
              data-sleep-action="delete"
              data-sleep-id="${safeId}"
              aria-label="Delete sleep record for ${rowDate}"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <polyline points="3 6 5 6 21 6"></polyline>
                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
                <path d="M10 11v6"></path>
                <path d="M14 11v6"></path>
                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
              </svg>
            </button>
          </div>
        `);
      });

      parts.push("</div>");
    });

    listEl.innerHTML = parts.join("");
  }

  // ===== 3. Render STATS Tab =====

  function renderBarChart(periodData) {
    const chartEl = document.getElementById("sleepBarChart");
    const titleEl = document.getElementById("sleepBarChartTitle");
    if (!chartEl) return;

    const isScore = statsMetric === "score";
    if (titleEl) {
      titleEl.textContent = isScore ? "Sleep Score" : "Sleep Duration";
    }

    const buckets = periodData.buckets || [];
    const values = buckets.map((b) => (b.hasData ? (isScore ? b.score : b.duration) : 0));
    const maxVal = isScore ? 100 : Math.max(10, Math.ceil(Math.max(0, ...values) + 1));
    const goalBottomPct = isScore ? null : (E.GOAL_HOURS / maxVal) * 100;
    const colCount = Math.max(1, buckets.length);

    let html = '<div class="sleep-trend-plot">';
    if (!isScore && goalBottomPct !== null) {
      html += `<div class="sleep-trend-goal-line" style="bottom:${goalBottomPct}%;"><span class="sleep-trend-goal-tag">8h</span></div>`;
    }
    html += `<div class="sleep-trend-bars" style="grid-template-columns:repeat(${colCount}, minmax(0, 1fr));">`;

    buckets.forEach((b) => {
      const val = isScore ? b.score : b.duration;
      const hasData = b.hasData && Number.isFinite(val);
      const heightPct = hasData ? Math.min(100, (val / maxVal) * 100) : 0;
      const barStyle = hasData ? `height:${Math.max(6, heightPct)}%;` : "height:4px;";
      const valText = hasData
        ? (isScore ? String(Math.round(val)) : `${val.toFixed(1)}h`)
        : "-";

      html += `
        <div class="sleep-trend-col">
          <div class="sleep-trend-bar${hasData ? "" : " sleep-trend-bar--empty"}" style="${barStyle}" title="${escapeHtml(b.tooltip || "")}">
            <span class="sleep-trend-val${hasData ? "" : " sleep-trend-val--empty"}">${escapeHtml(valText)}</span>
          </div>
        </div>
      `;
    });

    html += "</div></div>";
    html += `<div class="sleep-trend-labels" style="grid-template-columns:repeat(${colCount}, minmax(0, 1fr));">`;
    buckets.forEach((b) => {
      html += `<div class="sleep-trend-day">${escapeHtml(b.label)}</div>`;
    });
    html += "</div>";

    chartEl.innerHTML = html;
  }

  function renderTrendLineChart(periodData) {
    const wrapEl = document.getElementById("sleepTrendLineChart");
    const badgeEl = document.getElementById("sleepTrendMetricBadge");
    if (!wrapEl) return;

    const isScore = statsMetric === "score";
    if (badgeEl) badgeEl.textContent = isScore ? "Score" : "Duration";

    const buckets = periodData.buckets || [];
    const validPoints = buckets
      .map((b, idx) => ({
        idx,
        label: b.label,
        val: b.hasData ? (isScore ? b.score : b.duration) : null,
      }))
      .filter((p) => Number.isFinite(p.val));

    if (validPoints.length === 0) {
      wrapEl.innerHTML = '<p class="sleep-empty-state">No sleep data in this period.</p>';
      return;
    }

    const W = 320;
    const H = 152;
    const padL = 24;
    const padR = 20;
    const padT = 22;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const maxVal = isScore
      ? 100
      : Math.max(10, Math.ceil(Math.max(8, ...validPoints.map((p) => p.val)) + 1));

    const n = buckets.length;
    const xForIndex = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
    const yForVal = (v) => padT + plotH - (Math.max(0, Math.min(maxVal, v)) / maxVal) * plotH;

    const coords = validPoints.map((p) => ({
      ...p,
      x: xForIndex(p.idx),
      y: yForVal(p.val),
    }));

    const linePath = coords
      .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(" ");

    const areaPath =
      coords.length >= 2
        ? `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
        : "";

    const goalY = !isScore ? yForVal(E.GOAL_HOURS) : null;

    let svg = `
      <svg class="sleep-line-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sleep ${isScore ? "score" : "duration"} trend line chart">
        <defs>
          <linearGradient id="sleepLineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="var(--primary)"></stop>
            <stop offset="100%" stop-color="var(--accent)"></stop>
          </linearGradient>
          <linearGradient id="sleepLineFill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.24"></stop>
            <stop offset="100%" stop-color="var(--primary)" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" class="sleep-svg-axis"></line>
        <line x1="${padL}" y1="${padT + plotH / 2}" x2="${W - padR}" y2="${padT + plotH / 2}" class="sleep-svg-grid"></line>
    `;

    if (goalY !== null) {
      svg += `
        <line x1="${padL}" y1="${goalY.toFixed(1)}" x2="${W - padR}" y2="${goalY.toFixed(1)}" class="sleep-svg-goal"></line>
        <text x="${W - padR}" y="${(goalY - 4).toFixed(1)}" text-anchor="end" class="sleep-svg-goal-text">8h</text>
      `;
    }

    if (areaPath) {
      svg += `<path d="${areaPath}" fill="url(#sleepLineFill)"></path>`;
    }
    if (coords.length >= 2) {
      svg += `<path d="${linePath}" fill="none" stroke="url(#sleepLineStroke)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"></path>`;
    }

    coords.forEach((c) => {
      const lbl = isScore ? String(Math.round(c.val)) : `${c.val.toFixed(1)}h`;
      svg += `
        <circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4.5" class="sleep-svg-dot"></circle>
        <text x="${c.x.toFixed(1)}" y="${Math.max(12, c.y - 9).toFixed(1)}" text-anchor="middle" class="sleep-svg-val">${escapeHtml(lbl)}</text>
      `;
    });

    buckets.forEach((b, idx) => {
      const x = xForIndex(idx);
      svg += `<text x="${x.toFixed(1)}" y="${H - 6}" text-anchor="middle" class="sleep-svg-xlabel">${escapeHtml(b.label)}</text>`;
    });

    svg += "</svg>";
    wrapEl.innerHTML = svg;
  }

  function renderHeatmap(records) {
    const gridEl = document.getElementById("sleepHeatmapGrid");
    const monthLbl = document.getElementById("sleepCalMonthLabel");
    const detailEl = document.getElementById("sleepCalDayDetail");
    if (!gridEl) return;

    const mapData = E.computeMonthHeatmap(records, calYear, calMonth);
    if (monthLbl) monthLbl.textContent = mapData.monthLabel;

    const cells = [];
    for (let i = 0; i < mapData.leadingBlanks; i++) {
      cells.push('<span class="sleep-cal-blank" aria-hidden="true"></span>');
    }

    let selectedDayObj = null;
    mapData.days.forEach((d) => {
      const qualityCls = d.hasData ? `sleep-cal-cell--${d.meta.key}` : "sleep-cal-cell--empty";
      const todayCls = d.isToday ? " sleep-cal-cell--today" : "";
      const isSelected = selectedCalDateKey === d.dateKey;
      const selCls = isSelected ? " sleep-cal-cell--selected" : "";
      if (isSelected) selectedDayObj = d;

      const ariaDesc = d.hasData
        ? `${E.formatRowDate(d.dateKey)}, ${E.formatDurationHM(d.totalDuration)}, Score ${d.score} ${d.meta.label}`
        : `${E.formatRowDate(d.dateKey)}, no sleep logged`;

      cells.push(`
        <button
          type="button"
          class="sleep-cal-cell ${qualityCls}${todayCls}${selCls}"
          data-cal-date="${d.dateKey}"
          aria-pressed="${isSelected ? "true" : "false"}"
          aria-label="${escapeHtml(ariaDesc)}"
        >
          <span>${d.dayNum}</span>
        </button>
      `);
    });

    gridEl.innerHTML = cells.join("");

    if (detailEl) {
      if (!selectedDayObj) {
        detailEl.hidden = true;
        detailEl.innerHTML = "";
      } else {
        detailEl.hidden = false;
        const headerStr = escapeHtml(E.formatGroupDate(selectedDayObj.dateKey));
        if (!selectedDayObj.hasData) {
          detailEl.innerHTML = `
            <div class="sleep-cal-detail__head">
              <strong>${headerStr}</strong>
            </div>
            <p class="sleep-cal-detail__empty">No sleep recorded on this day.</p>
          `;
        } else {
          const rowsHtml = selectedDayObj.records
            .map((r) => {
              const meta = E.getScoreMeta(r.score);
              const bed = E.parseTimeHHMM(r.bedtime)?.normalized || "--:--";
              const wake = E.parseTimeHHMM(r.waketime)?.normalized || "--:--";
              return `
                <div class="sleep-cal-detail__row">
                  <div>
                    <div class="sleep-cal-detail__dur">
                      <strong>${escapeHtml(E.formatDurationHM(r.duration))}</strong>
                      ${r.needsReview ? '<span class="sleep-review-badge">Check this</span>' : ""}
                    </div>
                    <span class="sleep-cal-detail__times">${escapeHtml(bed)} – ${escapeHtml(wake)}</span>
                  </div>
                  <div class="sleep-cal-detail__actions">
                    <span class="sleep-band-pill ${meta.cls}">${r.score} ${escapeHtml(meta.label)}</span>
                    <button
                      type="button"
                      class="btn btn--ghost sleep-cal-edit-btn"
                      data-cal-edit="${escapeHtml(String(r.id))}"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              `;
            })
            .join("");

          detailEl.innerHTML = `
            <div class="sleep-cal-detail__head">
              <strong>${headerStr}</strong>
              <span class="sleep-cal-detail__total">Total: ${escapeHtml(E.formatDurationHM(selectedDayObj.totalDuration))}</span>
            </div>
            ${rowsHtml}
          `;
        }
      }
    }
  }

  function renderStats(records) {
    // Update toggles
    document.querySelectorAll("#sleepPeriodToggle .sleep-segmented__btn").forEach((btn) => {
      const isActive = btn.getAttribute("data-sleep-period") === statsPeriod;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    document.querySelectorAll("#sleepChartMetricToggle .sleep-sub-toggle__btn").forEach((btn) => {
      const isActive = btn.getAttribute("data-sleep-metric") === statsMetric;
      btn.classList.toggle("active", isActive);
      btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    });

    const todayKey = E.getLocalDateKey(new Date());
    const nextBtn = document.getElementById("btnSleepPeriodNext");
    if (nextBtn) {
      if (statsPeriod === "month") {
        const aDt = E.parseDateKey(statsAnchorKey) || new Date();
        const tDt = E.parseDateKey(todayKey) || new Date();
        const isCurrentOrFutureMonth =
          aDt.getFullYear() > tDt.getFullYear() ||
          (aDt.getFullYear() === tDt.getFullYear() && aDt.getMonth() >= tDt.getMonth());
        nextBtn.disabled = isCurrentOrFutureMonth;
      } else {
        nextBtn.disabled = statsAnchorKey >= todayKey;
      }
    }

    const periodData = E.computePeriodStats(records, statsPeriod, statsAnchorKey);

    const periodTitleEl = document.getElementById("sleepPeriodTitle");
    if (periodTitleEl) periodTitleEl.textContent = periodData.periodTitle;

    // Summary Card
    const sum = periodData.summary;
    const scoreProg = document.getElementById("sleepStatsScoreProgress");
    const scoreSvg = document.getElementById("sleepStatsScoreSvg");
    const scoreVal = document.getElementById("sleepStatsScoreVal");
    const scoreLbl = document.getElementById("sleepStatsScoreLabel");
    const avgDurEl = document.getElementById("sleepStatsAvgDur");
    const avgBedEl = document.getElementById("sleepStatsAvgBed");
    const avgWakeEl = document.getElementById("sleepStatsAvgWake");

    if (sum.avgScore !== null) {
      setRingProgress(scoreProg, SCORE_RING_C, sum.avgScore / 100);
      if (scoreProg) scoreProg.style.stroke = scoreStrokeColor(sum.scoreMeta.key);
      if (scoreVal) scoreVal.textContent = String(sum.avgScore);
      if (scoreLbl) scoreLbl.textContent = sum.scoreMeta.label;
      if (scoreSvg) {
        scoreSvg.setAttribute(
          "aria-label",
          `Average sleep score ${sum.avgScore} out of 100, ${sum.scoreMeta.label}`
        );
      }
    } else {
      setRingProgress(scoreProg, SCORE_RING_C, 0);
      if (scoreProg) scoreProg.style.stroke = "var(--border)";
      if (scoreVal) scoreVal.textContent = "--";
      if (scoreLbl) scoreLbl.textContent = "--";
      if (scoreSvg) scoreSvg.setAttribute("aria-label", "No sleep score for this period");
    }

    if (avgDurEl) avgDurEl.textContent = sum.avgDuration !== null ? E.formatDurationHM(sum.avgDuration) : "--";
    if (avgBedEl) avgBedEl.textContent = sum.avgBedtime || "--:--";
    if (avgWakeEl) avgWakeEl.textContent = sum.avgWakeup || "--:--";

    // Bar & Trend Line Charts
    renderBarChart(periodData);
    renderTrendLineChart(periodData);

    // Calendar Heatmap
    renderHeatmap(records);

    // Weekly Sleep Debt & Consistency (both require >= 3 nights)
    const weekly = E.computeWeeklyStats(records);
    const debtEl = document.getElementById("sleepDebtDisplay");
    const debtSubEl = document.getElementById("sleepDebtSubtext");
    if (debtEl) {
      debtEl.classList.remove("sleep-text--debt", "sleep-text--surplus");
      if (!weekly.hasEnoughForDebt) {
        debtEl.textContent = "Log at least 3 nights";
        debtEl.style.color = "var(--text-secondary)";
        if (debtSubEl) {
          debtSubEl.textContent = `${weekly.loggedDays} of 3 nights logged in the last 7 days`;
        }
      } else {
        debtEl.style.color = "";
        const debt = weekly.debtHours;
        if (debt > 0.05) {
          debtEl.textContent = `${E.formatDurationCompact(debt)} debt`;
          debtEl.classList.add("sleep-text--debt");
        } else if (debt < -0.05) {
          debtEl.textContent = `${E.formatDurationCompact(Math.abs(debt))} surplus`;
          debtEl.classList.add("sleep-text--surplus");
        } else {
          debtEl.textContent = "0m surplus";
          debtEl.classList.add("sleep-text--surplus");
        }
        if (debtSubEl) {
          debtSubEl.textContent = `Based on ${weekly.loggedDays} logged nights (${E.formatDurationHM(weekly.totalSlept)} total)`;
        }
      }
    }

    const regText = document.getElementById("sleepRegularityText");
    const regBar = document.getElementById("sleepRegularityBar");
    if (regText && regBar) {
      if (!weekly.consistency.hasEnoughData) {
        regText.textContent = "Log at least 3 nights";
        regText.style.color = "var(--text-secondary)";
        regBar.style.width = "0%";
        regBar.style.background = "var(--primary)";
      } else {
        const pct = weekly.consistency.percentage;
        const meta = E.getScoreMeta(pct);
        const col = scoreStrokeColor(meta.key);
        regText.textContent = `${pct}%`;
        regText.style.color = col;
        regBar.style.width = `${pct}%`;
        regBar.style.background = col;
      }
    }

    // Rule-Based Insight Card (only visible when supported by data)
    const insightCard = document.getElementById("sleepInsightCard");
    const insightTitle = document.getElementById("sleepInsightTitle");
    const insightDetail = document.getElementById("sleepInsightDetail");
    const insight = E.computeInsight(records);
    if (insightCard) {
      if (insight) {
        insightCard.hidden = false;
        insightCard.dataset.tone = insight.tone || "info";
        if (insightTitle) insightTitle.textContent = insight.title;
        if (insightDetail) insightDetail.textContent = insight.detail;
      } else {
        insightCard.hidden = true;
      }
    }
  }

  // ===== Master Render =====

  function renderAll() {
    const records = E.getRecords();
    const sortedDesc = E.getSortedRecordsDesc(records);
    renderDash(records, sortedDesc);
    renderJournal(sortedDesc);
    renderStats(records);
  }

  // Subscribe so every recalculateAll() instantly refreshes Dash, Log, and Stats
  E.subscribe(renderAll);

  // ===== Event Wiring (Single delegated bindings) =====

  // Light-dismiss fallback for browsers without native <dialog closedby="any">
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog.sleep-dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutsideDialog(e, dialog);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutsideDialog(e, dialog)) dialog.close();
      });
    });
  }

  // Dash: Sleep Now / Wake Up
  document.getElementById("btnSleepNow")?.addEventListener("click", async () => {
    const active = E.getActiveSession();
    if (!active) {
      lastSavedLiveRecord = null;
      E.startActiveSession(Date.now());
      renderAll();
      return;
    }

    // Ending live session ("Wake Up")
    const endTs = Date.now();
    const timing = E.computeLiveSessionTiming(active.startTs, endTs);
    if (!timing) {
      E.clearActiveSession();
      stopLiveTimer();
      renderAll();
      return;
    }

    let confirmedUnusual = false;
    if (timing.duration < E.UNUSUAL_MIN_HOURS) {
      const saveShort = await openSleepConfirmDialog({
        title: "Short Sleep Session",
        message: `This session is under 30 minutes (${E.formatDurationHM(timing.duration)}). Save anyway?`,
        confirmLabel: "Save anyway",
        confirmClass: "btn--primary",
      });
      if (!saveShort) return;
      confirmedUnusual = true;
    } else if (timing.duration > E.UNUSUAL_MAX_HOURS) {
      const saveLong = await openSleepConfirmDialog({
        title: "Unusual Sleep Duration",
        message: `This session is over 14 hours (${E.formatDurationHM(timing.duration)}). Save anyway?`,
        confirmLabel: "Save anyway",
        confirmClass: "btn--primary",
      });
      if (!saveLong) return;
      confirmedUnusual = true;
    }

    E.clearActiveSession();
    stopLiveTimer();
    const saved = E.addRecord(timing, { confirmedUnusual, source: "live" });
    lastSavedLiveRecord = saved;
    renderAll();
  });

  // Dash: Cancel active sleep session
  document.getElementById("btnSleepCancelSession")?.addEventListener("click", async () => {
    const confirmed = await openSleepConfirmDialog({
      title: "Cancel sleep session?",
      message: "Your current live sleep timer will be discarded without saving.",
      confirmLabel: "Discard",
      confirmClass: "btn--danger",
    });
    if (confirmed) {
      E.clearActiveSession();
      stopLiveTimer();
      renderAll();
    }
  });

  // Dash: Dismiss Wake-up Result Card
  document.getElementById("btnDismissSleepResult")?.addEventListener("click", () => {
    lastSavedLiveRecord = null;
    const card = document.getElementById("sleepResultCard");
    if (card) card.hidden = true;
  });

  // Dash: Open Manual Log Bottom Sheet
  document.getElementById("btnOpenManualSleep")?.addEventListener("click", () => {
    openManualDialog();
  });

  // Dash: Sleep Score Info (i) Bottom Sheet
  document.getElementById("btnSleepScoreInfo")?.addEventListener("click", () => {
    const dialog = document.getElementById("sleepScoreInfoDialog");
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  });

  // Manual Log Sheet Handlers
  document.getElementById("btnSleepManualClose")?.addEventListener("click", () => {
    document.getElementById("sleepManualDialog")?.close();
  });
  document.getElementById("btnSleepManualCancel")?.addEventListener("click", () => {
    document.getElementById("sleepManualDialog")?.close();
  });
  document.getElementById("sleepManualDate")?.addEventListener("input", updateManualPreview);
  document.getElementById("sleepBedtime")?.addEventListener("input", updateManualPreview);
  document.getElementById("sleepWakeTime")?.addEventListener("input", updateManualPreview);

  document.getElementById("sleepManualForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const dateVal = document.getElementById("sleepManualDate")?.value || E.getLocalDateKey(new Date());
    const bedVal = document.getElementById("sleepBedtime")?.value;
    const wakeVal = document.getElementById("sleepWakeTime")?.value;

    const timing = E.computeSleepTiming(bedVal, wakeVal, dateVal);
    if (!timing) return;

    const manualDialog = document.getElementById("sleepManualDialog");
    let confirmedUnusual = false;

    if (E.isUnusualDuration(timing.duration)) {
      manualDialog?.close();
      const saveAnyway = await openSleepConfirmDialog({
        title: "Unusual Sleep Duration",
        message: `This looks unusual (${E.formatDurationHM(timing.duration)}). Save anyway?`,
        confirmLabel: "Save anyway",
        confirmClass: "btn--primary",
      });
      if (!saveAnyway) {
        openManualDialog({ date: dateVal, bedtime: bedVal, waketime: wakeVal });
        return;
      }
      confirmedUnusual = true;
    } else {
      manualDialog?.close();
    }

    E.addRecord(timing, { confirmedUnusual, source: "manual" });
  });

  // Journal: Filter Chips (7 Days | 30 Days | All)
  document.getElementById("sleepLogFilters")?.addEventListener("click", (e) => {
    const chip = e.target.closest(".sleep-filter-chip");
    if (!chip) return;
    const range = chip.getAttribute("data-sleep-range");
    if (range && range !== logFilter) {
      logFilter = range;
      renderJournal(E.getSortedRecordsDesc());
    }
  });

  // Journal: Delegated Edit & Delete handlers
  document.getElementById("sleepRecordsList")?.addEventListener("click", async (e) => {
    const delBtn = e.target.closest('[data-sleep-action="delete"]');
    if (delBtn) {
      const id = delBtn.getAttribute("data-sleep-id");
      const rec = E.getRecordById(id);
      if (!rec) return;
      const bed = E.parseTimeHHMM(rec.bedtime)?.normalized || "--:--";
      const wake = E.parseTimeHHMM(rec.waketime)?.normalized || "--:--";
      const confirmed = await openSleepConfirmDialog({
        title: "Delete this sleep record?",
        message: `${E.formatRowDate(rec.wakeDate)} · ${E.formatDurationHM(rec.duration)} (${bed} – ${wake})`,
        confirmLabel: "Delete",
        confirmClass: "btn--danger",
      });
      if (confirmed) {
        if (lastSavedLiveRecord && String(lastSavedLiveRecord.id) === String(rec.id)) {
          lastSavedLiveRecord = null;
        }
        E.deleteRecord(rec.id);
      }
      return;
    }

    const editBtn = e.target.closest('[data-sleep-action="edit"]');
    if (editBtn) {
      const id = editBtn.getAttribute("data-sleep-id");
      if (id) openEditDialog(id);
    }
  });

  // Edit Sheet Handlers
  document.getElementById("btnSleepEditClose")?.addEventListener("click", () => {
    document.getElementById("sleepEditDialog")?.close();
  });
  document.getElementById("btnSleepEditCancel")?.addEventListener("click", () => {
    document.getElementById("sleepEditDialog")?.close();
  });
  document.getElementById("sleepEditForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const idVal = document.getElementById("sleepEditRecordId")?.value;
    const dateVal = document.getElementById("sleepEditDate")?.value;
    const bedVal = document.getElementById("sleepEditBedtime")?.value;
    const wakeVal = document.getElementById("sleepEditWakeTime")?.value;

    const target = E.getRecordById(idVal);
    if (!target) return;

    const timing = E.computeSleepTiming(bedVal, wakeVal, dateVal || target.wakeDate);
    if (!timing) return;

    const editDialog = document.getElementById("sleepEditDialog");
    let confirmedUnusual = false;

    if (E.isUnusualDuration(timing.duration)) {
      editDialog?.close();
      const saveAnyway = await openSleepConfirmDialog({
        title: "Unusual Sleep Duration",
        message: `This looks unusual (${E.formatDurationHM(timing.duration)}). Save anyway?`,
        confirmLabel: "Save anyway",
        confirmClass: "btn--primary",
      });
      if (!saveAnyway) {
        openEditDialog(target.id);
        return;
      }
      confirmedUnusual = true;
    } else {
      editDialog?.close();
    }

    E.updateRecord(target.id, timing, { confirmedUnusual });
  });

  // Stats: Period Toggle (Day | Week | Month)
  document.getElementById("sleepPeriodToggle")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".sleep-segmented__btn");
    if (!btn) return;
    const period = btn.getAttribute("data-sleep-period");
    if (period && period !== statsPeriod) {
      statsPeriod = period;
      statsAnchorKey = E.getLocalDateKey(new Date());
      renderStats(E.getRecords());
    }
  });

  // Stats: Period Prev / Next Navigation
  document.getElementById("btnSleepPeriodPrev")?.addEventListener("click", () => {
    if (statsPeriod === "day") {
      statsAnchorKey = E.shiftDateKey(statsAnchorKey, -1);
    } else if (statsPeriod === "week") {
      statsAnchorKey = E.shiftDateKey(statsAnchorKey, -7);
    } else {
      const dt = E.parseDateKey(statsAnchorKey) || new Date();
      statsAnchorKey = E.getLocalDateKey(new Date(dt.getFullYear(), dt.getMonth() - 1, 15));
    }
    renderStats(E.getRecords());
  });

  document.getElementById("btnSleepPeriodNext")?.addEventListener("click", () => {
    const todayKey = E.getLocalDateKey(new Date());
    if (statsPeriod === "day") {
      const next = E.shiftDateKey(statsAnchorKey, 1);
      statsAnchorKey = next > todayKey ? todayKey : next;
    } else if (statsPeriod === "week") {
      const next = E.shiftDateKey(statsAnchorKey, 7);
      statsAnchorKey = next > todayKey ? todayKey : next;
    } else {
      const dt = E.parseDateKey(statsAnchorKey) || new Date();
      const nextDt = new Date(dt.getFullYear(), dt.getMonth() + 1, 15);
      const todayDt = E.parseDateKey(todayKey);
      if (
        nextDt.getFullYear() > todayDt.getFullYear() ||
        (nextDt.getFullYear() === todayDt.getFullYear() && nextDt.getMonth() > todayDt.getMonth())
      ) {
        statsAnchorKey = todayKey;
      } else {
        statsAnchorKey = E.getLocalDateKey(nextDt);
      }
    }
    renderStats(E.getRecords());
  });

  // Stats: Chart Metric Sub-Toggle (Score | Duration)
  document.getElementById("sleepChartMetricToggle")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".sleep-sub-toggle__btn");
    if (!btn) return;
    const metric = btn.getAttribute("data-sleep-metric");
    if (metric && metric !== statsMetric) {
      statsMetric = metric;
      renderStats(E.getRecords());
    }
  });

  // Stats: Calendar Prev / Next Month
  document.getElementById("btnSleepCalPrev")?.addEventListener("click", () => {
    calMonth -= 1;
    if (calMonth < 0) {
      calMonth = 11;
      calYear -= 1;
    }
    selectedCalDateKey = null;
    renderHeatmap(E.getRecords());
  });

  document.getElementById("btnSleepCalNext")?.addEventListener("click", () => {
    calMonth += 1;
    if (calMonth > 11) {
      calMonth = 0;
      calYear += 1;
    }
    selectedCalDateKey = null;
    renderHeatmap(E.getRecords());
  });

  // Stats: Calendar Day Tap
  document.getElementById("sleepHeatmapGrid")?.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-cal-date]");
    if (!cell) return;
    const dateKey = cell.getAttribute("data-cal-date");
    if (!dateKey) return;
    selectedCalDateKey = selectedCalDateKey === dateKey ? null : dateKey;
    renderHeatmap(E.getRecords());
  });

  // Stats: Calendar Detail Edit Tap
  document.getElementById("sleepCalDayDetail")?.addEventListener("click", (e) => {
    const editBtn = e.target.closest("[data-cal-edit]");
    if (!editBtn) return;
    const id = editBtn.getAttribute("data-cal-edit");
    if (id) openEditDialog(id);
  });

  // Stats: Danger Zone Reset (clears ONLY sleep keys)
  document.getElementById("btnResetSleepData")?.addEventListener("click", async () => {
    const confirmed = await openSleepConfirmDialog({
      title: "Reset all sleep data?",
      message: "This will permanently delete all saved sleep records and any active sleep session. Other trackers will not be affected.",
      confirmLabel: "Reset Sleep Data",
      confirmClass: "btn--danger",
    });
    if (confirmed) {
      lastSavedLiveRecord = null;
      selectedCalDateKey = null;
      stopLiveTimer();
      E.resetAllSleepData();
    }
  });

  // Observe view/module/visibility changes to cleanly pause/resume live timer
  const dashSection = document.getElementById("view-sleep-dashboard");
  if (dashSection && typeof MutationObserver !== "undefined") {
    const viewObserver = new MutationObserver(() => {
      syncLiveTimer();
    });
    viewObserver.observe(dashSection, {
      attributes: true,
      attributeFilter: ["class", "style"],
    });
  }

  if (document.body && typeof MutationObserver !== "undefined") {
    const moduleObserver = new MutationObserver(() => {
      syncLiveTimer();
    });
    moduleObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ["data-active-module"],
    });
  }

  document.addEventListener("visibilitychange", syncLiveTimer);
  window.addEventListener("pagehide", stopLiveTimer);

  // Sleep Now auto-wake hook for MeShineAlarm dismissal (reuses existing SleepEngine logic)
  function completeLiveSessionAt(endTs) {
    const active = E.getActiveSession();
    if (!active) return null;
    const safeEndTs = Number.isFinite(Number(endTs)) && Number(endTs) > 0 ? Number(endTs) : Date.now();
    if (safeEndTs < active.startTs) return null;

    const timing = E.computeLiveSessionTiming(active.startTs, safeEndTs);
    if (!timing) return null;

    E.clearActiveSession();
    stopLiveTimer();
    const saved = E.addRecord(timing, { confirmedUnusual: false, source: "alarm" });
    lastSavedLiveRecord = saved;
    renderAll();
    return saved;
  }

  window.SleepUI = { completeLiveSessionAt };

  return renderAll;
})();

// --- WATER TRACKER ---
const renderWater = (function initWaterTrackerUI() {
  const E = window.WaterEngine;
  if (!E) {
    console.error("WaterEngine not loaded.");
    return function noop() {};
  }

  const RING_R = 94;
  const RING_C = 2 * Math.PI * RING_R;

  let histPeriod = "week"; // "day" | "week" | "month"
  let histAnchorKey = E.getLocalDateKey(new Date());
  const nowInit = new Date();
  let calYear = nowInit.getFullYear();
  let calMonth = nowInit.getMonth();
  let selectedCalDateKey = null;

  let lastTodayDateKey = E.getLocalDateKey(new Date());
  let lastAddedEntryId = null;
  let undoTimeoutId = null;
  let reminderIntervalId = null;
  let firstOpenPromptChecked = false;
  let editingCupId = null;

  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function isWaterModuleActive() {
    return !document.hidden && document.body.getAttribute("data-active-module") === "water";
  }

  function isWaterDashActive() {
    if (!isWaterModuleActive()) return false;
    const dash = document.getElementById("view-water-dashboard");
    return Boolean(dash && dash.classList.contains("active"));
  }

  // ===== Subtle Sound Chime & Vibration (optional user prefs) =====

  function playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.16);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.34);
      setTimeout(() => ctx.close?.().catch?.(() => {}), 500);
    } catch {
      // ignore autoplay/audio restrictions
    }
  }

  function triggerAlertFeedback(prefs) {
    if (prefs.soundOn) playGentleChime();
    if (prefs.vibrationOn && typeof navigator.vibrate === "function") {
      try {
        navigator.vibrate([110, 60, 110]);
      } catch {
        // ignore
      }
    }
  }

  // ===== Reminder Timer & Midnight Rollover Lifecycle =====

  function stopReminderTimer() {
    if (reminderIntervalId !== null) {
      clearInterval(reminderIntervalId);
      reminderIntervalId = null;
    }
  }

  function checkReminderAndRollover() {
    const currentKey = E.getLocalDateKey(new Date());
    if (currentKey !== lastTodayDateKey) {
      lastTodayDateKey = currentKey;
      histAnchorKey = currentKey;
      renderAll();
      return;
    }

    const prefs = E.getPrefs();
    const status = E.getReminderStatus(Date.now());
    const banner = document.getElementById("waterReminderBanner");
    const miniRem = document.getElementById("waterMiniReminder");
    const miniRemSub = document.getElementById("waterMiniReminderSub");

    if (miniRem) miniRem.textContent = status.nextLabel;
    if (miniRemSub) {
      miniRemSub.textContent = !status.enabled
        ? "Disabled"
        : status.isQuiet
          ? "Muted at night"
          : status.isDue
            ? "Due now"
            : "Next alert";
    }

    if (banner) {
      banner.hidden = !(status.enabled && status.isDue);
    }

    if (status.enabled && status.shouldNotifySystem) {
      E.markReminderNotified(Date.now());
      triggerAlertFeedback(prefs);
      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "granted"
      ) {
        try {
          const today = E.getTodaySummary(currentKey);
          new Notification("Time to drink water", {
            body: `Today: ${E.formatProgressPair(today.effectiveMl, today.goalMl, prefs.unit)}`,
            tag: "meshine-water-reminder",
          });
        } catch {
          // fallback to in-app banner already shown
        }
      }
    }
  }

  function syncTimersAndFirstOpen() {
    if (isWaterModuleActive()) {
      checkReminderAndRollover();
      if (reminderIntervalId === null) {
        reminderIntervalId = window.setInterval(checkReminderAndRollover, 30000);
      }
      if (!firstOpenPromptChecked && isWaterDashActive()) {
        firstOpenPromptChecked = true;
        const prefs = E.getPrefs();
        if (!prefs.goalConfigured) {
          openGoalDialog();
        }
      }
    } else {
      stopReminderTimer();
    }
  }

  // ===== Native Dialog Helpers =====

  function openWaterConfirmDialog({
    title,
    message,
    confirmLabel = "Confirm",
    confirmClass = "btn--danger",
  }) {
    const dialog = document.getElementById("waterConfirmDialog");
    const titleEl = document.getElementById("waterConfirmTitle");
    const msgEl = document.getElementById("waterConfirmMessage");
    const okBtn = document.getElementById("btnWaterConfirmOk");
    const cancelBtn = document.getElementById("btnWaterConfirmCancel");

    if (!dialog || typeof dialog.showModal !== "function") {
      return Promise.resolve(window.confirm(message ? `${title}\n${message}` : title));
    }

    if (titleEl) titleEl.textContent = title;
    if (msgEl) {
      msgEl.textContent = message || "";
      msgEl.hidden = !message;
    }
    if (okBtn) {
      okBtn.textContent = confirmLabel;
      okBtn.className = `btn ${confirmClass} wt-action-btn`;
    }

    return new Promise((resolve) => {
      const onClose = () => {
        const accepted = dialog.returnValue === "confirm";
        dialog.returnValue = "";
        dialog.removeEventListener("close", onClose);
        resolve(accepted);
      };
      dialog.returnValue = "";
      dialog.addEventListener("close", onClose);
      dialog.showModal();
      cancelBtn?.focus();
    });
  }

  // ===== Undo Toast (respects focus so keyboard users never lose Undo) =====

  function clearUndoTimer() {
    if (undoTimeoutId !== null) {
      clearTimeout(undoTimeoutId);
      undoTimeoutId = null;
    }
  }

  function hideUndoToast() {
    clearUndoTimer();
    const toast = document.getElementById("waterUndoToast");
    if (toast) toast.hidden = true;
  }

  function scheduleUndoAutoHide() {
    clearUndoTimer();
    undoTimeoutId = window.setTimeout(() => {
      const toast = document.getElementById("waterUndoToast");
      if (toast && toast.contains(document.activeElement)) {
        scheduleUndoAutoHide();
        return;
      }
      hideUndoToast();
    }, 5500);
  }

  function showUndoToast(entry) {
    const toast = document.getElementById("waterUndoToast");
    const textEl = document.getElementById("waterUndoText");
    if (!toast || !textEl || !entry) return;
    lastAddedEntryId = entry.id;
    textEl.textContent = `Added ${E.formatVolume(entry.amountMl)} ${entry.drinkType}`;
    toast.hidden = false;
    scheduleUndoAutoHide();
  }

  // ===== Add Drink with Celebration Check =====

  function performAddDrink({ amountMl, drinkType, cupName }) {
    const before = E.getTodaySummary();
    const added = E.addEntry({ amountMl, drinkType, cupName });
    if (!added) return;
    const after = E.getTodaySummary();
    showUndoToast(added);

    if (!before.goalReached && after.goalReached) {
      const banner = document.getElementById("waterGoalBanner");
      if (banner && !prefersReducedMotion()) {
        banner.classList.remove("wt-celebrate");
        void banner.offsetWidth;
        banner.classList.add("wt-celebrate");
      }
    }
  }

  // ===== Slider Sync (Modern Web Guidance range input pattern) =====

  function syncAdjustSlider() {
    const slider = document.getElementById("waterAdjustSlider");
    const valEl = document.getElementById("waterAdjustValue");
    const addBtn = document.getElementById("btnWaterAdjustAdd");
    const minLbl = document.getElementById("waterAdjustMinLabel");
    const midLbl = document.getElementById("waterAdjustMidLabel");
    const maxLbl = document.getElementById("waterAdjustMaxLabel");
    if (!slider) return;

    const mlVal = Math.max(50, Math.min(1000, Number(slider.value) || 250));
    slider.style.setProperty("--attr-min", slider.min || "50");
    slider.style.setProperty("--attr-max", slider.max || "1000");
    slider.style.setProperty("--control-value", String(mlVal));

    const formatted = E.formatVolume(mlVal);
    slider.setAttribute("aria-valuetext", formatted);
    if (valEl) valEl.textContent = formatted;
    if (addBtn) addBtn.textContent = `Add ${formatted}`;
    if (minLbl) minLbl.textContent = E.formatVolume(50);
    if (midLbl) midLbl.textContent = E.formatVolume(500);
    if (maxLbl) maxLbl.textContent = E.formatVolume(1000);
  }

  function setAdjustPanelOpen(open) {
    const panel = document.getElementById("waterAdjustPanel");
    const toggle = document.getElementById("btnWaterAdjustToggle");
    const slider = document.getElementById("waterAdjustSlider");
    if (!panel || !toggle) return;
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    if (open && slider) {
      const cup = E.getSelectedCup();
      if (cup) {
        const snapped = Math.max(50, Math.min(1000, Math.round(cup.amountMl / 50) * 50));
        slider.value = String(snapped);
      }
      syncAdjustSlider();
      slider.focus();
    }
  }

  // ===== 1. Render TODAY Tab =====

  function renderToday() {
    const prefs = E.getPrefs();
    const today = E.getTodaySummary();
    const cup = E.getSelectedCup();
    const streak = E.getStreak();
    const avg7 = E.getSevenDayAverage();
    const remStatus = E.getReminderStatus(Date.now());

    // Hero SVG Ring + Liquid Fill
    const pctEl = document.getElementById("waterHeroPercentage");
    const pairEl = document.getElementById("waterHeroText");
    const progCircle = document.getElementById("waterHeroProgress");
    const waveGroup = document.getElementById("waterWaveGroup");
    const heroSvg = document.getElementById("waterHeroSvg");

    if (pctEl) pctEl.textContent = `${today.percentage}%`;
    if (pairEl) pairEl.textContent = E.formatProgressPair(today.effectiveMl, today.goalMl, prefs.unit);

    const ratio = today.goalMl > 0 ? Math.max(0, Math.min(1, today.effectiveMl / today.goalMl)) : 0;
    if (progCircle) {
      progCircle.style.strokeDasharray = String(RING_C);
      progCircle.style.strokeDashoffset = String(RING_C * (1 - ratio));
    }
    if (waveGroup) {
      // Translate from Y=192 (empty) up to Y=24 (full)
      const waveY = Math.round(192 - ratio * 168);
      waveGroup.setAttribute("transform", `translate(0, ${waveY})`);
    }
    if (heroSvg) {
      heroSvg.setAttribute(
        "aria-label",
        `Today's hydration: ${today.percentage}%, ${E.formatProgressPair(today.effectiveMl, today.goalMl, prefs.unit)}`
      );
    }

    // Goal Reached Celebration Banner
    const goalBanner = document.getElementById("waterGoalBanner");
    if (goalBanner) {
      goalBanner.hidden = !today.goalReached;
    }

    // Reminder Banner
    const remBanner = document.getElementById("waterReminderBanner");
    if (remBanner) {
      remBanner.hidden = !(remStatus.enabled && remStatus.isDue);
    }

    // Selected Cup Display
    if (cup) {
      const iconEl = document.getElementById("waterSelectedCupIcon");
      const nameEl = document.getElementById("waterSelectedCupName");
      const amtEl = document.getElementById("waterSelectedCupAmt");
      if (iconEl) iconEl.textContent = cup.icon;
      if (nameEl) nameEl.textContent = cup.name;
      if (amtEl) amtEl.textContent = E.formatVolume(cup.amountMl, prefs.unit);
    }

    syncAdjustSlider();

    // 3 Mini Stat Cards
    const streakEl = document.getElementById("waterMiniStreak");
    const avgEl = document.getElementById("waterMiniAvg");
    const remEl = document.getElementById("waterMiniReminder");
    const remSub = document.getElementById("waterMiniReminderSub");

    if (streakEl) streakEl.textContent = `${streak} ${streak === 1 ? "day" : "days"}`;
    if (avgEl) avgEl.textContent = E.formatVolume(avg7.dailyAvgMl, prefs.unit);
    if (remEl) remEl.textContent = remStatus.nextLabel;
    if (remSub) {
      remSub.textContent = !remStatus.enabled
        ? "Disabled"
        : remStatus.isQuiet
          ? "Muted at night"
          : remStatus.isDue
            ? "Due now"
            : "Next alert";
    }

    // Today's Drink List
    const countEl = document.getElementById("waterTodayCount");
    const listEl = document.getElementById("waterTodayList");
    if (countEl) {
      const n = today.entries.length;
      countEl.textContent = `${n} ${n === 1 ? "drink" : "drinks"}`;
    }
    if (listEl) {
      if (today.entries.length === 0) {
        listEl.innerHTML =
          '<p class="wt-empty-state">Tap + Drink to log your first glass.</p>';
      } else {
        listEl.innerHTML = today.entries
          .map((item) => renderDrinkRowHtml(item, prefs.unit))
          .join("");
      }
    }
  }

  function renderDrinkRowHtml(item, unit) {
    const safeId = escapeHtml(item.id);
    const amtStr = escapeHtml(E.formatVolume(item.amountMl, unit));
    const effNote =
      item.factor < 1
        ? ` <span class="wt-log-row__eff">(${escapeHtml(E.formatVolume(item.effectiveMl, unit))} eff.)</span>`
        : "";
    return `
      <div class="stat-card wt-log-row" data-wt-id="${safeId}">
        <button
          type="button"
          class="wt-log-row__body"
          data-wt-action="edit"
          data-wt-id="${safeId}"
          aria-label="Edit ${escapeHtml(item.drinkType)} ${amtStr} at ${escapeHtml(item.time)}"
        >
          <span class="wt-log-row__icon" aria-hidden="true">${escapeHtml(item.icon)}</span>
          <div class="wt-log-row__info">
            <strong class="wt-log-row__title">${escapeHtml(item.drinkType)}</strong>
            <small class="wt-log-row__sub">${escapeHtml(item.time)}${effNote}</small>
          </div>
          <span class="wt-log-row__amt">${amtStr}</span>
        </button>
        <button
          type="button"
          class="wt-delete-btn"
          data-wt-action="delete"
          data-wt-id="${safeId}"
          aria-label="Delete ${escapeHtml(item.drinkType)} entry at ${escapeHtml(item.time)}"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path>
            <path d="M10 11v6"></path>
            <path d="M14 11v6"></path>
            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path>
          </svg>
        </button>
      </div>
    `;
  }

  // ===== 2. Render HISTORY Tab =====

  function renderHistoryChart(data, unit) {
    const wrap = document.getElementById("waterHistoryChart");
    const titleEl = document.getElementById("waterHistChartTitle");
    const badgeEl = document.getElementById("waterHistGoalBadge");
    if (!wrap) return;

    if (badgeEl) badgeEl.textContent = `Goal: ${E.formatVolume(data.goalMl, unit)}`;

    if (data.mode === "week") {
      if (titleEl) titleEl.textContent = "Last 7 Days";
      const buckets = data.buckets;
      const maxVal = Math.max(data.goalMl * 1.15, ...buckets.map((b) => b.valueMl), 500);
      const goalBottomPct = Math.min(96, (data.goalMl / maxVal) * 100);

      let html = '<div class="wt-bar-plot">';
      html += `<div class="wt-goal-line" style="bottom:${goalBottomPct.toFixed(1)}%;"><span class="wt-goal-tag">${escapeHtml(E.formatCompactVolume(data.goalMl, unit))}</span></div>`;
      html += '<div class="wt-bars-grid">';
      buckets.forEach((b) => {
        const has = b.hasData;
        const pct = has ? Math.min(100, (b.valueMl / maxVal) * 100) : 0;
        const hitCls = b.valueMl >= data.goalMl ? " wt-bar--goal" : "";
        html += `
          <div class="wt-bar-col">
            <div class="wt-bar${has ? hitCls : " wt-bar--empty"}" style="height:${has ? Math.max(6, pct).toFixed(1) + "%" : "4px"};" title="${escapeHtml(b.tooltip)}">
              <span class="wt-bar-val${has ? "" : " wt-bar-val--empty"}">${has ? escapeHtml(E.formatCompactVolume(b.valueMl, unit)) : "-"}</span>
            </div>
          </div>
        `;
      });
      html += '</div></div><div class="wt-bar-labels">';
      buckets.forEach((b) => {
        html += `<span class="wt-bar-day">${escapeHtml(b.label)}</span>`;
      });
      html += "</div>";
      wrap.innerHTML = html;
      return;
    }

    if (data.mode === "day") {
      if (titleEl) titleEl.textContent = "Hourly Intake";
      const buckets = data.buckets; // 24 hours
      const hasAny = buckets.some((b) => b.hasData);
      if (!hasAny) {
        wrap.innerHTML = '<p class="wt-empty-state">No drinks logged on this day.</p>';
        return;
      }

      const W = 320;
      const H = 152;
      const padL = 16;
      const padR = 14;
      const padT = 18;
      const padB = 24;
      const plotW = W - padL - padR;
      const plotH = H - padT - padB;
      const hourlyPace = Math.round(data.goalMl / 12);
      const maxVal = Math.max(hourlyPace * 1.4, ...buckets.map((b) => b.valueMl), 250);
      const colW = plotW / 24;
      const barW = Math.max(5, colW - 3);
      const refY = padT + plotH - (Math.min(maxVal, hourlyPace) / maxVal) * plotH;

      let svg = `<svg class="wt-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Hourly hydration bars for ${escapeHtml(data.periodTitle)}">`;
      svg += `<line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" class="wt-svg-axis"></line>`;
      svg += `<line x1="${padL}" y1="${refY.toFixed(1)}" x2="${W - padR}" y2="${refY.toFixed(1)}" class="wt-svg-goal"></line>`;

      buckets.forEach((b, hr) => {
        const x = padL + hr * colW + (colW - barW) / 2;
        if (b.hasData) {
          const h = Math.max(4, (b.valueMl / maxVal) * plotH);
          const y = padT + plotH - h;
          svg += `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${h.toFixed(1)}" rx="2" class="wt-svg-bar"><title>${escapeHtml(b.tooltip)}</title></rect>`;
        } else {
          svg += `<rect x="${x.toFixed(1)}" y="${(padT + plotH - 2).toFixed(1)}" width="${barW.toFixed(1)}" height="2" rx="1" class="wt-svg-bar-empty"></rect>`;
        }
        if (hr % 4 === 0 || hr === 23) {
          svg += `<text x="${(x + barW / 2).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="wt-svg-xlabel">${hr}h</text>`;
        }
      });
      svg += "</svg>";
      wrap.innerHTML = svg;
      return;
    }

    // Month: line/area chart with dots + dotted goal line
    if (titleEl) titleEl.textContent = "Monthly Hydration Trend";
    const buckets = data.buckets;
    const valid = buckets
      .map((b, idx) => ({ idx, ...b }))
      .filter((b) => b.hasData);

    if (valid.length === 0) {
      wrap.innerHTML = '<p class="wt-empty-state">No drinks logged in this month.</p>';
      return;
    }

    const W = 320;
    const H = 156;
    const padL = 18;
    const padR = 16;
    const padT = 20;
    const padB = 24;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const maxVal = Math.max(data.goalMl * 1.15, ...valid.map((b) => b.valueMl), 500);
    const n = buckets.length;
    const xFor = (i) => (n <= 1 ? padL + plotW / 2 : padL + (i / (n - 1)) * plotW);
    const yFor = (v) => padT + plotH - (Math.max(0, Math.min(maxVal, v)) / maxVal) * plotH;
    const goalY = yFor(data.goalMl);

    const coords = valid.map((p) => ({ ...p, x: xFor(p.idx), y: yFor(p.valueMl) }));
    const lineD = coords
      .map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
      .join(" ");
    const areaD =
      coords.length >= 2
        ? `${lineD} L${coords[coords.length - 1].x.toFixed(1)},${(padT + plotH).toFixed(1)} L${coords[0].x.toFixed(1)},${(padT + plotH).toFixed(1)} Z`
        : "";

    let svg = `
      <svg class="wt-svg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Monthly hydration line chart for ${escapeHtml(data.periodTitle)}">
        <defs>
          <linearGradient id="wtMonthArea" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.28"></stop>
            <stop offset="100%" stop-color="var(--primary)" stop-opacity="0"></stop>
          </linearGradient>
        </defs>
        <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" class="wt-svg-axis"></line>
        <line x1="${padL}" y1="${goalY.toFixed(1)}" x2="${W - padR}" y2="${goalY.toFixed(1)}" class="wt-svg-goal"></line>
        <text x="${W - padR}" y="${Math.max(11, goalY - 4).toFixed(1)}" text-anchor="end" class="wt-svg-goal-text">${escapeHtml(E.formatCompactVolume(data.goalMl, unit))}</text>
    `;
    if (areaD) svg += `<path d="${areaD}" fill="url(#wtMonthArea)"></path>`;
    if (coords.length >= 2) {
      svg += `<path d="${lineD}" fill="none" stroke="var(--primary)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"></path>`;
    }
    coords.forEach((c) => {
      const hitCls = c.valueMl >= data.goalMl ? " wt-svg-dot--goal" : "";
      svg += `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.4" class="wt-svg-dot${hitCls}"><title>${escapeHtml(c.tooltip)}</title></circle>`;
    });
    [0, 7, 14, 21, n - 1].forEach((idx) => {
      if (idx >= 0 && idx < n) {
        svg += `<text x="${xFor(idx).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="wt-svg-xlabel">${buckets[idx].label}</text>`;
      }
    });
    svg += "</svg>";
    wrap.innerHTML = svg;
  }

  function renderCalendar(unit) {
    const gridEl = document.getElementById("waterCalGrid");
    const monthLbl = document.getElementById("waterCalMonthLabel");
    const detailEl = document.getElementById("waterCalDayDetail");
    if (!gridEl) return;

    const cal = E.computeMonthCalendar(calYear, calMonth);
    if (monthLbl) monthLbl.textContent = cal.monthLabel;

    const cells = [];
    for (let i = 0; i < cal.leadingBlanks; i++) {
      cells.push('<span class="wt-cal-blank" aria-hidden="true"></span>');
    }

    let selectedDay = null;
    cal.days.forEach((d) => {
      const isSel = selectedCalDateKey === d.dateKey;
      if (isSel) selectedDay = d;
      const todayCls = d.isToday ? " wt-cal-cell--today" : "";
      const selCls = isSel ? " wt-cal-cell--selected" : "";
      const aria = `${E.formatShortDate(d.dateKey)}, ${d.percentage}% of goal, ${E.formatVolume(d.effectiveMl, unit)}`;
      cells.push(`
        <button
          type="button"
          class="wt-cal-cell wt-cal--${d.band}${todayCls}${selCls}"
          data-wt-cal-date="${d.dateKey}"
          aria-pressed="${isSel ? "true" : "false"}"
          aria-label="${escapeHtml(aria)}"
        >
          <span>${d.dayNum}</span>
        </button>
      `);
    });
    gridEl.innerHTML = cells.join("");

    if (detailEl) {
      if (!selectedDay) {
        detailEl.hidden = true;
        detailEl.innerHTML = "";
      } else {
        detailEl.hidden = false;
        const head = `
          <div class="wt-cal-detail__head">
            <strong>${escapeHtml(E.formatGroupDate(selectedDay.dateKey))}</strong>
            <span>${escapeHtml(E.formatVolume(selectedDay.effectiveMl, unit))} (${selectedDay.percentage}%)</span>
          </div>
        `;
        if (selectedDay.entries.length === 0) {
          detailEl.innerHTML = `${head}<p class="wt-cal-detail__empty">No drinks logged on this day.</p>`;
        } else {
          const rows = selectedDay.entries.map((item) => renderDrinkRowHtml(item, unit)).join("");
          detailEl.innerHTML = `${head}<div class="wt-log-list">${rows}</div>`;
        }
      }
    }
  }

  function renderHistory() {
    const prefs = E.getPrefs();
    document.querySelectorAll("#waterHistoryToggle .wt-segmented__btn").forEach((btn) => {
      const active = btn.getAttribute("data-wt-period") === histPeriod;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const todayKey = E.getLocalDateKey(new Date());
    const nextBtn = document.getElementById("btnWaterHistNext");
    if (nextBtn) {
      if (histPeriod === "month") {
        const aDt = E.parseDateKey(histAnchorKey) || new Date();
        const tDt = E.parseDateKey(todayKey) || new Date();
        nextBtn.disabled =
          aDt.getFullYear() > tDt.getFullYear() ||
          (aDt.getFullYear() === tDt.getFullYear() && aDt.getMonth() >= tDt.getMonth());
      } else {
        nextBtn.disabled = histAnchorKey >= todayKey;
      }
    }

    const periodData = E.computeHistoryPeriod(histPeriod, histAnchorKey);
    const titleEl = document.getElementById("waterHistTitle");
    const avgEl = document.getElementById("waterHistAvg");
    const totEl = document.getElementById("waterHistTotal");
    const hitEl = document.getElementById("waterHistGoalDays");
    const hitSub = document.getElementById("waterHistGoalSub");

    if (titleEl) titleEl.textContent = periodData.periodTitle;
    if (avgEl) avgEl.textContent = E.formatVolume(periodData.summary.dailyAvgMl, prefs.unit);
    if (totEl) totEl.textContent = E.formatVolume(periodData.summary.totalMl, prefs.unit);
    if (hitEl) {
      const d = periodData.summary.goalReachedDays;
      hitEl.textContent = `${d} ${d === 1 ? "day" : "days"}`;
    }
    if (hitSub) {
      hitSub.textContent =
        histPeriod === "day"
          ? periodData.summary.goalReachedDays > 0
            ? "Target met"
            : "In progress"
          : `of ${periodData.summary.totalDaysInPeriod} days`;
    }

    renderHistoryChart(periodData, prefs.unit);
    renderCalendar(prefs.unit);
  }

  // ===== 3. Render INSIGHTS Tab =====

  function renderInsights() {
    const prefs = E.getPrefs();
    const ins = E.computeInsights();

    const bestAmtEl = document.getElementById("waterInsBestAmt");
    const bestDayEl = document.getElementById("waterInsBestDay");
    const avgPctEl = document.getElementById("waterInsAvgPct");
    const topDrinkEl = document.getElementById("waterInsTopDrink");
    const topDrinkSub = document.getElementById("waterInsTopDrinkSub");
    const peakEl = document.getElementById("waterInsPeakTime");

    if (bestAmtEl) {
      bestAmtEl.textContent = ins.bestDay ? E.formatVolume(ins.bestDay.effectiveMl, prefs.unit) : "--";
    }
    if (bestDayEl) {
      bestDayEl.textContent = ins.bestDay ? E.formatShortDate(ins.bestDay.dateKey) : "No data yet";
    }
    if (avgPctEl) {
      avgPctEl.textContent = ins.avgPctOfGoal !== null ? `${ins.avgPctOfGoal}%` : "--";
    }
    if (topDrinkEl) {
      topDrinkEl.textContent = ins.mostUsedDrink
        ? `${ins.mostUsedDrink.icon} ${ins.mostUsedDrink.drinkType}`
        : "--";
    }
    if (topDrinkSub) {
      topDrinkSub.textContent = ins.mostUsedDrink
        ? `${ins.mostUsedDrink.count} ${ins.mostUsedDrink.count === 1 ? "time" : "times"}`
        : "Last 7 days";
    }
    if (peakEl) {
      peakEl.textContent = ins.usualTime || "--";
    }

    // Rule-based tip card
    const tipCard = document.getElementById("waterTipCard");
    const tipTitle = document.getElementById("waterTipTitle");
    const tipDetail = document.getElementById("waterTipDetail");
    if (tipCard) {
      if (ins.tip) {
        tipCard.hidden = false;
        tipCard.dataset.tone = ins.tip.tone || "info";
        if (tipTitle) tipTitle.textContent = ins.tip.title;
        if (tipDetail) tipDetail.textContent = ins.tip.detail;
      } else {
        tipCard.hidden = true;
      }
    }

    // Water Facts cards (render once)
    const factsGrid = document.getElementById("waterFactsGrid");
    if (factsGrid && factsGrid.childElementCount === 0) {
      factsGrid.innerHTML = E.WATER_FACTS.map(
        (f) => `
          <button type="button" class="wt-fact-card" data-wt-fact="${escapeHtml(f.id)}">
            <span class="wt-fact-tag">${escapeHtml(f.tag)}</span>
            <strong class="wt-fact-card__title">${escapeHtml(f.title)}</strong>
            <span class="wt-fact-card__summary">${escapeHtml(f.summary)}</span>
          </button>
        `
      ).join("");
    }
  }

  // ===== Cup Picker Dialog =====

  function renderCupList() {
    const listEl = document.getElementById("waterCupList");
    if (!listEl) return;
    const prefs = E.getPrefs();
    const cups = E.getCups();
    const selected = E.getSelectedCup();
    const unitLbl = E.unitLabel(prefs.unit);

    const amtLbl = document.getElementById("waterCustomCupAmtLabel");
    if (amtLbl) amtLbl.textContent = `Amount (${unitLbl})`;

    listEl.innerHTML = cups
      .map((c) => {
        const isSel = selected && c.id === selected.id;
        const factorPct = Math.round(E.getHydrationFactor(c.drinkType) * 100);
        const safeId = escapeHtml(c.id);
        const isEditing = editingCupId === c.id;
        const editVal = E.formatVolumeNumber(c.amountMl, prefs.unit);

        return `
          <div class="wt-cup-item${isSel ? " wt-cup-item--active" : ""}">
            <button
              type="button"
              class="wt-cup-item__select"
              data-cup-select="${safeId}"
              aria-pressed="${isSel ? "true" : "false"}"
            >
              <span class="wt-cup-item__icon" aria-hidden="true">${escapeHtml(c.icon)}</span>
              <span class="wt-cup-item__text">
                <strong>${escapeHtml(c.name)}</strong>
                <small>${escapeHtml(c.drinkType)} · ${factorPct}% factor</small>
              </span>
              <span class="wt-cup-item__amt">${escapeHtml(E.formatVolume(c.amountMl, prefs.unit))}</span>
            </button>
            <button
              type="button"
              class="wt-cup-item__btn"
              data-cup-edit="${safeId}"
              aria-label="Edit ${escapeHtml(c.name)} amount"
            >
              Edit
            </button>
            ${
              c.custom
                ? `<button type="button" class="wt-cup-item__btn wt-cup-item__btn--del" data-cup-del="${safeId}" aria-label="Delete ${escapeHtml(c.name)}">✕</button>`
                : ""
            }
            ${
              isEditing
                ? `
                  <div class="wt-cup-inline-edit">
                    <input type="number" class="input wt-cup-inline-input" data-cup-input="${safeId}" value="${escapeHtml(editVal)}" min="1" step="any" aria-label="New amount in ${unitLbl}" />
                    <button type="button" class="btn btn--primary wt-cup-inline-save" data-cup-save="${safeId}">Save</button>
                  </div>
                `
                : ""
            }
          </div>
        `;
      })
      .join("");
  }

  function openCupDialog() {
    editingCupId = null;
    renderCupList();
    const form = document.getElementById("waterCustomCupForm");
    const toggle = document.getElementById("btnToggleCustomCupForm");
    if (form) form.hidden = true;
    if (toggle) toggle.setAttribute("aria-expanded", "false");
    const dialog = document.getElementById("waterCupDialog");
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  }

  // ===== Daily Goal Calculator Dialog =====

  function updateGoalCalcPreview() {
    const prefs = E.getPrefs();
    const weight = Number(document.getElementById("waterGoalWeight")?.value);
    const exercise = document.getElementById("waterGoalExercise")?.value || "light";
    const climate = document.getElementById("waterGoalClimate")?.value || "normal";
    const resultEl = document.getElementById("waterGoalCalcResult");
    const calcMl = E.calculateDailyGoal({ weightKg: weight, exercise, climate });
    if (resultEl) resultEl.textContent = E.formatVolume(calcMl, prefs.unit);
    return calcMl;
  }

  function openGoalDialog() {
    const prefs = E.getPrefs();
    const gEl = document.getElementById("waterGoalGender");
    const wEl = document.getElementById("waterGoalWeight");
    const exEl = document.getElementById("waterGoalExercise");
    const clEl = document.getElementById("waterGoalClimate");
    const manEl = document.getElementById("waterManualGoalInput");

    if (gEl) gEl.value = prefs.gender || "other";
    if (wEl) wEl.value = String(prefs.weightKg || 65);
    if (exEl) exEl.value = prefs.exercise || "light";
    if (clEl) clEl.value = prefs.climate || "normal";
    if (manEl) {
      manEl.value = E.formatVolumeNumber(prefs.goalMl, prefs.unit);
      manEl.placeholder = `Custom (${E.unitLabel(prefs.unit)})`;
    }
    updateGoalCalcPreview();

    const dialog = document.getElementById("waterGoalDialog");
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  // ===== Edit Entry Dialog =====

  function openEditDialog(entryId) {
    const entry = E.getEntryById(entryId);
    if (!entry) return;
    const prefs = E.getPrefs();
    const idEl = document.getElementById("waterEditId");
    const dateEl = document.getElementById("waterEditDate");
    const amtEl = document.getElementById("waterEditAmount");
    const amtLbl = document.getElementById("waterEditAmountLabel");
    const timeEl = document.getElementById("waterEditTime");
    const typeEl = document.getElementById("waterEditDrinkType");

    if (idEl) idEl.value = entry.id;
    if (dateEl) dateEl.value = entry.dateKey;
    if (amtLbl) amtLbl.textContent = `Amount (${E.unitLabel(prefs.unit)})`;
    if (amtEl) amtEl.value = E.formatVolumeNumber(entry.amountMl, prefs.unit);
    if (timeEl) timeEl.value = entry.time;
    if (typeEl) typeEl.value = entry.drinkType;

    const dialog = document.getElementById("waterEditDialog");
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
      amtEl?.focus();
    }
  }

  // ===== Water Preferences Dialog =====

  function updatePermStatusText() {
    const statusEl = document.getElementById("waterPrefPermStatus");
    const prefs = E.getPrefs();
    if (!statusEl) return;

    if (!prefs.remindersEnabled) {
      statusEl.textContent = "";
      return;
    }
    if (typeof Notification === "undefined") {
      statusEl.textContent = "In-app reminder banners are active while MeShine is open.";
    } else if (Notification.permission === "granted") {
      statusEl.textContent = "Notifications enabled — you'll see both browser alerts and in-app banners.";
    } else if (Notification.permission === "denied") {
      statusEl.textContent =
        "Notifications are blocked by your browser — in-app reminder banners will still appear on Today.";
    } else {
      statusEl.textContent = "In-app reminder banners are active on Today.";
    }
  }

  function syncPrefsDialogUI() {
    const prefs = E.getPrefs();
    document.querySelectorAll("#waterUnitToggle .wt-segmented__btn").forEach((btn) => {
      const active = btn.getAttribute("data-wt-unit") === prefs.unit;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });

    const goalLbl = document.getElementById("waterPrefGoalLabel");
    const goalInp = document.getElementById("waterPrefGoalInput");
    if (goalLbl) goalLbl.textContent = `Daily Goal (${E.unitLabel(prefs.unit)})`;
    if (goalInp) goalInp.value = E.formatVolumeNumber(prefs.goalMl, prefs.unit);

    const remCb = document.getElementById("waterPrefReminders");
    const intSel = document.getElementById("waterPrefInterval");
    const startInp = document.getElementById("waterPrefStartTime");
    const endInp = document.getElementById("waterPrefEndTime");
    const muteCb = document.getElementById("waterPrefMuteNight");
    const qStart = document.getElementById("waterPrefQuietStart");
    const qEnd = document.getElementById("waterPrefQuietEnd");
    const qRow = document.getElementById("waterQuietTimesRow");
    const smartCb = document.getElementById("waterPrefSmartSkip");
    const soundCb = document.getElementById("waterPrefSound");
    const vibCb = document.getElementById("waterPrefVibration");

    if (remCb) remCb.checked = Boolean(prefs.remindersEnabled);
    if (intSel) intSel.value = String(prefs.intervalMin);
    if (startInp) startInp.value = prefs.startTime;
    if (endInp) endInp.value = prefs.endTime;
    if (muteCb) muteCb.checked = Boolean(prefs.muteNight);
    if (qStart) qStart.value = prefs.quietStart;
    if (qEnd) qEnd.value = prefs.quietEnd;
    if (qRow) qRow.style.opacity = prefs.muteNight ? "1" : "0.5";
    if (smartCb) smartCb.checked = Boolean(prefs.smartSkip);
    if (soundCb) soundCb.checked = Boolean(prefs.soundOn);
    if (vibCb) vibCb.checked = Boolean(prefs.vibrationOn);

    updatePermStatusText();
  }

  function openPrefsDialog() {
    syncPrefsDialogUI();
    const dialog = document.getElementById("waterPrefsDialog");
    if (dialog && typeof dialog.showModal === "function") {
      dialog.showModal();
    }
  }

  // ===== Master Render =====

  function renderAll() {
    renderToday();
    renderHistory();
    renderInsights();
  }

  E.subscribe(renderAll);

  // ===== Event Wiring (Single delegated handlers, zero leaks) =====

  // Light-dismiss fallback for browsers without native <dialog closedby="any">
  if (typeof HTMLDialogElement !== "undefined" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog.wt-dialog[closedby="any"]').forEach((dialog) => {
      let pressedOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        pressedOutside = isOutsideDialog(e, dialog);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (pressedOutside && isOutsideDialog(e, dialog)) dialog.close();
      });
    });
  }

  // Header buttons: Goal & Gear Preferences
  document.getElementById("btnOpenWaterGoal")?.addEventListener("click", openGoalDialog);
  document.getElementById("btnOpenWaterPrefs")?.addEventListener("click", openPrefsDialog);

  // In-app Reminder Banner actions
  document.getElementById("btnWaterBannerDrink")?.addEventListener("click", () => {
    const cup = E.getSelectedCup();
    if (cup) {
      performAddDrink({ amountMl: cup.amountMl, drinkType: cup.drinkType, cupName: cup.name });
      E.scheduleNextReminder(Date.now());
      checkReminderAndRollover();
    }
  });
  document.getElementById("btnWaterBannerSnooze")?.addEventListener("click", () => {
    E.snoozeReminder(15);
    checkReminderAndRollover();
  });

  // Big + Drink button with Long Press (~450ms) -> Slide-to-Adjust
  const quickDrinkBtn = document.getElementById("btnWaterQuickDrink");
  if (quickDrinkBtn) {
    let holdTimer = null;
    let didLongPress = false;

    const cancelHold = () => {
      if (holdTimer !== null) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };

    quickDrinkBtn.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      didLongPress = false;
      cancelHold();
      holdTimer = window.setTimeout(() => {
        didLongPress = true;
        holdTimer = null;
        setAdjustPanelOpen(true);
      }, 450);
    });
    quickDrinkBtn.addEventListener("pointerup", cancelHold);
    quickDrinkBtn.addEventListener("pointerleave", cancelHold);
    quickDrinkBtn.addEventListener("pointercancel", cancelHold);

    quickDrinkBtn.addEventListener("click", () => {
      if (didLongPress) {
        didLongPress = false;
        return;
      }
      const cup = E.getSelectedCup();
      if (cup) {
        performAddDrink({ amountMl: cup.amountMl, drinkType: cup.drinkType, cupName: cup.name });
      }
    });
  }

  // Selected Cup button -> open Cup Picker sheet
  document.getElementById("btnWaterCupPicker")?.addEventListener("click", openCupDialog);

  // Slide-to-Adjust controls
  document.getElementById("btnWaterAdjustToggle")?.addEventListener("click", () => {
    const panel = document.getElementById("waterAdjustPanel");
    setAdjustPanelOpen(Boolean(panel && panel.hidden));
  });
  document.getElementById("waterAdjustSlider")?.addEventListener("input", syncAdjustSlider);
  document.getElementById("btnWaterAdjustAdd")?.addEventListener("click", () => {
    const slider = document.getElementById("waterAdjustSlider");
    const ml = Math.max(50, Math.min(1000, Number(slider?.value) || 250));
    const cup = E.getSelectedCup();
    performAddDrink({
      amountMl: ml,
      drinkType: cup ? cup.drinkType : "Water",
      cupName: cup ? cup.name : "Water",
    });
    setAdjustPanelOpen(false);
  });

  // Undo Toast actions
  document.getElementById("btnWaterUndo")?.addEventListener("click", () => {
    if (lastAddedEntryId) {
      E.deleteEntry(lastAddedEntryId);
      lastAddedEntryId = null;
    }
    hideUndoToast();
  });
  document.getElementById("btnWaterUndoClose")?.addEventListener("click", hideUndoToast);

  // Shared delegated edit/delete handler for Today list & History Calendar detail list
  async function handleDrinkListClick(e) {
    const delBtn = e.target.closest('[data-wt-action="delete"]');
    if (delBtn) {
      const id = delBtn.getAttribute("data-wt-id");
      const item = E.getEntryById(id);
      if (!item) return;
      const confirmed = await openWaterConfirmDialog({
        title: "Delete this drink?",
        message: `${item.drinkType} · ${E.formatVolume(item.amountMl)} at ${item.time}`,
        confirmLabel: "Delete",
        confirmClass: "btn--danger",
      });
      if (confirmed) {
        E.deleteEntry(item.id);
      }
      return;
    }
    const editBtn = e.target.closest('[data-wt-action="edit"]');
    if (editBtn) {
      const id = editBtn.getAttribute("data-wt-id");
      if (id) openEditDialog(id);
    }
  }

  document.getElementById("waterTodayList")?.addEventListener("click", handleDrinkListClick);
  document.getElementById("waterCalDayDetail")?.addEventListener("click", handleDrinkListClick);

  // Cup Picker Dialog handlers
  document.getElementById("btnWaterCupClose")?.addEventListener("click", () => {
    document.getElementById("waterCupDialog")?.close();
  });
  document.getElementById("btnToggleCustomCupForm")?.addEventListener("click", () => {
    const form = document.getElementById("waterCustomCupForm");
    const btn = document.getElementById("btnToggleCustomCupForm");
    if (!form || !btn) return;
    form.hidden = !form.hidden;
    btn.setAttribute("aria-expanded", form.hidden ? "false" : "true");
    if (!form.hidden) document.getElementById("waterCustomCupName")?.focus();
  });

  document.getElementById("waterCupList")?.addEventListener("click", async (e) => {
    const saveBtn = e.target.closest("[data-cup-save]");
    if (saveBtn) {
      const cid = saveBtn.getAttribute("data-cup-save");
      const inp = document.querySelector(`[data-cup-input="${cid}"]`);
      const rawVal = Number(inp?.value);
      const prefs = E.getPrefs();
      const mlVal = prefs.unit === "floz" ? E.flOzToMl(rawVal) : Math.round(rawVal);
      if (Number.isFinite(mlVal) && mlVal >= 10 && mlVal <= 2000) {
        E.updateCupAmount(cid, mlVal);
        editingCupId = null;
        renderCupList();
      }
      return;
    }

    const editBtn = e.target.closest("[data-cup-edit]");
    if (editBtn) {
      const cid = editBtn.getAttribute("data-cup-edit");
      editingCupId = editingCupId === cid ? null : cid;
      renderCupList();
      return;
    }

    const delBtn = e.target.closest("[data-cup-del]");
    if (delBtn) {
      const cid = delBtn.getAttribute("data-cup-del");
      E.deleteCustomCup(cid);
      renderCupList();
      return;
    }

    const selBtn = e.target.closest("[data-cup-select]");
    if (selBtn) {
      const cid = selBtn.getAttribute("data-cup-select");
      E.selectCup(cid);
      document.getElementById("waterCupDialog")?.close();
    }
  });

  document.getElementById("waterCustomCupForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("waterCustomCupName")?.value.trim();
    const drinkType = document.getElementById("waterCustomCupType")?.value || "Water";
    const rawAmt = Number(document.getElementById("waterCustomCupAmt")?.value);
    const prefs = E.getPrefs();
    const amountMl = prefs.unit === "floz" ? E.flOzToMl(rawAmt) : Math.round(rawAmt);
    if (!name || !Number.isFinite(amountMl) || amountMl < 10 || amountMl > 2000) return;

    E.addCustomCup({ name, drinkType, amountMl });
    e.target.reset();
    document.getElementById("waterCupDialog")?.close();
  });

  // Daily Goal Calculator Dialog handlers
  document.getElementById("btnWaterGoalClose")?.addEventListener("click", () => {
    if (!E.getPrefs().goalConfigured) {
      E.updatePrefs({ goalConfigured: true });
    }
    document.getElementById("waterGoalDialog")?.close();
  });
  document.getElementById("waterGoalDialog")?.addEventListener("close", () => {
    if (!E.getPrefs().goalConfigured) {
      E.updatePrefs({ goalConfigured: true });
    }
  });
  ["waterGoalGender", "waterGoalWeight", "waterGoalExercise", "waterGoalClimate"].forEach((id) => {
    document.getElementById(id)?.addEventListener("input", updateGoalCalcPreview);
    document.getElementById(id)?.addEventListener("change", updateGoalCalcPreview);
  });

  document.getElementById("waterGoalCalcForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const gender = document.getElementById("waterGoalGender")?.value || "other";
    const weightKg = Number(document.getElementById("waterGoalWeight")?.value);
    const exercise = document.getElementById("waterGoalExercise")?.value || "light";
    const climate = document.getElementById("waterGoalClimate")?.value || "normal";
    if (!Number.isFinite(weightKg) || weightKg < 20 || weightKg > 250) return;

    const goalMl = E.calculateDailyGoal({ weightKg, exercise, climate });
    E.updatePrefs({ gender, weightKg, exercise, climate, goalMl, goalConfigured: true });
    document.getElementById("waterGoalDialog")?.close();
  });

  document.getElementById("waterManualGoalForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const raw = Number(document.getElementById("waterManualGoalInput")?.value);
    const prefs = E.getPrefs();
    const mlVal = prefs.unit === "floz" ? E.flOzToMl(raw) : Math.round(raw);
    if (!Number.isFinite(mlVal) || mlVal <= 0) return;
    E.updatePrefs({ goalMl: E.clampGoalMl(mlVal), goalConfigured: true });
    document.getElementById("waterGoalDialog")?.close();
  });

  // Edit Drink Entry Dialog handlers
  document.getElementById("btnWaterEditClose")?.addEventListener("click", () => {
    document.getElementById("waterEditDialog")?.close();
  });
  document.getElementById("btnWaterEditCancel")?.addEventListener("click", () => {
    document.getElementById("waterEditDialog")?.close();
  });
  document.getElementById("waterEditForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("waterEditId")?.value;
    const dateKey = document.getElementById("waterEditDate")?.value;
    const rawAmt = Number(document.getElementById("waterEditAmount")?.value);
    const time = document.getElementById("waterEditTime")?.value;
    const drinkType = document.getElementById("waterEditDrinkType")?.value;
    const prefs = E.getPrefs();
    const amountMl = prefs.unit === "floz" ? E.flOzToMl(rawAmt) : Math.round(rawAmt);
    if (!id || !Number.isFinite(amountMl) || amountMl <= 0) return;

    E.updateEntry(id, { amountMl, time, dateKey, drinkType });
    document.getElementById("waterEditDialog")?.close();
  });

  // Water Preferences Dialog handlers
  document.getElementById("btnWaterPrefsClose")?.addEventListener("click", () => {
    document.getElementById("waterPrefsDialog")?.close();
  });

  document.getElementById("waterUnitToggle")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-wt-unit]");
    if (!btn) return;
    const unit = btn.getAttribute("data-wt-unit");
    if (unit === "ml" || unit === "floz") {
      E.updatePrefs({ unit });
      syncPrefsDialogUI();
    }
  });

  document.getElementById("btnWaterPrefSaveGoal")?.addEventListener("click", () => {
    const raw = Number(document.getElementById("waterPrefGoalInput")?.value);
    const prefs = E.getPrefs();
    const mlVal = prefs.unit === "floz" ? E.flOzToMl(raw) : Math.round(raw);
    if (!Number.isFinite(mlVal) || mlVal <= 0) return;
    E.updatePrefs({ goalMl: E.clampGoalMl(mlVal), goalConfigured: true });
    syncPrefsDialogUI();
  });

  document.getElementById("btnWaterPrefRecalc")?.addEventListener("click", () => {
    document.getElementById("waterPrefsDialog")?.close();
    openGoalDialog();
  });

  document.getElementById("waterPrefReminders")?.addEventListener("change", async (e) => {
    const enabled = Boolean(e.target.checked);
    if (enabled && typeof Notification !== "undefined" && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {
        // gracefully fall back to in-app banners
      }
    }
    E.updatePrefs({ remindersEnabled: enabled });
    updatePermStatusText();
    checkReminderAndRollover();
  });

  document.getElementById("waterPrefInterval")?.addEventListener("change", (e) => {
    E.updatePrefs({ intervalMin: Number(e.target.value) || 60 });
    checkReminderAndRollover();
  });
  document.getElementById("waterPrefStartTime")?.addEventListener("change", (e) => {
    if (E.parseTimeHHMM(e.target.value)) {
      E.updatePrefs({ startTime: e.target.value });
      if (E.getPrefs().remindersEnabled) E.scheduleNextReminder(Date.now());
      checkReminderAndRollover();
    }
  });
  document.getElementById("waterPrefEndTime")?.addEventListener("change", (e) => {
    if (E.parseTimeHHMM(e.target.value)) {
      E.updatePrefs({ endTime: e.target.value });
      if (E.getPrefs().remindersEnabled) E.scheduleNextReminder(Date.now());
      checkReminderAndRollover();
    }
  });
  document.getElementById("waterPrefMuteNight")?.addEventListener("change", (e) => {
    E.updatePrefs({ muteNight: Boolean(e.target.checked) });
    syncPrefsDialogUI();
    checkReminderAndRollover();
  });
  document.getElementById("waterPrefQuietStart")?.addEventListener("change", (e) => {
    if (E.parseTimeHHMM(e.target.value)) {
      E.updatePrefs({ quietStart: e.target.value });
      checkReminderAndRollover();
    }
  });
  document.getElementById("waterPrefQuietEnd")?.addEventListener("change", (e) => {
    if (E.parseTimeHHMM(e.target.value)) {
      E.updatePrefs({ quietEnd: e.target.value });
      checkReminderAndRollover();
    }
  });
  document.getElementById("waterPrefSmartSkip")?.addEventListener("change", (e) => {
    E.updatePrefs({ smartSkip: Boolean(e.target.checked) });
  });
  document.getElementById("waterPrefSound")?.addEventListener("change", (e) => {
    E.updatePrefs({ soundOn: Boolean(e.target.checked) });
  });
  document.getElementById("waterPrefVibration")?.addEventListener("change", (e) => {
    E.updatePrefs({ vibrationOn: Boolean(e.target.checked) });
  });

  // History Period Toggle & Nav
  document.getElementById("waterHistoryToggle")?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-wt-period]");
    if (!btn) return;
    const period = btn.getAttribute("data-wt-period");
    if (period && period !== histPeriod) {
      histPeriod = period;
      histAnchorKey = E.getLocalDateKey(new Date());
      renderHistory();
    }
  });

  document.getElementById("btnWaterHistPrev")?.addEventListener("click", () => {
    if (histPeriod === "day") histAnchorKey = E.shiftDateKey(histAnchorKey, -1);
    else if (histPeriod === "week") histAnchorKey = E.shiftDateKey(histAnchorKey, -7);
    else {
      const dt = E.parseDateKey(histAnchorKey) || new Date();
      histAnchorKey = E.getLocalDateKey(new Date(dt.getFullYear(), dt.getMonth() - 1, 15));
    }
    renderHistory();
  });

  document.getElementById("btnWaterHistNext")?.addEventListener("click", () => {
    const todayKey = E.getLocalDateKey(new Date());
    if (histPeriod === "day") {
      const next = E.shiftDateKey(histAnchorKey, 1);
      histAnchorKey = next > todayKey ? todayKey : next;
    } else if (histPeriod === "week") {
      const next = E.shiftDateKey(histAnchorKey, 7);
      histAnchorKey = next > todayKey ? todayKey : next;
    } else {
      const dt = E.parseDateKey(histAnchorKey) || new Date();
      const nextDt = new Date(dt.getFullYear(), dt.getMonth() + 1, 15);
      const tDt = E.parseDateKey(todayKey);
      if (
        nextDt.getFullYear() > tDt.getFullYear() ||
        (nextDt.getFullYear() === tDt.getFullYear() && nextDt.getMonth() > tDt.getMonth())
      ) {
        histAnchorKey = todayKey;
      } else {
        histAnchorKey = E.getLocalDateKey(nextDt);
      }
    }
    renderHistory();
  });

  // History Calendar Prev / Next / Day Tap
  document.getElementById("btnWaterCalPrev")?.addEventListener("click", () => {
    calMonth -= 1;
    if (calMonth < 0) {
      calMonth = 11;
      calYear -= 1;
    }
    selectedCalDateKey = null;
    renderCalendar(E.getPrefs().unit);
  });

  document.getElementById("btnWaterCalNext")?.addEventListener("click", () => {
    calMonth += 1;
    if (calMonth > 11) {
      calMonth = 0;
      calYear += 1;
    }
    selectedCalDateKey = null;
    renderCalendar(E.getPrefs().unit);
  });

  document.getElementById("waterCalGrid")?.addEventListener("click", (e) => {
    const cell = e.target.closest("[data-wt-cal-date]");
    if (!cell) return;
    const dk = cell.getAttribute("data-wt-cal-date");
    if (!dk) return;
    selectedCalDateKey = selectedCalDateKey === dk ? null : dk;
    renderCalendar(E.getPrefs().unit);
  });

  // Insights: Water Facts tap -> open Fact Bottom Sheet
  document.getElementById("waterFactsGrid")?.addEventListener("click", (e) => {
    const card = e.target.closest("[data-wt-fact]");
    if (!card) return;
    const fid = card.getAttribute("data-wt-fact");
    const fact = E.WATER_FACTS.find((f) => f.id === fid);
    if (!fact) return;
    const tagEl = document.getElementById("waterFactDialogTag");
    const titleEl = document.getElementById("waterFactDialogTitle");
    const bodyEl = document.getElementById("waterFactDialogBody");
    if (tagEl) tagEl.textContent = fact.tag;
    if (titleEl) titleEl.textContent = fact.title;
    if (bodyEl) bodyEl.textContent = fact.body;
    const dialog = document.getElementById("waterFactDialog");
    if (dialog && typeof dialog.showModal === "function") dialog.showModal();
  });
  document.getElementById("btnWaterFactClose")?.addEventListener("click", () => {
    document.getElementById("waterFactDialog")?.close();
  });

  // Danger Zone Reset (clears ONLY water_ keys)
  document.getElementById("btnResetWaterData")?.addEventListener("click", async () => {
    const confirmed = await openWaterConfirmDialog({
      title: "Reset all water data?",
      message:
        "This permanently deletes all saved water entries, custom cups, and water preferences. Other trackers will not be affected.",
      confirmLabel: "Reset Water Data",
      confirmClass: "btn--danger",
    });
    if (confirmed) {
      selectedCalDateKey = null;
      lastAddedEntryId = null;
      hideUndoToast();
      stopReminderTimer();
      E.resetAllWaterData();
    }
  });

  // Observe module / view / visibility changes to cleanly manage timers
  const waterDashEl = document.getElementById("view-water-dashboard");
  if (waterDashEl && typeof MutationObserver !== "undefined") {
    const dashObs = new MutationObserver(() => syncTimersAndFirstOpen());
    dashObs.observe(waterDashEl, { attributes: true, attributeFilter: ["class", "style"] });
  }
  if (document.body && typeof MutationObserver !== "undefined") {
    const modObs = new MutationObserver(() => syncTimersAndFirstOpen());
    modObs.observe(document.body, { attributes: true, attributeFilter: ["data-active-module"] });
  }
  document.addEventListener("visibilitychange", syncTimersAndFirstOpen);
  window.addEventListener("pagehide", () => {
    stopReminderTimer();
    clearUndoTimer();
  });

  return function renderWaterEntryPoint() {
    renderAll();
    syncTimersAndFirstOpen();
  };
})();

// --- STEP TRACKER ---
const renderSteps = (() => {
  const RING_CIRCUMFERENCE = 2 * Math.PI * 95; // ~596.9

  let histPeriod = "week"; // "day" | "week" | "month" | "year"
  let histAnchorKey = null;
  let histMetric = "steps"; // "steps" | "calories" | "distance"
  let calYear = new Date().getFullYear();
  let calMonth = new Date().getMonth();
  let activeStatsTab = "insights"; // "insights" | "awards" | "weight"
  let activeDayDetailKey = null;
  let pendingSmartGoal = null;
  let activeGoalSheetContext = null; // optional { heightCm, weightKg, onSaved } when opened from Smart Goal Analyzer
  let dashGoalPicker = null;
  let prefsGoalPicker = null;
  let reminderIntervalId = null;
  let editingManualEntryId = null;
  let selectedHourlyBar = null;
  let lastRenderedTodayKey = null;
  let celebrationVisibleDate = null;
  let celebrationHideTimer = null;

  /**
   * Reusable Daily Step Goal Picker (1,000 – 100,000).
   * Used in Dash goal bottom sheet, Step Preferences, and Smart Goal Analyzer ("Use this goal").
   */
  function mountStepGoalPicker(hostEl, options) {
    const E = window.StepEngine;
    if (!hostEl || !E) return null;

    const opts = options || {};
    const prefix = opts.idPrefix || "stGoal";
    const minG = E.MIN_GOAL;
    const maxG = E.MAX_GOAL;
    const stepG = E.GOAL_SLIDER_STEP || 500;
    const presets = Array.isArray(E.GOAL_PRESETS)
      ? E.GOAL_PRESETS
      : [5000, 8000, 10000, 15000, 20000, 30000, 50000, 100000];

    const inputId = `${prefix}Input`;
    const sliderId = `${prefix}Slider`;
    const errId = `${prefix}Error`;

    const fmtNum = (n) => Math.round(Number(n) || 0).toLocaleString("en-US");

    hostEl.innerHTML = `
      <div class="st-goal-picker">
        <div class="st-goal-picker__input-row">
          <div class="st-goal-picker__label-row">
            <label for="${escapeHtml(inputId)}" class="st-goal-picker__label">Daily Step Goal</label>
            <span class="st-goal-picker__range-hint">${fmtNum(minG)} – ${fmtNum(maxG)}</span>
          </div>
          <input
            type="text"
            inputmode="numeric"
            autocomplete="off"
            id="${escapeHtml(inputId)}"
            class="input st-goal-picker__input"
            placeholder="${fmtNum(E.DEFAULT_GOAL)}"
            aria-describedby="${escapeHtml(errId)}"
            ${opts.autofocus ? "autofocus" : ""}
          />
          <p class="st-form-error" id="${escapeHtml(errId)}" role="alert" hidden></p>
        </div>

        <div class="st-goal-slider-wrap">
          <div class="st-goal-slider-bubble" data-gp-bubble aria-hidden="true">${fmtNum(E.DEFAULT_GOAL)}</div>
          <input
            type="range"
            id="${escapeHtml(sliderId)}"
            class="st-goal-slider"
            min="${minG}"
            max="${maxG}"
            step="${stepG}"
            value="${E.DEFAULT_GOAL}"
            aria-label="Daily step goal slider"
            aria-valuetext="${fmtNum(E.DEFAULT_GOAL)} steps"
          />
          <div class="st-goal-slider-bounds" aria-hidden="true">
            <span>${fmtNum(minG)}</span>
            <span>${fmtNum(maxG)}</span>
          </div>
        </div>

        <div class="st-goal-chips-grid" role="group" aria-label="Quick goal presets">
          ${presets
            .map(
              (g) =>
                `<button type="button" class="st-goal-chip" data-gp-chip="${g}">${fmtNum(g)}</button>`
            )
            .join("")}
        </div>

        <div class="st-goal-preview" data-gp-preview aria-live="polite"></div>
        <p class="st-goal-streak-note" data-gp-streak-note hidden>Streak is calculated using your goal for each day.</p>
      </div>
    `;

    const inputEl = hostEl.querySelector(`#${inputId}`);
    const sliderEl = hostEl.querySelector(`#${sliderId}`);
    const bubbleEl = hostEl.querySelector("[data-gp-bubble]");
    const errEl = hostEl.querySelector(`#${errId}`);
    const previewEl = hostEl.querySelector("[data-gp-preview]");
    const streakNoteEl = hostEl.querySelector("[data-gp-streak-note]");
    const chipBtns = Array.from(hostEl.querySelectorAll("[data-gp-chip]"));

    let currentValid = true;
    let currentValue = E.DEFAULT_GOAL;

    const getCtx = () => {
      if (typeof opts.getContext === "function") return opts.getContext();
      const p = E.getProfile();
      const prefs = E.getPrefs();
      return { heightCm: p.heightCm, weightKg: p.weightKg, unit: prefs.unit };
    };

    const syncSliderVisuals = (valForTrack, bubbleLabel) => {
      const clamped = Math.max(minG, Math.min(maxG, valForTrack));
      const pct = ((clamped - minG) / (maxG - minG)) * 100;
      sliderEl.style.setProperty("--attr-min", String(minG));
      sliderEl.style.setProperty("--attr-max", String(maxG));
      sliderEl.style.setProperty("--control-value", String(clamped));
      sliderEl.setAttribute("aria-valuetext", `${fmtNum(clamped)} steps`);
      if (bubbleEl) {
        bubbleEl.style.setProperty("--thumb-pct", `${pct.toFixed(2)}%`);
        bubbleEl.textContent = bubbleLabel;
      }
    };

    const syncChips = (val) => {
      chipBtns.forEach((btn) => {
        const g = parseInt(btn.getAttribute("data-gp-chip"), 10);
        btn.classList.toggle("is-selected", currentValid && g === val);
      });
    };

    const refreshPreviewAndNotes = () => {
      if (currentValid && currentValue != null) {
        const ctx = getCtx();
        const summary = E.getGoalPreviewSummary(currentValue, ctx.heightCm, ctx.weightKg, ctx.unit);
        if (previewEl) {
          previewEl.textContent = summary;
          previewEl.hidden = !summary;
        }
        if (streakNoteEl) {
          streakNoteEl.hidden = !E.wouldGoalChangeAffectStreak(currentValue);
        }
      } else {
        if (previewEl) {
          previewEl.textContent = "";
          previewEl.hidden = true;
        }
        if (streakNoteEl) {
          streakNoteEl.hidden = true;
        }
      }
    };

    const applyParsedState = (parsed, syncSlider) => {
      currentValid = parsed.valid;
      currentValue = parsed.valid ? parsed.value : null;

      if (inputEl) {
        inputEl.setAttribute("aria-invalid", parsed.valid ? "false" : "true");
      }
      if (errEl) {
        errEl.textContent = parsed.valid ? "" : parsed.error;
        errEl.hidden = parsed.valid;
      }

      if (parsed.valid) {
        if (syncSlider && sliderEl) {
          const snapped = Math.max(minG, Math.min(maxG, Math.round(parsed.value / stepG) * stepG));
          sliderEl.value = String(snapped);
        }
        syncSliderVisuals(parsed.value, fmtNum(parsed.value));
      } else if (parsed.value != null && Number.isFinite(parsed.value)) {
        const clamped = Math.max(minG, Math.min(maxG, parsed.value));
        if (syncSlider && sliderEl) {
          sliderEl.value = String(Math.round(clamped / stepG) * stepG);
        }
        syncSliderVisuals(clamped, "—");
      } else {
        syncSliderVisuals(Number(sliderEl?.value) || E.DEFAULT_GOAL, "—");
      }

      syncChips(currentValue);
      refreshPreviewAndNotes();

      if (typeof opts.onValidityChange === "function") {
        opts.onValidityChange(currentValid, currentValue);
      }
    };

    const setValue = (val) => {
      const clean = E.clampGoal(val);
      if (inputEl) inputEl.value = String(clean);
      applyParsedState({ valid: true, value: clean, cleaned: String(clean), error: "" }, true);
    };

    inputEl?.addEventListener("input", () => {
      const raw = inputEl.value;
      // Strip commas and decimal part if user pastes/types formatted numbers
      const noCommas = raw.replace(/,/g, "");
      if (noCommas !== raw) {
        inputEl.value = noCommas;
      }
      const parsed = E.parseGoalInput(inputEl.value);
      applyParsedState(parsed, true);
    });

    inputEl?.addEventListener("blur", () => {
      const parsed = E.parseGoalInput(inputEl.value);
      if (parsed.valid) {
        inputEl.value = String(parsed.value);
      }
    });

    sliderEl?.addEventListener("input", () => {
      const val = E.clampGoal(Number(sliderEl.value));
      if (inputEl) inputEl.value = String(val);
      applyParsedState({ valid: true, value: val, cleaned: String(val), error: "" }, false);
    });

    chipBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const g = parseInt(btn.getAttribute("data-gp-chip"), 10);
        if (Number.isFinite(g)) {
          setValue(g);
        }
      });
    });

    setValue(E.getProfile().goal);

    return {
      setValue,
      refreshPreview: refreshPreviewAndNotes,
      getValue: () => (currentValid ? currentValue : null),
      isValid: () => currentValid,
      focusInput: () => {
        if (inputEl) inputEl.focus();
      },
    };
  }

  function formatActiveDuration(mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    if (m < 60) return `${m} min`;
    const hrs = Math.floor(m / 60);
    const rem = m % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }

  function showFormError(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = String(msg || "");
    el.hidden = !msg;
  }

  function clearFormError(id) {
    showFormError(id, "");
  }

  function parseStrictPositiveInt(raw, minVal, maxVal) {
    const s = String(raw == null ? "" : raw).trim();
    if (!/^\d+$/.test(s)) return null;
    const n = Number(s);
    if (!Number.isSafeInteger(n) || n < minVal || n > maxVal) return null;
    return n;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(val);
  }

  // Modern Web Guidance light-dismiss fallback when <dialog closedby> is missing
  function installDialogLightDismissFallback() {
    if (typeof HTMLDialogElement === "undefined" || "closedBy" in HTMLDialogElement.prototype) {
      return;
    }
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    document.querySelectorAll('dialog.st-dialog[closedby="any"]').forEach((dialog) => {
      let downOutside = false;
      dialog.addEventListener("pointerdown", (e) => {
        downOutside = isOutside(e, dialog);
      });
      dialog.addEventListener("pointerup", (e) => {
        if (downOutside && isOutside(e, dialog)) dialog.close();
      });
    });
  }

  function openDialog(id) {
    const dlg = document.getElementById(id);
    if (dlg && typeof dlg.showModal === "function" && !dlg.open) {
      dlg.showModal();
    }
  }

  function closeDialog(id) {
    const dlg = document.getElementById(id);
    if (dlg && dlg.open) {
      dlg.close();
    }
  }

  function openStepConfirmDialog({ title, message, confirmLabel }) {
    return new Promise((resolve) => {
      const dlg = document.getElementById("stepConfirmDialog");
      if (!dlg || typeof dlg.showModal !== "function") {
        resolve(confirm(message));
        return;
      }
      setText("stepConfirmTitle", title || "Confirm Action");
      setText("stepConfirmMessage", message || "Are you sure?");
      const okBtn = document.getElementById("btnStepConfirmOk");
      if (okBtn) okBtn.textContent = confirmLabel || "Confirm";

      dlg.returnValue = "";
      const onClose = () => {
        const val = dlg.returnValue;
        dlg.returnValue = "";
        resolve(val === "confirm");
      };
      dlg.addEventListener("close", onClose, { once: true });
      dlg.showModal();
    });
  }

  // --- Original Inline SVG Badges for Awards (MeShine theme) ---
  function renderBadgeSvg(label, unlocked, isCombo) {
    const primary = isCombo ? "#10b981" : "#e11d48";
    const accent = isCombo ? "#34d399" : "#fb7185";
    const stroke = unlocked ? accent : "#475569";
    const fill = unlocked ? primary : "#1e293b";
    return `
      <svg width="54" height="54" viewBox="0 0 64 64" aria-hidden="true">
        <polygon points="32,4 56,16 56,42 32,60 8,42 8,16" fill="${fill}" fill-opacity="0.22" stroke="${stroke}" stroke-width="2.5"/>
        <circle cx="32" cy="31" r="18" fill="${fill}" fill-opacity="${unlocked ? "0.9" : "0.35"}"/>
        <text x="32" y="36" text-anchor="middle" fill="#ffffff" font-size="13" font-weight="800" font-family="Nunito, system-ui, sans-serif">${escapeHtml(label)}</text>
      </svg>
    `;
  }

  // --- 1. Render Dash (Today) ---
  function renderDash(snap) {
    const E = window.StepEngine;
    if (!E || !snap || !snap.today) return;
    const t = snap.today;
    const bmi = snap.bmi;

    // Handle midnight rollover cleanly
    if (lastRenderedTodayKey && lastRenderedTodayKey !== snap.todayKey) {
      selectedHourlyBar = null;
      celebrationVisibleDate = null;
      if (celebrationHideTimer) {
        clearTimeout(celebrationHideTimer);
        celebrationHideTimer = null;
      }
    }
    lastRenderedTodayKey = snap.todayKey;

    // 1. Header
    setText("stepTodayDateLabel", t.humanDate);
    setText("stepStreakText", `${snap.streaks.currentStreak}d`);
    const streakBadge = document.getElementById("stepStreakBadge");
    if (streakBadge) {
      streakBadge.setAttribute(
        "aria-label",
        `${snap.streaks.currentStreak} day goal streak`
      );
    }

    // 2. SVG progress ring
    const arc = document.getElementById("stepHeroRingArc");
    if (arc) {
      const offset = RING_CIRCUMFERENCE * (1 - Math.max(0, Math.min(100, t.ringPercentage)) / 100);
      arc.setAttribute("stroke-dasharray", RING_CIRCUMFERENCE.toFixed(1));
      arc.setAttribute("stroke-dashoffset", offset.toFixed(1));
      arc.classList.toggle("st-ring-progress--reached", t.goalReached);
    }

    setText("stepHeroCount", t.totalSteps.toLocaleString("en-US"));
    setText("stepHeroGoalLabel", `of ${t.goal.toLocaleString("en-US")} steps`);
    const pctEl = document.getElementById("stepHeroPercentage");
    if (pctEl) {
      pctEl.textContent = `${t.percentage}%`;
      pctEl.classList.toggle("st-ring-pct--reached", t.goalReached);
    }

    const manualBadge = document.getElementById("stepManualBadge");
    if (manualBadge) {
      if (t.manualSteps > 0) {
        manualBadge.textContent = `+${t.manualSteps.toLocaleString()} manual`;
        manualBadge.hidden = false;
      } else {
        manualBadge.textContent = "";
        manualBadge.hidden = true;
      }
    }

    // 8. Goal Reached celebration — once per day; counting continues
    const celeb = document.getElementById("stepGoalCelebration");
    if (celeb) {
      if (t.celebrationPending) {
        E.markGoalCelebratedToday(snap.todayKey);
        celebrationVisibleDate = snap.todayKey;
        if (celebrationHideTimer) clearTimeout(celebrationHideTimer);
        celebrationHideTimer = setTimeout(() => {
          celebrationVisibleDate = null;
          const el = document.getElementById("stepGoalCelebration");
          if (el) el.hidden = true;
        }, 12000);
      }
      const showCeleb = celebrationVisibleDate === snap.todayKey && t.goalReached;
      celeb.hidden = !showCeleb;
      if (showCeleb) {
        setText(
          "stepGoalCelebrateMsg",
          `You reached ${t.totalSteps.toLocaleString()} steps (${t.percentage}%) — counting continues!`
        );
      }
    }

    const nudge = document.getElementById("stepAlmostNudge");
    if (nudge) {
      nudge.hidden = !t.almostReached;
      if (t.almostReached) {
        setText(
          "stepAlmostNudgeMsg",
          `Only ${t.remainingSteps.toLocaleString()} steps left to reach your ${t.goal.toLocaleString()} daily goal!`
        );
      }
    }

    const rem = document.getElementById("stepReminderBanner");
    if (rem) {
      rem.hidden = !t.reminderActive;
      if (t.reminderActive) {
        setText(
          "stepReminderMsg",
          `${t.remainingSteps.toLocaleString()} steps left to hit today's goal.`
        );
      }
    }

    // 3. Auto-Tracking button (state ALWAYS comes from native getStatus via StepSource)
    const toggleBtn = document.getElementById("btnToggleAutoTrack");
    if (toggleBtn) {
      const iconSvg = t.counterEnabled
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>`
        : `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>`;
      toggleBtn.innerHTML = `${iconSvg}<span>${t.counterEnabled ? "Pause Auto-Tracking" : "Start Auto-Tracking"}</span>`;
      toggleBtn.classList.toggle("st-track-btn--pause", t.counterEnabled);
      toggleBtn.classList.toggle("st-track-btn--start", !t.counterEnabled);
    }
    const dot = document.getElementById("stepStatusDot");
    if (dot) dot.classList.toggle("st-status-dot--live", t.counterEnabled);
    setText("stepStatusText", t.counterEnabled ? "Counting in background" : "Paused");

    // 4. Stat cards (2x2 real formulas only — no fake "Speed: Active")
    setText("stepActiveTimeTotal", formatActiveDuration(t.activeMinutes));
    setText(
      "stepActiveTimeSub",
      t.activeHourlyBuckets > 0
        ? `Approx. · ${t.activeHourlyBuckets} active ${t.activeHourlyBuckets === 1 ? "hr" : "hrs"}`
        : "Approx."
    );
    setText("stepCalorieTotal", `${t.calories.toLocaleString()} kcal`);
    setText("stepDistanceTotal", t.distanceDisplay);
    setText("stepStrideSub", `Stride ${Math.round(t.strideCm)} cm`);
    setText("stepRateTotal", t.stepsPerHourDisplay);
    setText("stepRateSub", t.stepsPerHourSub);

    // 5. Today's Activity (24-hour bar chart from native hourly buckets)
    const act = t.activity;
    setText("stepCurrentHourBadge", `Now · ${E.formatHourShort(act.currentHour)}`);
    const emptyHourlyEl = document.getElementById("stepHourlyEmpty");
    const wrapHourlyEl = document.getElementById("stepHourlyWrap");
    if (!act.hasData) {
      setText("stepMostActiveHour", "Most active hour: —");
      if (emptyHourlyEl) emptyHourlyEl.hidden = false;
      if (wrapHourlyEl) wrapHourlyEl.hidden = true;
    } else {
      setText(
        "stepMostActiveHour",
        act.peakHour >= 0
          ? `Most active hour: ${act.peakRangeLabel} (${act.peakSteps.toLocaleString()} steps)`
          : "Most active hour: —"
      );
      if (emptyHourlyEl) emptyHourlyEl.hidden = true;
      if (wrapHourlyEl) wrapHourlyEl.hidden = false;

      const chartEl = document.getElementById("stepHourlyChart");
      if (chartEl) {
        const maxH = Math.max(act.maxSteps, 1);
        let barsHtml = "";
        for (let i = 0; i < act.bars.length; i++) {
          const b = act.bars[i];
          const pctH = b.totalSteps > 0 ? Math.max(8, Math.min(100, Math.round((b.totalSteps / maxH) * 100))) : 4;
          const colCls = ["st-hourly-col"];
          if (b.isCurrentHour) colCls.push("st-hourly-col--now");
          if (selectedHourlyBar === b.hour) colCls.push("st-hourly-col--selected");

          const barCls = ["st-hourly-bar"];
          if (b.totalSteps > 0) {
            if (b.hour === act.peakHour) barCls.push("st-hourly-bar--peak");
            else if (b.nativeSteps > 0) barCls.push("st-hourly-bar--active");
            else barCls.push("st-hourly-bar--manual");
          }

          barsHtml += `
            <button
              type="button"
              class="${colCls.join(" ")}"
              data-step-hour="${b.hour}"
              aria-label="${escapeHtml(b.rangeLabel)}: ${b.totalSteps.toLocaleString()} steps"
            >
              <span class="${barCls.join(" ")}" style="height:${pctH}%"></span>
            </button>
          `;
        }
        chartEl.innerHTML = barsHtml;
      }

      const inspectHr = selectedHourlyBar !== null ? selectedHourlyBar : act.currentHour;
      const barInfo = act.bars[inspectHr] || act.bars[act.currentHour];
      if (barInfo) {
        const parts = [`${barInfo.rangeLabel} · ${barInfo.totalSteps.toLocaleString()} steps`];
        if (barInfo.manualSteps > 0 && barInfo.nativeSteps > 0) {
          parts.push(`(${barInfo.nativeSteps.toLocaleString()} sensor + ${barInfo.manualSteps.toLocaleString()} manual)`);
        } else if (barInfo.manualSteps > 0) {
          parts.push("(manual)");
        }
        if (selectedHourlyBar === null) {
          parts.push("· Current hour");
        }
        setText("stepHourlyReadout", parts.join(" "));
      }
    }

    // 6. BMI card
    setText("stepBmiMeta", `Height ${snap.profile.heightCm} cm · Weight ${snap.profile.weightKg} kg`);
    setText("stepBmiValue", bmi.bmi > 0 ? bmi.bmi.toFixed(1) : "—");
    const catEl = document.getElementById("stepBmiCategory");
    if (catEl) {
      catEl.textContent = bmi.category;
      catEl.className = `st-bmi-badge st-bmi-badge--${bmi.key}`;
    }
    const marker = document.getElementById("stepBmiMarker");
    if (marker) marker.style.left = `${bmi.markerPct}%`;

    // 7. Manual Steps card (Today's manual entries with edit & delete)
    const manualTotalPill = document.getElementById("stepManualCardTotal");
    if (manualTotalPill) {
      if (t.manualSteps > 0) {
        manualTotalPill.textContent = `+${t.manualSteps.toLocaleString()}`;
        manualTotalPill.hidden = false;
      } else {
        manualTotalPill.hidden = true;
      }
    }
    const manualListEl = document.getElementById("stepManualEntriesList");
    if (manualListEl) {
      if (!t.manualEntries || t.manualEntries.length === 0) {
        manualListEl.innerHTML = `<p class="st-manual-empty">No manual entries today.</p>`;
      } else {
        manualListEl.innerHTML = t.manualEntries
          .map(
            (entry) => `
            <div class="st-manual-row">
              <div class="st-manual-row__info">
                <div class="st-manual-row__top">
                  <span class="st-manual-row__amount">+${entry.amount.toLocaleString()} steps</span>
                  <span class="st-manual-tag">Manual</span>
                </div>
                <span class="st-manual-row__time">${escapeHtml(E.formatTime12h(entry.time))}</span>
              </div>
              <div class="st-manual-row__actions">
                <button
                  type="button"
                  class="st-entry-action-btn"
                  data-step-edit-manual="${escapeHtml(entry.id)}"
                  aria-label="Edit manual entry of ${entry.amount.toLocaleString()} steps"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>
                  </svg>
                </button>
                <button
                  type="button"
                  class="st-entry-action-btn st-entry-action-btn--danger"
                  data-step-del-manual="${escapeHtml(entry.id)}"
                  aria-label="Delete manual entry of ${entry.amount.toLocaleString()} steps"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                    <polyline points="3 6 5 6 21 6"/>
                    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2"/>
                  </svg>
                </button>
              </div>
            </div>
          `
          )
          .join("");
      }
    }

    // 9. Week Mini-Strip (S M T W T F S)
    if (snap.weekStrip) {
      setText("stepWeekGoalsCount", `${snap.weekStrip.goalsHit} / 7 goals`);
      const stripEl = document.getElementById("stepWeekStripGrid");
      if (stripEl) {
        stripEl.innerHTML = snap.weekStrip.days
          .map((d) => {
            const cls = ["st-week-day"];
            if (d.goalReached) cls.push("st-week-day--goal");
            else if (d.hasActivity) cls.push("st-week-day--partial");
            if (d.isToday) cls.push("st-week-day--today");
            const checkSvg = d.goalReached
              ? `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`
              : "";
            return `
              <button
                type="button"
                role="listitem"
                class="${cls.join(" ")}"
                data-step-week-date="${escapeHtml(d.dateKey)}"
                data-step-week-label="${escapeHtml(d.humanDate)}"
                data-step-week-steps="${d.steps}"
                data-step-week-goal="${d.goalReached ? "1" : "0"}"
                ${d.isFuture ? "disabled" : ""}
                aria-label="${escapeHtml(d.humanDate)}: ${d.steps.toLocaleString()} steps${d.goalReached ? ", goal reached" : ""}${d.isToday ? ", today" : ""}"
              >
                <span class="st-week-day__letter">${escapeHtml(d.letter)}</span>
                <span class="st-week-day__dot">${checkSvg}</span>
              </button>
            `;
          })
          .join("");
      }
    }
  }

  // --- 2. Render Cal (History Charts + Calendar) ---
  function renderHistory(snap) {
    const E = window.StepEngine;
    if (!E) return;
    if (!histAnchorKey) histAnchorKey = snap.todayKey;
    if (histAnchorKey > snap.todayKey) histAnchorKey = snap.todayKey;

    // Sync active period & metric button states
    document.querySelectorAll("#stepHistPeriodBar [data-step-period]").forEach((btn) => {
      const active = btn.getAttribute("data-step-period") === histPeriod;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("is-active", active);
    });
    document.querySelectorAll("#stepHistMetricBar [data-step-metric]").forEach((btn) => {
      const active = btn.getAttribute("data-step-metric") === histMetric;
      btn.setAttribute("aria-pressed", String(active));
    });

    const series = E.getHistorySeries(histPeriod, histAnchorKey, histMetric);
    setText("stepHistDateRange", series.rangeLabel);
    setText("stepHistAvg", series.avgDisplay);
    setText("stepHistTotal", series.totalDisplay);

    const chart = document.getElementById("stepHistChart");
    if (!chart) return;

    const goalPct = Math.max(4, Math.min(96, series.goalLinePct));
    const goalTagLabel =
      histPeriod === "day"
        ? "Pace"
        : histPeriod === "year"
        ? "Target"
        : `Goal ${series.formatCompact(series.goalLineValue)}`;

    let html = `
      <div class="st-chart-goal-line" style="bottom: calc(24px + ${goalPct}% * 0.74);">
        <span class="st-chart-goal-tag">${escapeHtml(goalTagLabel)}</span>
      </div>
    `;

    if (!series.hasData) {
      html += `<div class="st-chart-empty">- No activity recorded for this period -</div>`;
    }

    const canTapBar = histPeriod === "week" || histPeriod === "month";
    for (let i = 0; i < series.bars.length; i++) {
      const b = series.bars[i];
      const hPct = b.value > 0 ? Math.max(4, Math.min(100, Math.round((b.value / series.maxScale) * 100))) : 2;
      const fillClasses = ["st-bar-fill"];
      if (b.value <= 0) fillClasses.push("st-bar-fill--empty");
      else if (b.goalReached) fillClasses.push("st-bar-fill--goal");
      if (b.isToday) fillClasses.push("st-bar-fill--today");

      const isRecord = i === series.recordIdx && b.value > 0;
      const recordHtml = isRecord
        ? `<span class="st-bar-record">New record · ${escapeHtml(series.formatCompact(b.value))}</span>`
        : "";
      const starHtml = b.goalReached && b.value > 0 ? `<span class="st-bar-star" aria-label="Goal reached">★</span>` : "";

      html += `
        <div
          class="st-bar-col"
          ${canTapBar ? `data-step-bar-date="${escapeHtml(b.dateKey)}"` : ""}
          title="${escapeHtml(b.fullLabel)}: ${escapeHtml(series.formatFull(b.value))}"
        >
          ${recordHtml}
          ${starHtml}
          <div class="${fillClasses.join(" ")}" style="height:${hPct}%"></div>
          <span class="st-bar-label ${b.isToday ? "st-bar-label--today" : ""}">${escapeHtml(b.label)}</span>
        </div>
      `;
    }

    chart.innerHTML = html;
  }

  function renderCalendar(snap) {
    const E = window.StepEngine;
    if (!E) return;
    const cal = E.getCalendarMonth(calYear, calMonth);
    setText("stepCalCurrentStreak", `${cal.currentStreak}d`);
    setText("stepCalBestCombo", `${cal.bestCombo}d`);
    setText("stepCalMonthYear", cal.title);

    const grid = document.getElementById("stepCalendarGrid");
    if (!grid) return;

    let html = "";
    for (let i = 0; i < cal.cells.length; i++) {
      const c = cal.cells[i];
      if (c.empty) {
        html += `<div class="st-cal-cell st-cal-cell--empty" aria-hidden="true"></div>`;
        continue;
      }
      const cls = ["st-cal-cell"];
      if (c.isFuture) cls.push("st-cal-cell--future");
      if (c.isToday) cls.push("st-cal-cell--today");
      if (c.connector !== "none") cls.push(`st-cal-cell--goal-${c.connector}`);

      const dotHtml = c.goalReached
        ? `<span class="st-cal-cell__dot st-cal-cell__dot--goal"></span>`
        : c.total > 0
        ? `<span class="st-cal-cell__dot st-cal-cell__dot--partial"></span>`
        : "";

      html += `
        <button
          type="button"
          class="${cls.join(" ")}"
          data-step-cal-date="${escapeHtml(c.dateKey)}"
          ${c.isFuture ? "disabled" : ""}
          aria-label="${escapeHtml(c.dateKey)}, ${c.total.toLocaleString()} steps${c.goalReached ? ", goal reached" : ""}"
        >
          <span class="st-cal-cell__num">${c.day}</span>
          ${dotHtml}
        </button>
      `;
    }
    grid.innerHTML = html;
  }

  // --- 3. Render Stats (Insights, Awards, Weight) ---
  function renderInsights(snap) {
    const E = window.StepEngine;
    const ins = snap.insights;

    const badge = document.getElementById("stepInsightTrendBadge");
    if (badge) {
      const arrow = ins.statusTrend === "up" ? "↑ " : ins.statusTrend === "down" ? "↓ " : "";
      badge.textContent = `${arrow}${ins.statusLabel}`;
      badge.className = `st-trend-badge st-trend-badge--${ins.statusTrend}`;
    }

    const diffSign = ins.diffAvgSteps > 0 ? "+" : "";
    const diffArrow = ins.diffAvgSteps > 0 ? "↑" : ins.diffAvgSteps < 0 ? "↓" : "→";
    const diffCls = ins.diffAvgSteps > 0 ? "up" : ins.diffAvgSteps < 0 ? "down" : "neutral";
    const stepDiffText =
      ins.prior7.totalSteps > 0
        ? `${diffArrow} ${diffSign}${ins.diffAvgSteps.toLocaleString()}/day`
        : `${ins.current7.goalDays}/7 goal days`;

    const distDiff = ins.current7.totalDistKm - ins.prior7.totalDistKm;
    const calDiff = ins.current7.totalCals - ins.prior7.totalCals;
    const minDiff = ins.current7.totalMins - ins.prior7.totalMins;

    const compareGrid = document.getElementById("stepInsightCompareGrid");
    if (compareGrid) {
      compareGrid.innerHTML = `
        <div class="st-compare-item">
          <div class="st-compare-item__label">Avg Steps / Day</div>
          <div class="st-compare-item__val">${ins.current7.avgSteps.toLocaleString()}</div>
          <div class="st-compare-item__diff st-compare-item__diff--${diffCls}">${escapeHtml(stepDiffText)}</div>
        </div>
        <div class="st-compare-item">
          <div class="st-compare-item__label">7-Day Distance</div>
          <div class="st-compare-item__val">${escapeHtml(E.formatDistance(ins.current7.totalDistKm, ins.unit, 1))}</div>
          <div class="st-compare-item__diff st-compare-item__diff--${distDiff >= 0 ? "up" : "down"}">
            ${distDiff >= 0 ? "↑ +" : "↓ "}${escapeHtml(E.formatDistance(Math.abs(distDiff), ins.unit, 1))}
          </div>
        </div>
        <div class="st-compare-item">
          <div class="st-compare-item__label">7-Day Calories</div>
          <div class="st-compare-item__val">${ins.current7.totalCals.toLocaleString()} kcal</div>
          <div class="st-compare-item__diff st-compare-item__diff--${calDiff >= 0 ? "up" : "down"}">
            ${calDiff >= 0 ? "↑ +" : "↓ "}${calDiff.toLocaleString()} kcal
          </div>
        </div>
        <div class="st-compare-item">
          <div class="st-compare-item__label">Active Time (approx.)</div>
          <div class="st-compare-item__val">${ins.current7.totalMins} min</div>
          <div class="st-compare-item__diff st-compare-item__diff--${minDiff >= 0 ? "up" : "down"}">
            ${minDiff >= 0 ? "↑ +" : "↓ "}${minDiff} min
          </div>
        </div>
      `;
    }

    const peakLabel = document.getElementById("stepInsightPeakLabel");
    const todList = document.getElementById("stepInsightTodList");
    if (ins.hasHourlyData && ins.peakPeriod) {
      if (peakLabel) {
        const hrStr =
          ins.peakHour >= 0
            ? `${ins.peakHour % 12 || 12} ${ins.peakHour < 12 ? "AM" : "PM"}`
            : "";
        peakLabel.textContent = `Peak: ${ins.peakPeriod.label} (${ins.peakPeriod.range})${hrStr ? ` · Top hour ${hrStr}` : ""}`;
      }
      if (todList) {
        todList.innerHTML = ins.buckets
          .map((b) => {
            const isPeak = b.id === ins.peakPeriod.id;
            return `
              <div class="st-tod-row">
                <span style="color: var(--st-text); font-weight: 600">${escapeHtml(b.label)}</span>
                <div class="st-tod-bar-bg">
                  <div class="st-tod-bar-fill ${isPeak ? "st-tod-bar-fill--peak" : ""}" style="width:${b.pct}%"></div>
                </div>
                <span style="text-align:right; color: var(--st-muted); font-variant-numeric: tabular-nums">${b.pct}%</span>
              </div>
            `;
          })
          .join("");
      }
    } else {
      if (peakLabel) peakLabel.textContent = "Native hourly buckets";
      if (todList) {
        todList.innerHTML = `<p class="st-card__sub" style="margin:0">Walk with Auto-Tracking enabled to see your most active time of day.</p>`;
      }
    }

    setText("stepInsightTip", ins.tip);
  }

  function renderAwards(snap) {
    const dailyGrid = document.getElementById("stepDailyBadgesGrid");
    if (dailyGrid) {
      dailyGrid.innerHTML = snap.awards.dailyBadges
        .map((b) => {
          const countPill = b.unlocked ? `<span class="st-badge-count">×${b.count}</span>` : "";
          const sub = b.unlocked
            ? `${b.target.toLocaleString()} steps`
            : `${b.remaining.toLocaleString()} to go`;
          return `
            <div class="st-badge-card ${b.unlocked ? "" : "st-badge-card--locked"}">
              ${countPill}
              ${renderBadgeSvg(b.label, b.unlocked, false)}
              <span class="st-badge-title">${escapeHtml(b.title)}</span>
              <span class="st-badge-sub">${escapeHtml(sub)}</span>
            </div>
          `;
        })
        .join("");
    }

    const comboGrid = document.getElementById("stepComboBadgesGrid");
    if (comboGrid) {
      comboGrid.innerHTML = snap.awards.comboBadges
        .map((b) => {
          const sub = b.unlocked ? `Best ${b.best}d` : `${b.best}/${b.target}d`;
          return `
            <div class="st-badge-card ${b.unlocked ? "" : "st-badge-card--locked"}">
              ${renderBadgeSvg(b.label, b.unlocked, true)}
              <span class="st-badge-title">${escapeHtml(b.title)}</span>
              <span class="st-badge-sub">${escapeHtml(sub)}</span>
            </div>
          `;
        })
        .join("");
    }
  }

  function renderWeight(snap) {
    const E = window.StepEngine;
    const w = snap.weight;

    setText("stepWeightCurrent", `${w.currentKg.toFixed(1)} kg`);
    const leftBadge = document.getElementById("stepWeightLeftBadge");
    if (leftBadge) {
      if (w.goalKg == null) {
        leftBadge.textContent = "Set a goal weight";
        leftBadge.className = "st-weight-left";
      } else if (w.direction === "reached") {
        leftBadge.textContent = "Goal reached!";
        leftBadge.className = "st-weight-left st-weight-left--reached";
      } else {
        leftBadge.textContent = `${w.leftKg.toFixed(1)} kg left`;
        leftBadge.className = "st-weight-left";
      }
    }
    setText("stepWeightEncourageMsg", w.message);

    // Pre-fill date & goal weight inputs cleanly without clobbering active typing
    const dateInput = document.getElementById("stepWeightDateInput");
    if (dateInput && !dateInput.value) dateInput.value = snap.todayKey;
    const goalInput = document.getElementById("stepGoalWeightInput");
    if (goalInput && document.activeElement !== goalInput) {
      goalInput.value = w.goalKg != null ? String(w.goalKg) : "";
    }

    // Inline SVG weight line chart
    const chartWrap = document.getElementById("stepWeightChartWrap");
    if (chartWrap) {
      const pts = w.log.slice(-20);
      if (pts.length === 0) {
        chartWrap.innerHTML = `<p class="st-card__sub" style="text-align:center; padding: 18px 0">Log your weight below to plot your progress line.</p>`;
      } else {
        const W = 320;
        const H = 160;
        const padL = 36;
        const padR = 14;
        const padT = 16;
        const padB = 26;
        const vals = pts.map((p) => p.weightKg);
        if (w.goalKg != null) vals.push(w.goalKg);
        let minV = Math.min(...vals);
        let maxV = Math.max(...vals);
        if (maxV - minV < 2) {
          minV -= 1;
          maxV += 1;
        } else {
          const pad = (maxV - minV) * 0.15;
          minV -= pad;
          maxV += pad;
        }
        const plotW = W - padL - padR;
        const plotH = H - padT - padB;
        const xFor = (idx) => (pts.length === 1 ? padL + plotW / 2 : padL + (idx / (pts.length - 1)) * plotW);
        const yFor = (val) => padT + ((maxV - val) / (maxV - minV)) * plotH;

        const polyPts = pts.map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.weightKg).toFixed(1)}`).join(" ");
        const areaPts = `${xFor(0).toFixed(1)},${(padT + plotH).toFixed(1)} ${polyPts} ${xFor(pts.length - 1).toFixed(1)},${(padT + plotH).toFixed(1)}`;

        let goalLineSvg = "";
        if (w.goalKg != null) {
          const gy = yFor(w.goalKg).toFixed(1);
          goalLineSvg = `
            <line x1="${padL}" y1="${gy}" x2="${W - padR}" y2="${gy}" stroke="#10b981" stroke-width="1.5" stroke-dasharray="4 4"/>
            <text x="${W - padR}" y="${Math.max(12, Number(gy) - 4)}" text-anchor="end" fill="#34d399" font-size="9" font-weight="700">Goal ${w.goalKg} kg</text>
          `;
        }

        const dotsSvg = pts
          .map(
            (p, i) =>
              `<circle cx="${xFor(i).toFixed(1)}" cy="${yFor(p.weightKg).toFixed(1)}" r="3.6" fill="#f43f5e" stroke="#0b0f19" stroke-width="1.5"/>`
          )
          .join("");

        const firstLabel = E.formatShortDate(pts[0].dateKey);
        const lastLabel = pts.length > 1 ? E.formatShortDate(pts[pts.length - 1].dateKey) : "";

        chartWrap.innerHTML = `
          <svg class="st-weight-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight history chart">
            <defs>
              <linearGradient id="stWeightArea" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#e11d48" stop-opacity="0.32"/>
                <stop offset="100%" stop-color="#e11d48" stop-opacity="0"/>
              </linearGradient>
            </defs>
            <text x="${padL - 5}" y="${padT + 4}" text-anchor="end" fill="#94a3b8" font-size="9">${maxV.toFixed(1)}</text>
            <text x="${padL - 5}" y="${padT + plotH}" text-anchor="end" fill="#94a3b8" font-size="9">${minV.toFixed(1)}</text>
            ${goalLineSvg}
            ${pts.length > 1 ? `<polygon points="${areaPts}" fill="url(#stWeightArea)"/>` : ""}
            ${pts.length > 1 ? `<polyline points="${polyPts}" fill="none" stroke="#f43f5e" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>` : ""}
            ${dotsSvg}
            <text x="${padL}" y="${H - 6}" text-anchor="start" fill="#94a3b8" font-size="9">${escapeHtml(firstLabel)}</text>
            ${lastLabel ? `<text x="${W - padR}" y="${H - 6}" text-anchor="end" fill="#94a3b8" font-size="9">${escapeHtml(lastLabel)}</text>` : ""}
          </svg>
        `;
      }
    }

    // Recent weight entries list
    const listEl = document.getElementById("stepWeightHistoryList");
    if (listEl) {
      const recent = [...w.log].reverse().slice(0, 6);
      listEl.innerHTML = recent
        .map(
          (item) => `
          <div class="st-weight-row">
            <span>${escapeHtml(E.formatHumanDate(item.dateKey, false))}</span>
            <div style="display:flex; align-items:center; gap:8px">
              <strong>${item.weightKg.toFixed(1)} kg</strong>
              <button type="button" class="st-dialog__close" data-step-del-weight="${escapeHtml(item.dateKey)}" aria-label="Delete weight entry" style="min-width:34px; min-height:34px; font-size:0.85rem">✕</button>
            </div>
          </div>
        `
        )
        .join("");
    }
  }

  // --- 4. Widget Preview & Debug Card ---
  function renderWidgetPreview() {
    const E = window.StepEngine;
    if (!E) return;
    const w = E.getWidgetData();
    setText("stepWidgetPrevSteps", `${w.steps.toLocaleString()} / ${w.goal.toLocaleString()}`);
    setText("stepWidgetPrevSub", `${w.percentage}% · ${w.distanceDisplay}`);
    const paused = document.getElementById("stepWidgetPrevPaused");
    if (paused) paused.hidden = w.counterEnabled;
    const fill = document.getElementById("stepWidgetPrevFill");
    if (fill) fill.style.width = `${w.barProgress}%`;
  }

  function renderStepDebugCard() {
    if (!window.StepSource) return;
    const info = window.StepSource.getDebugInfo();
    setText("stepDebugNativeToday", info.nativeToday);
    setText(
      "stepDebugWebToday",
      info.manualToday > 0
        ? `${info.webToday} (${info.nativeToday} + ${info.manualToday} manual)`
        : `${info.webToday}`
    );
    setText("stepDebugCounterEnabled", info.counterEnabled ? "true" : "false");
    setText("stepDebugLastSync", info.lastSyncTime || "Never");
    setText("stepDebugSensorType", info.sensorType || "NONE");
    setText(
      "stepDebugBaseline",
      Number.isFinite(info.baseline) && info.baseline >= 0 ? Math.round(info.baseline) : "-1"
    );
    setText("stepDebugDateKey", info.dateKey || "-");
  }

  function renderAllStepViews(snap) {
    if (!snap && window.StepEngine) {
      snap = window.StepEngine.getSnapshot();
    }
    if (!snap) return;
    renderDash(snap);
    renderHistory(snap);
    renderCalendar(snap);
    renderInsights(snap);
    renderAwards(snap);
    renderWeight(snap);
    renderWidgetPreview();
    renderStepDebugCard();
  }

  function openDayDetailSheet(dateKey) {
    const E = window.StepEngine;
    if (!E || !dateKey) return;
    activeDayDetailKey = dateKey;
    const d = E.getDayDetail(dateKey);
    setText("stepDayDetailTitle", d.humanDate);
    setText("stepDayDetailTotal", d.totalSteps.toLocaleString());
    setText("stepDayDetailNative", d.nativeSteps.toLocaleString());
    setText("stepDayDetailDist", d.distanceDisplay);
    setText("stepDayDetailCalAct", `${d.calories.toLocaleString()} kcal · ${d.activeMinutes}m`);
    const inp = document.getElementById("stepDayManualInput");
    if (inp) inp.value = String(d.manualSteps);
    const delBtn = document.getElementById("btnStepDayDeleteManual");
    if (delBtn) delBtn.disabled = d.manualSteps <= 0;
    openDialog("stepDayDetailDialog");
  }

  function populatePrefsSheet() {
    const E = window.StepEngine;
    if (!E) return;
    const p = E.getProfile();
    const prefs = E.getPrefs();

    document.querySelectorAll("#stepPrefUnitGroup [data-step-unit]").forEach((btn) => {
      const active = btn.getAttribute("data-step-unit") === prefs.unit;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("is-active", active);
    });
    const setVal = (id, v) => {
      const el = document.getElementById(id);
      if (el) el.value = String(v);
    };
    setVal("stepPrefHeight", p.heightCm);
    setVal("stepPrefWeight", p.weightKg);
    setVal("stepPrefGender", prefs.gender || "");
    if (prefsGoalPicker) {
      prefsGoalPicker.setValue(p.goal);
    }
    const remOn = document.getElementById("stepPrefReminderOn");
    if (remOn) remOn.checked = prefs.reminderEnabled;
    setVal("stepPrefReminderTime", prefs.reminderTime);
    const remWrap = document.getElementById("stepPrefReminderTimeWrap");
    if (remWrap) remWrap.style.display = prefs.reminderEnabled ? "flex" : "none";
    const nudgeOn = document.getElementById("stepPrefAlmostNudge");
    if (nudgeOn) nudgeOn.checked = prefs.almostNudgeEnabled;

    renderWidgetPreview();
    renderStepDebugCard();
  }

  function switchStatsTab(tabName) {
    activeStatsTab = tabName;
    const mapping = [
      { key: "insights", tab: "stepTabInsights", panel: "stepPanelInsights" },
      { key: "awards", tab: "stepTabAwards", panel: "stepPanelAwards" },
      { key: "weight", tab: "stepTabWeight", panel: "stepPanelWeight" },
    ];
    mapping.forEach((m) => {
      const selected = m.key === tabName;
      const tabEl = document.getElementById(m.tab);
      const panelEl = document.getElementById(m.panel);
      if (tabEl) {
        tabEl.setAttribute("aria-selected", String(selected));
        tabEl.tabIndex = selected ? 0 : -1;
      }
      if (panelEl) {
        panelEl.hidden = !selected;
      }
    });
  }

  // Clean timer lifecycle: only run in-app reminder check while Step module is active & visible
  function syncStepActiveTimers() {
    const isStepModule = document.body && document.body.getAttribute("data-active-module") === "step";
    const isVisible = document.visibilityState === "visible";
    if (isStepModule && isVisible) {
      if (!reminderIntervalId) {
        reminderIntervalId = setInterval(() => {
          if (window.StepEngine) window.StepEngine.recalculateAll();
        }, 60000);
      }
    } else if (reminderIntervalId) {
      clearInterval(reminderIntervalId);
      reminderIntervalId = null;
    }
  }

  function bindAllStepListeners() {
    installDialogLightDismissFallback();

    // Close buttons on Step dialogs
    document.querySelectorAll("[data-st-close]").forEach((btn) => {
      btn.addEventListener("click", () => {
        closeDialog(btn.getAttribute("data-st-close"));
      });
    });

    // Open Preferences gear buttons (Dash / Cal / Stats headers)
    document.querySelectorAll(".st-open-prefs-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        populatePrefsSheet();
        openDialog("stepPrefsDialog");
      });
    });

    // Auto-Tracking button (LOCKED native toggle handler preserved)
    const btnToggle = document.getElementById("btnToggleAutoTrack");
    btnToggle?.addEventListener("click", async () => {
      if (!window.StepSource) return;
      btnToggle.disabled = true;
      try {
        const res = await window.StepSource.toggleCounter();
        if (res && res.permissionDenied) {
          alert("Activity Recognition permission is required to count steps automatically.");
        } else if (res && res.sensorUnavailable) {
          alert("No hardware step sensor was detected on this device.");
        }
      } catch (_) {
        // Never crash on permission denial or native error
      } finally {
        btnToggle.disabled = false;
        if (window.StepEngine) window.StepEngine.recalculateAll();
      }
    });

    // Dismiss goal reached celebration banner
    document.getElementById("btnDismissGoalCelebration")?.addEventListener("click", () => {
      celebrationVisibleDate = null;
      if (celebrationHideTimer) {
        clearTimeout(celebrationHideTimer);
        celebrationHideTimer = null;
      }
      const el = document.getElementById("stepGoalCelebration");
      if (el) el.hidden = true;
    });

    // Dismiss daily reminder for today
    document.getElementById("btnDismissStepReminder")?.addEventListener("click", () => {
      if (window.StepEngine) window.StepEngine.dismissTodayReminder();
    });

    // Today's Activity: tap any 24h bar to inspect
    document.getElementById("stepHourlyChart")?.addEventListener("click", (e) => {
      const col = e.target.closest("[data-step-hour]");
      if (!col || !window.StepEngine) return;
      const hr = parseInt(col.getAttribute("data-step-hour"), 10);
      if (!Number.isFinite(hr) || hr < 0 || hr > 23) return;
      selectedHourlyBar = selectedHourlyBar === hr ? null : hr;
      renderDash(window.StepEngine.getSnapshot());
    });

    // Week mini-strip: tap any past/today circle to see steps readout
    document.getElementById("stepWeekStripGrid")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-step-week-date]");
      if (!btn || btn.disabled) return;
      const label = btn.getAttribute("data-step-week-label") || "";
      const steps = parseInt(btn.getAttribute("data-step-week-steps") || "0", 10) || 0;
      const hit = btn.getAttribute("data-step-week-goal") === "1";
      setText(
        "stepWeekStripDetail",
        `${label} · ${steps.toLocaleString()} steps${hit ? " · Goal reached" : ""}`
      );
    });

    // Manual Steps bottom sheet (Add & Edit modes with steps + time)
    const openManualSheet = (entry) => {
      const E = window.StepEngine;
      clearFormError("stepManualError");
      const inp = document.getElementById("stepCustomInput");
      const timeInp = document.getElementById("stepManualTimeInput");
      const quickGrid = document.getElementById("stepManualQuickGrid");
      const submitBtn = document.getElementById("stepCustomBtn");

      if (entry) {
        editingManualEntryId = entry.id;
        setText("stepManualDialogTitle", "Edit Manual Entry");
        if (submitBtn) submitBtn.textContent = "Save Changes";
        if (quickGrid) quickGrid.style.display = "none";
        if (inp) inp.value = String(entry.amount);
        if (timeInp) timeInp.value = entry.time || (E ? E.getCurrentISTTimeHHMM() : "12:00");
      } else {
        editingManualEntryId = null;
        setText("stepManualDialogTitle", "Add Steps Manually");
        if (submitBtn) submitBtn.textContent = "Add Steps";
        if (quickGrid) quickGrid.style.display = "grid";
        if (inp) inp.value = "";
        if (timeInp) timeInp.value = E ? E.getCurrentISTTimeHHMM() : "12:00";
      }
      openDialog("stepManualDialog");
    };

    document.getElementById("btnOpenManualSheet")?.addEventListener("click", () => {
      openManualSheet(null);
    });

    document.querySelectorAll(".step-quick-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (editingManualEntryId || !window.StepEngine) return;
        const amount = parseStrictPositiveInt(btn.getAttribute("data-amount"), 1, 100000);
        const timeVal = document.getElementById("stepManualTimeInput")?.value || "";
        if (amount !== null) {
          window.StepEngine.addManualEntry(amount, timeVal);
          closeDialog("stepManualDialog");
        }
      });
    });

    document.getElementById("stepCustomBtn")?.addEventListener("click", () => {
      if (!window.StepEngine) return;
      const inp = document.getElementById("stepCustomInput");
      const timeVal = document.getElementById("stepManualTimeInput")?.value || "";
      const val = parseStrictPositiveInt(inp?.value, 1, 100000);
      if (val === null) {
        showFormError("stepManualError", "Enter a whole number between 1 and 100,000 steps.");
        return;
      }
      clearFormError("stepManualError");
      if (editingManualEntryId) {
        window.StepEngine.editManualEntry(editingManualEntryId, val, timeVal);
        editingManualEntryId = null;
      } else {
        window.StepEngine.addManualEntry(val, timeVal);
      }
      if (inp) inp.value = "";
      closeDialog("stepManualDialog");
    });

    // Today's manual entries list: Edit & Delete (confirm)
    document.getElementById("stepManualEntriesList")?.addEventListener("click", async (e) => {
      if (!window.StepEngine) return;
      const editBtn = e.target.closest("[data-step-edit-manual]");
      if (editBtn) {
        const id = editBtn.getAttribute("data-step-edit-manual");
        const entries = window.StepEngine.getManualEntriesForDate(window.StepEngine.getTodayKey());
        const target = entries.find((item) => item.id === id);
        if (target) openManualSheet(target);
        return;
      }
      const delBtn = e.target.closest("[data-step-del-manual]");
      if (delBtn) {
        const id = delBtn.getAttribute("data-step-del-manual");
        const entries = window.StepEngine.getManualEntriesForDate(window.StepEngine.getTodayKey());
        const target = entries.find((item) => item.id === id);
        if (!target) return;
        const confirmed = await openStepConfirmDialog({
          title: "Delete manual entry?",
          message: `Remove +${target.amount.toLocaleString()} manual steps (${window.StepEngine.formatTime12h(target.time)})? Your native sensor steps will not be affected.`,
          confirmLabel: "Delete",
        });
        if (confirmed) {
          window.StepEngine.deleteManualEntry(id);
        }
      }
    });

    // Shared Daily Step Goal Picker (1,000 – 100,000) mounted in Dash Goal sheet & Step Preferences
    const btnSaveStepGoal = document.getElementById("btnSaveStepGoal");
    const dashGoalHost = document.getElementById("stepGoalPickerHost");
    if (dashGoalHost && window.StepEngine) {
      dashGoalPicker = mountStepGoalPicker(dashGoalHost, {
        idPrefix: "stepDashGoal",
        autofocus: true,
        getContext: () => {
          const p = window.StepEngine.getProfile();
          const prefs = window.StepEngine.getPrefs();
          return {
            heightCm: activeGoalSheetContext?.heightCm ?? p.heightCm,
            weightKg: activeGoalSheetContext?.weightKg ?? p.weightKg,
            unit: prefs.unit,
          };
        },
        onValidityChange: (valid) => {
          if (btnSaveStepGoal) btnSaveStepGoal.disabled = !valid;
        },
      });
    }

    const btnSaveStepPrefs = document.getElementById("btnSaveStepPrefs");
    const prefsGoalHost = document.getElementById("stepPrefsGoalPickerHost");
    if (prefsGoalHost && window.StepEngine) {
      prefsGoalPicker = mountStepGoalPicker(prefsGoalHost, {
        idPrefix: "stepPrefsGoal",
        autofocus: false,
        getContext: () => {
          const p = window.StepEngine.getProfile();
          const hRaw = parseFloat(document.getElementById("stepPrefHeight")?.value || "");
          const wRaw = parseFloat(document.getElementById("stepPrefWeight")?.value || "");
          const unitBtn = document.querySelector('#stepPrefUnitGroup [aria-pressed="true"]');
          const unit = unitBtn?.getAttribute("data-step-unit") === "mi" ? "mi" : "km";
          return {
            heightCm: Number.isFinite(hRaw) && hRaw >= 80 && hRaw <= 250 ? hRaw : p.heightCm,
            weightKg: Number.isFinite(wRaw) && wRaw >= 20 && wRaw <= 300 ? wRaw : p.weightKg,
            unit,
          };
        },
        onValidityChange: (valid) => {
          if (btnSaveStepPrefs) btnSaveStepPrefs.disabled = !valid;
        },
      });
    }

    const openGoalSheet = (presetGoal, ctxOverride) => {
      activeGoalSheetContext = ctxOverride || null;
      if (dashGoalPicker && window.StepEngine) {
        const target = presetGoal != null ? presetGoal : window.StepEngine.getProfile().goal;
        dashGoalPicker.setValue(target);
      }
      openDialog("stepGoalDialog");
    };
    document.getElementById("btnStepRingGoal")?.addEventListener("click", () => openGoalSheet(null, null));
    document.getElementById("btnSetStepGoal")?.addEventListener("click", () => openGoalSheet(null, null));

    document.getElementById("stepGoalDialog")?.addEventListener("close", () => {
      activeGoalSheetContext = null;
    });

    btnSaveStepGoal?.addEventListener("click", async () => {
      if (!dashGoalPicker || !window.StepEngine) return;
      const val = dashGoalPicker.getValue();
      if (val === null) return;
      const p = window.StepEngine.getProfile();
      const h = activeGoalSheetContext?.heightCm ?? p.heightCm;
      const w = activeGoalSheetContext?.weightKg ?? p.weightKg;
      const onSaved = activeGoalSheetContext?.onSaved;
      await window.StepEngine.saveProfile(val, h, w);
      if (typeof onSaved === "function") {
        onSaved(val);
      }
      activeGoalSheetContext = null;
      closeDialog("stepGoalDialog");
    });

    // BMI bottom sheet (saves in Step data only and syncs via setProfile)
    const updateBmiPreview = () => {
      if (!window.StepEngine) return;
      clearFormError("stepBmiError");
      const h = parseFloat(document.getElementById("stepBmiHeightInput")?.value || "");
      const w = parseFloat(document.getElementById("stepBmiWeightInput")?.value || "");
      if (Number.isFinite(h) && h >= 80 && h <= 250 && Number.isFinite(w) && w >= 20 && w <= 300) {
        const res = window.StepEngine.computeBMI(h, w);
        setText("stepBmiPreviewVal", `${res.bmi.toFixed(1)} · ${res.category}`);
      } else {
        setText("stepBmiPreviewVal", "—");
      }
    };
    document.getElementById("btnOpenBmiSheet")?.addEventListener("click", () => {
      clearFormError("stepBmiError");
      if (window.StepEngine) {
        const p = window.StepEngine.getProfile();
        const hEl = document.getElementById("stepBmiHeightInput");
        const wEl = document.getElementById("stepBmiWeightInput");
        if (hEl) hEl.value = String(p.heightCm);
        if (wEl) wEl.value = String(p.weightKg);
        updateBmiPreview();
      }
      openDialog("stepBmiDialog");
    });
    document.getElementById("stepBmiHeightInput")?.addEventListener("input", updateBmiPreview);
    document.getElementById("stepBmiWeightInput")?.addEventListener("input", updateBmiPreview);
    document.getElementById("btnSaveStepBmi")?.addEventListener("click", async () => {
      const h = parseFloat(document.getElementById("stepBmiHeightInput")?.value || "");
      const w = parseFloat(document.getElementById("stepBmiWeightInput")?.value || "");
      if (!Number.isFinite(h) || h < 80 || h > 250 || !Number.isFinite(w) || w < 20 || w > 300) {
        showFormError("stepBmiError", "Enter a valid height (80–250 cm) and weight (20–300 kg).");
        return;
      }
      clearFormError("stepBmiError");
      if (window.StepEngine) {
        const p = window.StepEngine.getProfile();
        await window.StepEngine.saveProfile(p.goal, h, w);
      }
      closeDialog("stepBmiDialog");
    });

    // History period, navigation & metric controls
    document.getElementById("stepHistPeriodBar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-step-period]");
      if (!btn || !window.StepEngine) return;
      histPeriod = btn.getAttribute("data-step-period") || "week";
      histAnchorKey = window.StepEngine.getTodayKey();
      renderHistory(window.StepEngine.getSnapshot());
    });

    document.getElementById("stepHistMetricBar")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-step-metric]");
      if (!btn || !window.StepEngine) return;
      histMetric = btn.getAttribute("data-step-metric") || "steps";
      renderHistory(window.StepEngine.getSnapshot());
    });

    const shiftHistAnchor = (dir) => {
      const E = window.StepEngine;
      if (!E) return;
      const todayKey = E.getTodayKey();
      if (!histAnchorKey) histAnchorKey = todayKey;
      if (histPeriod === "day") {
        histAnchorKey = E.shiftDateKey(histAnchorKey, dir);
      } else if (histPeriod === "week") {
        histAnchorKey = E.shiftDateKey(histAnchorKey, dir * 7);
      } else if (histPeriod === "month") {
        const p = histAnchorKey.split("-").map(Number);
        const d = new Date(Date.UTC(p[0], p[1] - 1 + dir, 15));
        histAnchorKey = E.formatYMD(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
      } else {
        const p = histAnchorKey.split("-").map(Number);
        histAnchorKey = E.formatYMD(p[0] + dir, 5, 15);
      }
      if (histAnchorKey > todayKey) histAnchorKey = todayKey;
      renderHistory(E.getSnapshot());
    };
    document.getElementById("btnStepHistPrev")?.addEventListener("click", () => shiftHistAnchor(-1));
    document.getElementById("btnStepHistNext")?.addEventListener("click", () => shiftHistAnchor(1));

    // Tap a chart bar in Week/Month view -> day details
    document.getElementById("stepHistChart")?.addEventListener("click", (e) => {
      const col = e.target.closest("[data-step-bar-date]");
      if (!col) return;
      const dk = col.getAttribute("data-step-bar-date");
      if (dk) openDayDetailSheet(dk);
    });

    // Calendar navigation & day tap
    document.getElementById("stepCalPrev")?.addEventListener("click", () => {
      calMonth -= 1;
      if (calMonth < 0) {
        calMonth = 11;
        calYear -= 1;
      }
      if (window.StepEngine) renderCalendar(window.StepEngine.getSnapshot());
    });
    document.getElementById("stepCalNext")?.addEventListener("click", () => {
      calMonth += 1;
      if (calMonth > 11) {
        calMonth = 0;
        calYear += 1;
      }
      if (window.StepEngine) renderCalendar(window.StepEngine.getSnapshot());
    });
    document.getElementById("stepCalendarGrid")?.addEventListener("click", (e) => {
      const cell = e.target.closest("[data-step-cal-date]");
      if (!cell || cell.disabled) return;
      const dk = cell.getAttribute("data-step-cal-date");
      if (dk) openDayDetailSheet(dk);
    });

    // Day Detail Sheet: Edit / Delete Manual ONLY (never touches native!)
    document.getElementById("btnStepDaySaveManual")?.addEventListener("click", () => {
      if (!activeDayDetailKey || !window.StepEngine) return;
      const raw = document.getElementById("stepDayManualInput")?.value;
      const val = parseInt(raw || "0", 10);
      if (!Number.isFinite(val) || val < 0) {
        alert("Manual steps must be 0 or greater.");
        return;
      }
      window.StepEngine.setManualStepsForDate(activeDayDetailKey, val);
      closeDialog("stepDayDetailDialog");
    });

    document.getElementById("btnStepDayDeleteManual")?.addEventListener("click", async () => {
      if (!activeDayDetailKey || !window.StepEngine) return;
      const confirmed = await openStepConfirmDialog({
        title: "Delete manual steps?",
        message: "This removes only your manually logged steps for this date. Native sensor steps will not be affected.",
        confirmLabel: "Delete Manual",
      });
      if (confirmed) {
        window.StepEngine.deleteManualStepsForDate(activeDayDetailKey);
        closeDialog("stepDayDetailDialog");
      }
    });

    // Stats top tabs (click + keyboard ArrowLeft/ArrowRight/Home/End)
    const tablist = document.getElementById("stepStatsTablist");
    tablist?.addEventListener("click", (e) => {
      const tab = e.target.closest("[data-step-tab]");
      if (!tab) return;
      switchStatsTab(tab.getAttribute("data-step-tab"));
    });
    tablist?.addEventListener("keydown", (e) => {
      const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
      const idx = tabs.indexOf(document.activeElement);
      if (idx < 0) return;
      let nextIdx = -1;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabs.length;
      else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabs.length) % tabs.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = tabs.length - 1;
      if (nextIdx >= 0) {
        e.preventDefault();
        tabs[nextIdx].focus();
        switchStatsTab(tabs[nextIdx].getAttribute("data-step-tab"));
      }
    });

    // Weight tab: log weight & delete weight entry
    document.getElementById("btnLogStepWeight")?.addEventListener("click", async () => {
      if (!window.StepEngine) return;
      const wVal = parseFloat(document.getElementById("stepWeightInput")?.value || "");
      const dateVal = document.getElementById("stepWeightDateInput")?.value || window.StepEngine.getTodayKey();
      const goalValRaw = document.getElementById("stepGoalWeightInput")?.value;
      const goalVal = goalValRaw !== "" ? parseFloat(goalValRaw) : undefined;

      if (!Number.isFinite(wVal) || wVal < 20 || wVal > 300) {
        alert("Please enter a valid weight between 20 and 300 kg.");
        return;
      }
      await window.StepEngine.logWeight(wVal, dateVal, goalVal);
      const wInp = document.getElementById("stepWeightInput");
      if (wInp) wInp.value = "";
    });

    document.getElementById("stepWeightHistoryList")?.addEventListener("click", async (e) => {
      const btn = e.target.closest("[data-step-del-weight]");
      if (!btn || !window.StepEngine) return;
      const dk = btn.getAttribute("data-step-del-weight");
      const confirmed = await openStepConfirmDialog({
        title: "Delete weight entry?",
        message: `Remove the logged weight for ${window.StepEngine.formatHumanDate(dk, true)}?`,
        confirmLabel: "Delete",
      });
      if (confirmed) {
        await window.StepEngine.deleteWeightEntry(dk);
      }
    });

    // Smart Goal Analyzer ("Calculate" -> "Use this goal" opens shared Goal Picker prefilled & calls setProfile)
    document.getElementById("btnCalculateSmartStepGoal")?.addEventListener("click", () => {
      if (!window.StepEngine) return;
      const age = parseInt(document.getElementById("stepCalcAge")?.value || "", 10);
      const weight = parseFloat(document.getElementById("stepCalcWeight")?.value || "");
      const height = parseFloat(document.getElementById("stepCalcHeight")?.value || "");
      if (
        !Number.isFinite(age) || age < 10 || age > 100 ||
        !Number.isFinite(weight) || weight < 20 || weight > 300 ||
        !Number.isFinite(height) || height < 80 || height > 250
      ) {
        alert("Please enter valid Age (10–100), Weight (20–300 kg), and Height (80–250 cm).");
        return;
      }
      const rawIdeal = 6000 + height * 15 + weight * 10 - age * 5;
      const ideal = Math.min(
        Math.max(Math.round(rawIdeal / 100) * 100, window.StepEngine.MIN_GOAL),
        window.StepEngine.MAX_GOAL
      );
      pendingSmartGoal = { ideal, height, weight };
      const resEl = document.getElementById("stepSmartGoalResult");
      if (resEl) {
        resEl.textContent = `Recommended target: ${ideal.toLocaleString()} steps/day`;
        resEl.style.display = "block";
      }
      const useBtn = document.getElementById("btnUseSmartStepGoal");
      if (useBtn) useBtn.style.display = "inline-flex";
    });

    document.getElementById("btnUseSmartStepGoal")?.addEventListener("click", () => {
      if (!pendingSmartGoal || !window.StepEngine) return;
      openGoalSheet(pendingSmartGoal.ideal, {
        heightCm: pendingSmartGoal.height,
        weightKg: pendingSmartGoal.weight,
        onSaved: (savedGoal) => {
          const resEl = document.getElementById("stepSmartGoalResult");
          if (resEl) {
            resEl.textContent = `Saved ${savedGoal.toLocaleString()} steps/day and synced to widget.`;
          }
        },
      });
    });

    // Danger Zone Reset (strong confirm -> clears web + native + refreshes widget)
    document.getElementById("btnResetStepData")?.addEventListener("click", async () => {
      const confirmed = await openStepConfirmDialog({
        title: "Reset all step data?",
        message:
          "This permanently deletes ALL saved web & native step totals, hourly history, manual logs, weight entries, and resets the home widget to 0 / 10,000. Other trackers are unaffected.",
        confirmLabel: "Reset Everything",
      });
      if (confirmed && window.StepSource) {
        await window.StepSource.resetAllData();
        if (window.StepEngine) {
          histAnchorKey = window.StepEngine.getTodayKey();
          window.StepEngine.recalculateAll();
        }
      }
    });

    // Preferences Bottom Sheet controls
    document.getElementById("stepPrefUnitGroup")?.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-step-unit]");
      if (!btn) return;
      const chosen = btn.getAttribute("data-step-unit");
      document.querySelectorAll("#stepPrefUnitGroup [data-step-unit]").forEach((b) => {
        const active = b.getAttribute("data-step-unit") === chosen;
        b.setAttribute("aria-pressed", String(active));
        b.classList.toggle("is-active", active);
      });
      if (prefsGoalPicker) prefsGoalPicker.refreshPreview();
    });

    document.getElementById("stepPrefHeight")?.addEventListener("input", () => {
      if (prefsGoalPicker) prefsGoalPicker.refreshPreview();
    });
    document.getElementById("stepPrefWeight")?.addEventListener("input", () => {
      if (prefsGoalPicker) prefsGoalPicker.refreshPreview();
    });

    document.getElementById("stepPrefReminderOn")?.addEventListener("change", (e) => {
      const wrap = document.getElementById("stepPrefReminderTimeWrap");
      if (wrap) wrap.style.display = e.target.checked ? "flex" : "none";
    });

    document.getElementById("btnSaveStepPrefs")?.addEventListener("click", async () => {
      if (!window.StepEngine) return;
      const goal = prefsGoalPicker ? prefsGoalPicker.getValue() : window.StepEngine.getProfile().goal;
      if (goal === null) return;
      const unitBtn = document.querySelector('#stepPrefUnitGroup [aria-pressed="true"]');
      const unit = unitBtn?.getAttribute("data-step-unit") === "mi" ? "mi" : "km";
      const heightCm = parseFloat(document.getElementById("stepPrefHeight")?.value || "");
      const weightKg = parseFloat(document.getElementById("stepPrefWeight")?.value || "");
      const gender = document.getElementById("stepPrefGender")?.value || "";
      const reminderEnabled = Boolean(document.getElementById("stepPrefReminderOn")?.checked);
      const reminderTime = document.getElementById("stepPrefReminderTime")?.value || "19:00";
      const almostNudgeEnabled = Boolean(document.getElementById("stepPrefAlmostNudge")?.checked);

      window.StepEngine.updatePrefs({
        unit,
        gender,
        reminderEnabled,
        reminderTime,
        almostNudgeEnabled,
      });
      await window.StepEngine.saveProfile(goal, heightCm, weightKg);
      closeDialog("stepPrefsDialog");
    });

    // Hidden "Step Debug" card inside Step Preferences (tap version text 5 times)
    let tapCount = 0;
    let tapTimer = null;
    document.getElementById("stepVersionTapTarget")?.addEventListener("click", async () => {
      tapCount += 1;
      if (tapTimer) clearTimeout(tapTimer);
      tapTimer = setTimeout(() => {
        tapCount = 0;
      }, 3000);
      if (tapCount >= 5) {
        tapCount = 0;
        const card = document.getElementById("stepDebugCard");
        if (card) {
          const isHidden = card.style.display === "none" || !card.style.display;
          card.style.display = isHidden ? "block" : "none";
          if (isHidden && window.StepSource) {
            await window.StepSource.syncAll();
          }
        }
      }
    });

    document.getElementById("btnStepDebugRefresh")?.addEventListener("click", async () => {
      if (window.StepSource) {
        await window.StepSource.syncAll();
      }
    });

    // Observe module switches & visibility for timer cleanup
    if (document.body && typeof MutationObserver !== "undefined") {
      const obs = new MutationObserver(syncStepActiveTimers);
      obs.observe(document.body, { attributes: true, attributeFilter: ["data-active-module"] });
    }
    document.addEventListener("visibilitychange", syncStepActiveTimers);
    window.addEventListener("pagehide", () => {
      if (reminderIntervalId) {
        clearInterval(reminderIntervalId);
        reminderIntervalId = null;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindAllStepListeners();

    if (window.StepEngine) {
      const p = window.StepEngine.getProfile();
      const wIn = document.getElementById("stepCalcWeight");
      const hIn = document.getElementById("stepCalcHeight");
      if (wIn && !wIn.value) wIn.value = String(p.weightKg);
      if (hIn && !hIn.value) hIn.value = String(p.heightCm);

      window.StepEngine.subscribe(renderAllStepViews);
    }

    // Wire StepSource -> StepEngine.recalculateAll() so every native event/sync refreshes all views
    if (window.StepSource) {
      window.StepSource.init(() => {
        if (window.StepEngine) {
          window.StepEngine.recalculateAll();
        }
      }).then(() => {
        if (window.StepEngine && typeof window.StepEngine.ensureDefaultGoalSynced === "function") {
          window.StepEngine.ensureDefaultGoalSynced();
        }
      });
    } else if (window.StepEngine) {
      window.StepEngine.recalculateAll();
    }

    syncStepActiveTimers();
  });

  return function renderStepsEntryPoint() {
    if (window.StepEngine) {
      window.StepEngine.recalculateAll();
    }
    syncStepActiveTimers();
  };
})();

// Initial renders for all mini-apps
document.addEventListener("DOMContentLoaded", () => {
  renderHabits();
  renderGoals();
  renderExpenses();
  renderWorkouts();
  renderSleep();
  renderWater();
  renderSteps();
});
