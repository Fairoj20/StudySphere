const GRADES = {
  "A+": 4.00,
  "A":  3.75,
  "A-": 3.50,
  "B+": 3.25,
  "B":  3.00,
  "B-": 2.75,
  "C+": 2.50,
  "C":  2.25,
  "D":  2.00,
  "F":  0.00
};

const STORAGE_KEY = "studydesk-v1";
const STUDY_TIMER_STORAGE_KEY = "studysphere-study-timer-v1";
const PROFILE_STORAGE_KEY = "studysphere-profile-v1";
const DEADLINE_ALERTS_STORAGE_KEY = "studysphere-deadline-alerts-v1";

const $ = (selector) => document.querySelector(selector);

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function esc(text) {
  const map = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  return String(text).replace(/[&<>"']/g, (ch) => map[ch]);
}

const isGrade = (g) => Object.prototype.hasOwnProperty.call(GRADES, g);

const fmt = (n) => (n === null ? "–" : n.toFixed(2));

function toIso(date) {
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${d}`;
}

function inDays(n) {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return toIso(d);
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.semesters) && Array.isArray(saved.tasks)) return saved;
  } catch (err) {
  }
  return { semesters: [], tasks: [] };
}

let deadlineAlertNotice = "";

function loadDeadlineAlertsEnabled() {
  try {
    return localStorage.getItem(DEADLINE_ALERTS_STORAGE_KEY) === "true";
  } catch (err) {
    console.error("Could not load the deadline alert setting.", err);
    deadlineAlertNotice = "The deadline alert setting could not be loaded.";
    return false;
  }
}

function saveDeadlineAlertsEnabled(enabled) {
  try {
    localStorage.setItem(DEADLINE_ALERTS_STORAGE_KEY, String(enabled));
    deadlineAlertNotice = "";
    return true;
  } catch (err) {
    console.error("Could not save the deadline alert setting.", err);
    deadlineAlertNotice = "The alert setting could not be saved in this browser.";
    return false;
  }
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
  }
}

let state = load();
let studyTimerNotice = "";
let profileNotice = "";
let deadlineAlertsEnabled = loadDeadlineAlertsEnabled();
let deadlineAudioContext = null;
let deadlineSoundPending = false;

function emptyStudyTimer() {
  return { sessionElapsedMs: 0, totalStudyMs: 0, startedAt: null };
}

function emptyProfile() {
  return { name: "", institution: "", program: "", semester: "" };
}

function loadProfile() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (raw === null) return emptyProfile();

    const saved = JSON.parse(raw);
    if (
      saved &&
      typeof saved.name === "string" &&
      typeof saved.institution === "string" &&
      typeof saved.program === "string" &&
      typeof saved.semester === "string"
    ) {
      return saved;
    }

    throw new Error("Saved profile data is invalid.");
  } catch (err) {
    console.error("Could not load the saved profile.", err);
    profileNotice = "Saved profile information could not be loaded.";
    return emptyProfile();
  }
}

let profile = loadProfile();

function persistProfile() {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
    profileNotice = "";
    return true;
  } catch (err) {
    console.error("Could not save the profile.", err);
    profileNotice = "Profile information could not be saved in this browser.";
    return false;
  }
}

function clearSavedProfile() {
  try {
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    profileNotice = "";
    return true;
  } catch (err) {
    console.error("Could not clear the saved profile.", err);
    profileNotice = "Profile information could not be cleared from this browser.";
    return false;
  }
}

function loadStudyTimer() {
  try {
    const raw = localStorage.getItem(STUDY_TIMER_STORAGE_KEY);
    if (raw === null) return emptyStudyTimer();

    const saved = JSON.parse(raw);
    if (
      saved &&
      Number.isFinite(saved.sessionElapsedMs) && saved.sessionElapsedMs >= 0 &&
      Number.isFinite(saved.totalStudyMs) && saved.totalStudyMs >= 0 &&
      (saved.startedAt === null || (Number.isFinite(saved.startedAt) && saved.startedAt >= 0))
    ) {
      return saved;
    }

    throw new Error("Saved study timer data is invalid.");
  } catch (err) {
    console.error("Could not load saved study time.", err);
    studyTimerNotice = "Saved study time could not be loaded.";
    return emptyStudyTimer();
  }
}

let studyTimer = loadStudyTimer();

function calcCourses(courses) {
  let credits = 0;
  let points = 0;
  for (const c of courses) {
    const cr = Number(c.credits);
    if (!isGrade(c.grade) || !(cr > 0)) continue;
    credits += cr;
    points += cr * GRADES[c.grade];
  }
  return { credits, points, gpa: credits > 0 ? points / credits : null };
}

function calcTotal() {
  let credits = 0;
  let points = 0;
  for (const sem of state.semesters) {
    const r = calcCourses(sem.courses);
    credits += r.credits;
    points += r.points;
  }
  return { credits, points, cgpa: credits > 0 ? points / credits : null };
}

function taskDueTime(task) {
  return task.dueTime || "23:59";
}

function deadlineDateTime(isoDate, time = "23:59") {
  const [y, m, d] = isoDate.split("-").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  return new Date(y, m - 1, d, hours, minutes);
}

function calendarDaysLeft(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  const due = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due - today) / 86400000);
}

function daysLeft(isoDate, time = "23:59") {
  const days = calendarDaysLeft(isoDate);
  if (days === 0 && deadlineDateTime(isoDate, time) <= new Date()) return -1;
  return days;
}

function dueInfo(days, isOverdueToday = false) {
  if (days < 0 && isOverdueToday) return { text: "Overdue", cls: "overdue" };
  if (days < 0)   return { text: `${-days} day${days === -1 ? "" : "s"} overdue`, cls: "overdue" };
  if (days === 0) return { text: "Due today", cls: "urgent" };
  if (days === 1) return { text: "Tomorrow", cls: "urgent" };
  if (days <= 3)  return { text: `in ${days} days`, cls: "soon" };
  return { text: `in ${days} days`, cls: "" };
}

function formatDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function formatDeadline(task) {
  const [hours, minutes] = taskDueTime(task).split(":").map(Number);
  const time = new Date(2000, 0, 1, hours, minutes).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit"
  });
  return `${formatDate(task.due)} · ${time}`;
}

function renderDeadlineAlertControls(message) {
  const button = $("#deadlineAlertToggle");
  const status = $("#deadlineAlertStatus");

  if (!("Notification" in window)) {
    button.disabled = true;
    button.textContent = "Notifications unavailable";
    status.textContent = "This browser does not support desktop notifications.";
    return;
  }

  button.disabled = false;
  button.textContent =
    deadlineAlertsEnabled && Notification.permission === "granted"
      ? "Turn off deadline alerts"
      : "Enable deadline alerts";

  if (message) {
    status.textContent = message;
  } else if (Notification.permission === "denied") {
    status.textContent = "Notifications are blocked. Allow them for this site in your browser settings.";
  } else if (deadlineAlertNotice) {
    status.textContent = deadlineAlertNotice;
  } else if (deadlineAlertsEnabled && Notification.permission === "granted") {
    status.textContent = "Deadline alerts are on. A notification and sound will play at the set deadline time.";
  } else {
    status.textContent = "Alerts are off. Enable them to get a notification and sound at the set deadline time.";
  }
}

function unlockDeadlineSound() {
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) return false;

  try {
    if (!deadlineAudioContext) deadlineAudioContext = new AudioContextConstructor();
    if (deadlineAudioContext.state === "suspended") {
      deadlineAudioContext.resume()
        .then(() => {
          if (deadlineSoundPending) playDeadlineSound();
        })
        .catch((err) => {
          console.error("Could not enable the deadline alert sound.", err);
          renderDeadlineAlertControls("Notifications are enabled, but the sound could not be started.");
        });
    } else if (deadlineSoundPending) {
      playDeadlineSound();
    }
    return true;
  } catch (err) {
    console.error("Could not initialize the deadline alert sound.", err);
    return false;
  }
}

function playDeadlineSound() {
  if (!deadlineAudioContext || deadlineAudioContext.state !== "running") {
    deadlineSoundPending = true;
    return;
  }

  const playTone = () => {
    try {
      deadlineSoundPending = false;
      const startAt = deadlineAudioContext.currentTime;
      const oscillator = deadlineAudioContext.createOscillator();
      const gain = deadlineAudioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, startAt);
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.4);
      oscillator.connect(gain);
      gain.connect(deadlineAudioContext.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 0.4);
    } catch (err) {
      console.error("Could not play the deadline alert sound.", err);
      renderDeadlineAlertControls("The deadline notification appeared, but its sound could not be played.");
    }
  };

  if (deadlineAudioContext.state === "running") {
    playTone();
  } else {
    deadlineAudioContext.resume().then(playTone).catch((err) => {
      console.error("Could not resume the deadline alert sound.", err);
      renderDeadlineAlertControls("The deadline notification appeared, but its sound could not be played.");
    });
  }
}

function checkDeadlineNotifications() {
  if (!deadlineAlertsEnabled || !("Notification" in window) || Notification.permission !== "granted") return;

  const now = new Date();
  let sentNotification = false;
  for (const task of state.tasks) {
    const dueTime = taskDueTime(task);
    const deadlineKey = `${task.due}T${dueTime}`;
    if (
      task.done ||
      calendarDaysLeft(task.due) !== 0 ||
      deadlineDateTime(task.due, dueTime) > now ||
      task.notifiedOn === deadlineKey
    ) continue;

    try {
      const notification = new Notification(`${task.type} deadline reached`, {
        body: task.title,
        tag: `deadline-${task.id}`
      });
      notification.onclick = () => window.focus();
      task.notifiedOn = deadlineKey;
      save();
      sentNotification = true;
    } catch (err) {
      console.error("Could not show a deadline notification.", err);
      renderDeadlineAlertControls("A deadline notification could not be shown. Check your browser notification settings.");
      break;
    }
  }
  if (sentNotification) playDeadlineSound();
}

async function toggleDeadlineAlerts() {
  if (!("Notification" in window)) {
    renderDeadlineAlertControls("This browser does not support desktop notifications.");
    return;
  }

  if (deadlineAlertsEnabled && Notification.permission === "granted") {
    deadlineAlertsEnabled = false;
    const saved = saveDeadlineAlertsEnabled(false);
    renderDeadlineAlertControls(
      saved ? "Deadline alerts are off." : "Alerts are off for this tab, but the setting could not be saved."
    );
    return;
  }

  const soundAvailable = unlockDeadlineSound();
  let permission = Notification.permission;
  if (permission === "default") {
    try {
      permission = await Notification.requestPermission();
    } catch (err) {
      console.error("Could not request notification permission.", err);
      renderDeadlineAlertControls("Could not request notification permission. Check your browser settings.");
      return;
    }
  }

  if (permission !== "granted") {
    renderDeadlineAlertControls(
      permission === "denied"
        ? "Notifications are blocked. Allow them for this site in your browser settings."
        : "Allow notifications in the browser prompt to enable deadline alerts."
    );
    return;
  }

  deadlineAlertsEnabled = true;
  const saved = saveDeadlineAlertsEnabled(true);
  const message = !soundAvailable
    ? "Deadline notifications are on, but this browser does not support the alert sound."
    : saved
      ? "Deadline notifications and sound are on."
      : "Alerts are on for this tab, but the setting could not be saved.";
  renderDeadlineAlertControls(message);
  checkDeadlineNotifications();
}

function courseRow(c) {
  const options =
    `<option value="">–</option>` +
    Object.keys(GRADES)
      .map((g) => `<option value="${g}"${g === c.grade ? " selected" : ""}>${g}</option>`)
      .join("");

  return `
    <div class="course" data-course="${c.id}">
      <input class="c-name" data-field="name" value="${esc(c.name)}" placeholder="Course name" aria-label="Course name">
      <input data-field="credits" type="number" min="0" max="10" step="0.5" value="${esc(c.credits)}" aria-label="Credits">
      <select data-field="grade" aria-label="Grade">${options}</select>
      <button class="icon" data-act="delCourse" title="Delete course" aria-label="Delete course">✕</button>
    </div>`;
}

function renderSemesters() {
  const box = $("#semesters");

  if (state.semesters.length === 0) {
    box.innerHTML = `<p class="empty">No semesters yet. Add one below, or <button class="link" data-act="sample">load sample data</button>.</p>`;
    return;
  }

  box.innerHTML = state.semesters
    .map(
      (sem) => `
    <section class="sem" data-sem="${sem.id}">
      <div class="sem-head">
        <input class="sem-name" data-field="semName" value="${esc(sem.name)}" aria-label="Semester name">
        <span class="pill">GPA <strong data-gpa-for="${sem.id}">–</strong></span>
        <button class="icon" data-act="delSem" title="Delete semester" aria-label="Delete semester">✕</button>
      </div>
      ${sem.courses.map(courseRow).join("")}
      <button class="ghost" data-act="addCourse">+ Add course</button>
    </section>`
    )
    .join("");
}

function renderTasks() {
  const box = $("#tasks");

  if (state.tasks.length === 0) {
    box.innerHTML = `<li class="empty">No deadlines yet. Add an exam or assignment above.</li>`;
    return;
  }

  const sorted = [...state.tasks].sort((a, b) =>
    Number(a.done) - Number(b.done) ||
    a.due.localeCompare(b.due) ||
    taskDueTime(a).localeCompare(taskDueTime(b))
  );

  box.innerHTML = sorted
    .map((t) => {
      const days = daysLeft(t.due, taskDueTime(t));
      const info = dueInfo(days, days < 0 && calendarDaysLeft(t.due) === 0);
      const cls = t.done ? "done" : info.cls;
      return `
      <li class="task ${cls}" data-task="${t.id}">
        <input type="checkbox" data-act="toggleTask" ${t.done ? "checked" : ""} aria-label="Mark as done">
        <div class="t-main">
          <span class="t-title">${esc(t.title)}</span>
          <span class="t-meta">${esc(t.type)} · ${formatDeadline(t)}</span>
        </div>
        <span class="badge">${t.done ? "Done" : info.text}</span>
        <button class="icon" data-act="delTask" title="Delete" aria-label="Delete task">✕</button>
      </li>`;
    })
    .join("");
}


// ========================================
// UPCOMING DEADLINES
// ========================================

function renderUpcomingDeadlines() {
  const box = $("#upcomingDeadlines");

  // Safety check: stop if the HTML section does not exist
  if (!box) return;

  // Get incomplete tasks due today or in the future
  const upcoming = state.tasks
    .filter((task) => !task.done && daysLeft(task.due, taskDueTime(task)) >= 0)
    .sort((a, b) => a.due.localeCompare(b.due) || taskDueTime(a).localeCompare(taskDueTime(b)))
    .slice(0, 3);

  // Show empty message if there are no upcoming deadlines
  if (upcoming.length === 0) {
    box.innerHTML = `
      <div class="empty-deadlines">
        <span>📅</span>
        <p>No upcoming deadlines yet.</p>
        <a href="#assignments">Add your first task</a>
      </div>
    `;
    return;
  }

  // Render upcoming task cards
  box.innerHTML = upcoming.map((task) => {
    const days = daysLeft(task.due, taskDueTime(task));

    let status = "normal";
    let statusText = `Due in ${days} days`;

    if (days === 0) {
      status = "today";
      statusText = "Due today";
    } else if (days === 1) {
      status = "soon";
      statusText = "Due tomorrow";
    } else if (days <= 3) {
      status = "soon";
      statusText = `Due in ${days} days`;
    }

    return `
      <article class="deadline-card">
        <span class="deadline-type">${esc(task.type)}</span>
        <h3>${esc(task.title)}</h3>
        <p class="deadline-date">${esc(formatDeadline(task))}</p>
        <p class="deadline-status ${status}">${statusText}</p>
      </article>
    `;
  }).join("");
}


function updateNumbers() {
  const total = calcTotal();
  $("#sumCgpa").textContent = fmt(total.cgpa);
  $("#sumCredits").textContent = String(Math.round(total.credits * 100) / 100);
  $("#sumSems").textContent = state.semesters.length;
  $("#sumPending").textContent = state.tasks.filter((t) => !t.done).length;

  document.querySelectorAll("[data-gpa-for]").forEach((el) => {
    const sem = state.semesters.find((s) => s.id === el.dataset.gpaFor);
    el.textContent = sem ? fmt(calcCourses(sem.courses).gpa) : "–";
  });

  updateWhatIf(total);
}

function updateWhatIf(total) {
  const nextCredits = parseFloat($("#wiCredits").value);
  const expected = parseFloat($("#wiGpa").value);
  const target = parseFloat($("#wiTarget").value);
  const projected = $("#wiProjected");
  const needed = $("#wiNeeded");

  if (!(total.credits > 0)) {
    projected.textContent = needed.textContent = "Add graded courses first";
    return;
  }

  if (nextCredits > 0 && expected >= 0 && expected <= 4) {
    projected.textContent = fmt((total.points + nextCredits * expected) / (total.credits + nextCredits));
  } else {
    projected.textContent = "–";
  }

  if (nextCredits > 0 && target > 0 && target <= 4) {
    const need = (target * (total.credits + nextCredits) - total.points) / nextCredits;
    if (need <= 0) {
      needed.textContent = "Any GPA works";
    } else if (need > 4) {
      needed.textContent = `Not reachable (needs ${need.toFixed(2)})`;
    } else {
      needed.textContent = (Math.ceil(need * 100 - 1e-9) / 100).toFixed(2);
    }
  } else {
    needed.textContent = "–";
  }
}


function render() {
  renderSemesters();
  renderTasks();
  renderUpcomingDeadlines();
  updateNumbers();
}

function saveStudyTimer() {
  try {
    localStorage.setItem(STUDY_TIMER_STORAGE_KEY, JSON.stringify(studyTimer));
    studyTimerNotice = "";
    return true;
  } catch (err) {
    console.error("Could not save study time.", err);
    studyTimerNotice = "Study time could not be saved in this browser.";
    return false;
  }
}

function getStudySessionMs() {
  if (studyTimer.startedAt === null) return studyTimer.sessionElapsedMs;
  return studyTimer.sessionElapsedMs + Math.max(0, Date.now() - studyTimer.startedAt);
}

function formatStudyDuration(milliseconds) {
  const totalSeconds = Math.floor(Math.max(0, milliseconds) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map((value) => String(value).padStart(2, "0")).join(":");
}

function renderStudyTimer(message) {
  const sessionMs = getStudySessionMs();
  const isRunning = studyTimer.startedAt !== null;

  $("#studyTimerDisplay").textContent = formatStudyDuration(sessionMs);
  $("#totalStudyTime").textContent = formatStudyDuration(studyTimer.totalStudyMs);
  $("#studyStart").disabled = isRunning;
  $("#studyPause").disabled = !isRunning;
  $("#studyStop").disabled = sessionMs === 0;

  $("#studyTimerStatus").textContent =
    message ||
    studyTimerNotice ||
    (isRunning
      ? "Study session in progress."
      : sessionMs > 0
        ? "Session paused. Start to continue or stop to save it."
        : "Ready to start your first study session.");
}

function renderProfile(message) {
  $("#profileName").value = profile.name;
  $("#profileInstitution").value = profile.institution;
  $("#profileProgram").value = profile.program;
  $("#profileSemester").value = profile.semester;
  $("#welcomeTitle").textContent = profile.name
    ? `Welcome, ${profile.name}!`
    : "Welcome to StudySphere!";
  const status = $("#profileStatus");
  const hasSavedProfile = Boolean(profile.name);
  const hasError = Boolean(profileNotice);
  status.classList.toggle("is-saved", hasSavedProfile && !hasError);
  status.classList.toggle("is-error", hasError);
  const statusText =
    message ||
    profileNotice ||
    (profile.name
      ? "Your profile is saved only in this browser."
      : "Only the details you choose to add are saved in this browser.");
  status.textContent = hasSavedProfile && !hasError ? `✓ ${statusText}` : statusText;
}

const findSem = (id) => state.semesters.find((s) => s.id === id);
const newCourse = () => ({ id: uid(), name: "", credits: 3, grade: "" });

$("#semForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#newSem").value.trim() || `Semester ${state.semesters.length + 1}`;
  state.semesters.push({ id: uid(), name, courses: [newCourse()] });
  $("#newSem").value = "";
  save();
  render();
});

$("#taskForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const title = $("#taskTitle").value.trim();
  const due = $("#taskDate").value;
  const dueTime = $("#taskTime").value;
  if (!title || !due || !dueTime) return;
  state.tasks.push({ id: uid(), title, type: $("#taskType").value, due, dueTime, done: false });
  $("#taskTitle").value = "";
  save();
  render();
  checkDeadlineNotifications();
});

$("#profileForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const name = $("#profileName").value.trim();
  if (!name) {
    $("#profileName").value = "";
    $("#profileName").focus();
    $("#profileStatus").textContent = "Enter your name before saving.";
    return;
  }

  profile = {
    name,
    institution: $("#profileInstitution").value.trim(),
    program: $("#profileProgram").value.trim(),
    semester: $("#profileSemester").value.trim()
  };
  const saved = persistProfile();
  renderProfile(saved ? "Profile saved in this browser." : "");
});

$("#profileForm").addEventListener("input", () => {
  const status = $("#profileStatus");
  status.classList.remove("is-saved", "is-error");
  status.textContent = "Unsaved changes. Select Save Profile to keep them.";
});

$("#clearProfile").addEventListener("click", () => {
  profile = emptyProfile();
  const cleared = clearSavedProfile();
  renderProfile(cleared ? "Profile cleared from this browser." : "");
});

document.addEventListener("input", (e) => {
  const field = e.target.dataset.field;
  if (!field) return;

  const semEl = e.target.closest("[data-sem]");
  const sem = semEl && findSem(semEl.dataset.sem);
  if (!sem) return;

  if (field === "semName") {
    sem.name = e.target.value;
  } else {
    const courseEl = e.target.closest("[data-course]");
    const course = sem.courses.find((c) => c.id === courseEl.dataset.course);
    course[field] = e.target.value;
  }
  save();
  updateNumbers();
});

["#wiCredits", "#wiGpa", "#wiTarget"].forEach((id) => {
  $(id).addEventListener("input", () => updateWhatIf(calcTotal()));
});

document.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-act]");
  if (!btn) return;
  const act = btn.dataset.act;

  if (act === "addCourse") {
    const sem = findSem(btn.closest("[data-sem]").dataset.sem);
    const course = newCourse();
    sem.courses.push(course);
    save();
    render();
    document.querySelector(`[data-course="${course.id}"] .c-name`).focus();
  }

  if (act === "delCourse") {
    const sem = findSem(btn.closest("[data-sem]").dataset.sem);
    const courseId = btn.closest("[data-course]").dataset.course;
    sem.courses = sem.courses.filter((c) => c.id !== courseId);
    save();
    render();
  }

  if (act === "delSem") {
    const sem = findSem(btn.closest("[data-sem]").dataset.sem);
    if (confirm(`Delete "${sem.name}" and all its courses?`)) {
      state.semesters = state.semesters.filter((s) => s.id !== sem.id);
      save();
      render();
    }
  }

  if (act === "toggleTask") {
    const task = state.tasks.find((t) => t.id === btn.closest("[data-task]").dataset.task);
    task.done = btn.checked;
    save();
    render();
  }

  if (act === "delTask") {
    const id = btn.closest("[data-task]").dataset.task;
    state.tasks = state.tasks.filter((t) => t.id !== id);
    save();
    render();
  }

  if (act === "exportCourses") exportCourses();
  if (act === "exportTasks") exportTasks();
  if (act === "sample") loadSample();

  if (act === "reset") {
    if (confirm("Delete all semesters, deadlines, study time, and profile information? This cannot be undone.")) {
      state = { semesters: [], tasks: [] };
      save();
      render();
      studyTimer = emptyStudyTimer();
      saveStudyTimer();
      renderStudyTimer();
      profile = emptyProfile();
      const profileCleared = clearSavedProfile();
      renderProfile(profileCleared ? "All profile information has been reset." : "");
    }
  }
});

function downloadCsv(filename, rows) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          let text = String(value);
          if (/^[=+\-@]/.test(text)) text = "'" + text;
          return `"${text.replace(/"/g, '""')}"`;
        })
        .join(",")
    )
    .join("\r\n");

  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

