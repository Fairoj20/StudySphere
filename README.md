# StudySphere — Your Academic World 🎓

**A personal academic management and study-time tracking platform.**

StudySphere helps students manage academic records, calculate GPA and CGPA, organize deadlines, and track study time from one dashboard. It is built with HTML, CSS, and vanilla JavaScript and is currently under active development.

## Features

### Available now

- **CGPA Calculator** — Add semesters, courses, credits, and grades to calculate semester GPA and overall CGPA.
- **What-if CGPA Calculator** — Estimate a projected CGPA and the GPA needed to reach a target.
- **Assignments & Deadlines** — Add, complete, and remove assignments, quizzes, exams, projects, and other tasks.
- **Upcoming Deadlines** — See a quick view of upcoming incomplete tasks.
- **Academic Overview** — View CGPA, completed credits, semesters, and pending tasks.
- **Study Session Timer** — Use Start, Pause, and Stop to track elapsed study time. Completed sessions add to a cumulative total; individual session history is not available yet.
- **Personal Profile** — Save a name, institution, department/program, and semester to personalize the dashboard greeting.
- **CSV Export** — Export course records and deadline tasks.
- **Sample Data** — Load example academic records and tasks to explore the dashboard.

### Planned features

- Daily and weekly study schedules.
- Individual study session history.
- Academic goals and progress tracking.
- Academic performance charts and analytics.
- Notes and study resources.
- Study timer improvement: stop counting time while the browser is closed.

### Future ideas

- Pomodoro focus timer.
- Weekly and monthly study reports.
- Productivity insights and study recommendations.
- Cloud database and data synchronization.
- User sign-up, secure login, and cross-device access.

Planned and future features are not available yet; no release dates are promised.

## Screenshots

### Homepage

![Homepage Desktop](screenshots/homepage-dektop.png)

![Homepage Mobile](screenshots/homepage-mobile.png)

### Dashboard

![Dashboard Overview Desktop](screenshots/dashboard-desktop1.png)

![Academic Records and Deadlines Desktop](screenshots/dashboard-desktop2.png)
![Dashboard Overview Desktop](screenshots/dashboard-desktop3.png)

![Dashboard Mobile](screenshots/dashboard-mobile.png)

## Technologies

| Technology | Purpose |
| --- | --- |
| HTML5 | Page structure |
| CSS3 | Styling and responsive layouts |
| JavaScript | Dashboard, calculators, timers, and interactions |
| Browser LocalStorage | Saving profile and application data in the current browser |
| Git and GitHub | Version control and source hosting |
| GitHub Pages | Live demo hosting |

## Project structure

```text
StudySphere/
├── index.html
├── dashboard.html
├── css/
│   └── style.css
├── js/
│   └── script.js
├── screenshots/
│   ├── homepage-dektop.png
│   ├── homepage-mobile.png
│   ├── dashboard-desktop1.png
│   ├── dashboard-desktop2.png
│   ├── dashboard-desktop3.png
│   └── dashboard-mobile.png
└── README.md
```

## Getting started

1. Clone the repository:

   ```bash
   git clone https://github.com/Fairoj20/StudySphere.git
   ```

2. Open the project folder:

   ```bash
   cd StudySphere
   ```

3. Open `index.html` with the VS Code Live Server extension. No package installation or build step is required.

## Data and privacy

- Academic records, tasks, the study timer, and profile details are saved in browser LocalStorage.
- Data stays in the current browser and is not uploaded to a server or synchronized between browsers/devices.
- The profile is for personalization only; it is **not** an account or password-protected login. Do not store passwords or sensitive IDs.
- Clearing browser storage may permanently remove saved data.
- CSV export currently covers courses and tasks; it does not export profile details or study-time totals.
- This is a known limitation of the current version, and it is planned to be improved so that time while the browser is closed is not counted.
- **Reset All Data** clears academic records, tasks, the study timer, and profile information.

## Live demo and source

- [Explore StudySphere](https://fairoj20.github.io/StudySphere/)
- [View the GitHub repository](https://github.com/Fairoj20/StudySphere)

## Project status

**Under active development.** Features and documentation may change as the project grows.

## Author

**Fairoj Salim**

[GitHub](https://github.com/Fairoj20) · [LinkedIn](https://www.linkedin.com/in/fairoj-salim-3402b9365/)

---

*StudySphere — Organize your academics. Track your progress. Shape your future.*