function exportCourses() {
  const rows = [["Semester", "Course", "Credits", "Grade", "Grade point"]];
  for (const sem of state.semesters) {
    for (const c of sem.courses) {
      rows.push([sem.name, c.name, c.credits, c.grade || "", isGrade(c.grade) ? GRADES[c.grade].toFixed(2) : ""]);
    }
  }
  downloadCsv("courses.csv", rows);
}

function exportTasks() {
  const rows = [["Title", "Type", "Deadline", "Status", "Days left"]];
  for (const t of state.tasks) {
    rows.push([
      t.title,
      t.type,
      `${t.due} ${taskDueTime(t)}`,
      t.done ? "Done" : "Pending",
      t.done ? "" : daysLeft(t.due, taskDueTime(t))
    ]);
  }
  downloadCsv("deadlines.csv", rows);
}

function loadSample() {
  const hasData = state.semesters.length > 0 || state.tasks.length > 0;
  if (hasData && !confirm("Replace your current data with sample data?")) return;

  const course = (name, credits, grade) => ({ id: uid(), name, credits, grade });
  state = {
    semesters: [
      {
        id: uid(),
        name: "Sample Semester 1",
        courses: [
          course("Programming Fundamentals", 3, "A"),
          course("Discrete Mathematics", 3, "B+"),
          course("Physics", 3, "A-"),
          course("English Composition", 3, "A+")
        ]
      },
      {
        id: uid(),
        name: "Sample Semester 2 (in progress)",
        courses: [
          course("Data Structures", 3, "A"),
          course("Digital Logic", 3, "B"),
          course("Web Programming", 3, "A+"),
          course("Algorithms", 3, "")
        ]
      }
    ],
    tasks: [
      { id: uid(), title: "Data Structures quiz", type: "Quiz", due: inDays(1), done: false },
      { id: uid(), title: "Web project submission", type: "Project", due: inDays(4), done: false },
      { id: uid(), title: "Digital Logic midterm", type: "Exam", due: inDays(9), done: false }
    ]
  };
  save();
  render();
}

$("#taskDate").value = toIso(new Date());
$("#taskTime").value = "23:59";
render();
renderProfile();
renderDeadlineAlertControls();
checkDeadlineNotifications();
setInterval(() => {
  checkDeadlineNotifications();
  renderTasks();
  renderUpcomingDeadlines();
}, 60_000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    checkDeadlineNotifications();
    renderTasks();
    renderUpcomingDeadlines();
  }
});
document.addEventListener("pointerdown", () => {
  if (deadlineAlertsEnabled) unlockDeadlineSound();
}, { once: true });
document.addEventListener("keydown", () => {
  if (deadlineAlertsEnabled) unlockDeadlineSound();
}, { once: true });
$("#deadlineAlertToggle").addEventListener("click", () => {
  toggleDeadlineAlerts();
});

$("#studyStart").addEventListener("click", () => {
  if (studyTimer.startedAt !== null) return;
  studyTimer.startedAt = Date.now();
  const saved = saveStudyTimer();
  renderStudyTimer(saved ? "Study session started." : "");
});

$("#studyPause").addEventListener("click", () => {
  if (studyTimer.startedAt === null) return;
  studyTimer.sessionElapsedMs = getStudySessionMs();
  studyTimer.startedAt = null;
  const saved = saveStudyTimer();
  renderStudyTimer(saved ? "Study session paused." : "");
});

$("#studyStop").addEventListener("click", () => {
  const sessionMs = getStudySessionMs();
  if (sessionMs === 0) return;

  studyTimer.totalStudyMs += sessionMs;
  studyTimer.sessionElapsedMs = 0;
  studyTimer.startedAt = null;
  const saved = saveStudyTimer();
  renderStudyTimer(saved ? "Session saved to total study time." : "");
});

renderStudyTimer();
setInterval(renderStudyTimer, 1000);