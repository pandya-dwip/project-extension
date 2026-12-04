// Clair — js/tour.js: Interactive First-Time User Onboarding & Product Tour.
// Spotlights actual interactive page components, navigates live between views,
// summarizes every page's purpose, key features, and workflow tips.

const ClairTour = (() => {
  const STORAGE_KEY = 'clair_tour_completed';
  const PREF_KEY = 'tour_completed';

  const STEPS = [
    {
      view: 'dashboard',
      category: 'Overview',
      title: 'Dashboard',
      spotLabel: 'Metrics, Releases & Velocity',
      icon: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
      target: '.db-grid, .db-container, #mainContent',
      what: 'Live metrics view combining monthly releases, weekly velocity, task pipeline status, and urgent items.',
      why: 'Gives QA leads, developers, and release managers an instant daily health snapshot.',
      features: [
        'Monthly Released versions timeline',
        'Weekly Tasks Completed velocity chart',
        'Task Status breakdown & urgent alerts',
        'Upcoming releases & QA coverage summary'
      ],
      tip: 'Use the month arrows on Released and Velocity cards to compare weekly delivery trends.'
    },
    {
      view: 'projects',
      category: 'Work Items',
      title: 'Projects',
      spotLabel: 'Project Cards, URLs & Environments',
      icon: `<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>`,
      target: '.project-list, .projects-kanban-board, .rpa-empty, #mainContent',
      what: 'Central workspace organizing Web and Mobile products, environment URLs, versions, and team links.',
      why: 'Keeps tasks, test cases, releases, and Jira keys grouped per product in one place.',
      features: [
        'Card Grid & Status Kanban views',
        'Staging, UAT & Prod URLs + test logins',
        'Web or Android + iOS version tracking',
        'Direct Jira project key linking'
      ],
      tip: 'Click any project card to open Overview — copy staging credentials or open Jira links in 1 click.'
    },
    {
      view: 'tasks',
      category: 'Work Items',
      title: 'Tasks & QA Closing',
      spotLabel: 'Drag-and-Drop Kanban Board',
      icon: `<path d="M9 12l2 2 4-4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 9h18"/>`,
      target: '.tk-board, .filters-bar, #mainContent',
      what: 'Four-column Kanban board (To-Do, In Progress, On Hold, Done) for dev tasks and Jira QA closing.',
      why: 'Turns daily tickets and Ready-for-QA handoffs into trackable tasks with clear ownership.',
      features: [
        'Drag & drop cards across status columns',
        'Filter by project, dev, priority, or due date',
        'Auto-generated Ready-for-QA checklists',
        'Verify & Close, Still Open, or Reopen to Jira'
      ],
      tip: 'Paste screenshots with Ctrl+V inside a QA Ticket Closing task to attach them to Jira automatically.'
    },
    {
      view: 'calendar',
      category: 'Work Items',
      title: 'Calendar',
      spotLabel: 'Monthly Delivery Schedule',
      icon: `<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>`,
      target: '.calendar-grid-container, #mainContent',
      what: 'Monthly schedule grid plotting task start/due ranges and planned release dates across projects.',
      why: 'Spots deadline clusters and release overlaps early before launch week.',
      features: [
        'Color-coded task bars by deadline',
        'Planned release & deadline markers',
        'Side agenda panel for any clicked date',
        'Project & priority filter controls'
      ],
      tip: 'Click any calendar day to inspect all scheduled tasks and releases in the right agenda panel.'
    },
    {
      view: 'timeline',
      category: 'Work Items',
      title: 'Timeline / Gantt',
      spotLabel: 'Interactive Gantt & Milestones',
      icon: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="8" x2="13" y2="8" stroke-width="2.2"/><line x1="10" y1="12" x2="18" y2="12" stroke-width="2.2"/><line x1="6" y1="16" x2="14" y2="16" stroke-width="2.2"/>`,
      target: '.tl-main-container, #mainContent',
      what: 'Horizontal Gantt timeline mapping project spans, task schedules, developer loads, and releases.',
      why: 'Ideal for sprint planning and balancing parallel work across products and developers.',
      features: [
        'Group rows By Project or By Developer',
        'Zoom across Days, Weeks, or Months',
        'Live Today marker & Expand/Collapse All',
        'Clickable release milestone diamonds'
      ],
      tip: 'Switch to "By Developer" during standups to quickly spot team members overloaded across projects.'
    },
    {
      view: 'notes',
      category: 'Work Items',
      title: 'Notes',
      spotLabel: 'Folder Tree & Markdown Editor',
      icon: `<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>`,
      target: '.notes-container, #mainContent',
      what: 'Three-pane Markdown knowledge base organizing project folders, subfolders, and technical notes.',
      why: 'Keeps QA runbooks, test credentials, and meeting notes right next to each project.',
      features: [
        'Project → nested Folder tree → Editor',
        'Rich Markdown formatting toolbar',
        'Instant Edit & live Preview toggle',
        'Local SQLite save + cloud sync backup'
      ],
      tip: 'Keep dedicated folders per project for API Docs, QA Credentials, and Regression Checklists.'
    },
    {
      view: 'tests',
      category: 'Work Items',
      title: 'Project Insights',
      spotLabel: 'Issue & Feedback Triage Board',
      icon: `<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12l2 2 4-4"/>`,
      target: '.test-kanban-board, .filters-bar, #mainContent',
      what: 'Categorized triage board for capturing bugs, edge-case findings, UX observations, and ideas.',
      why: 'Logs QA findings immediately without cluttering active sprint tasks until triaged.',
      features: [
        'Grouped by Issue, Bug, Observation & Idea',
        'Assigned vs Yet-to-be-assigned queue',
        'Filter by project, dev & resolution state',
        'Quick promotion into tracked tasks'
      ],
      tip: 'Review "Yet to be assigned" items before sprint planning so valid issues become scheduled work.'
    },
    {
      view: 'testcases',
      category: 'Quality & Testing',
      title: 'Test Case Management',
      spotLabel: 'Project Test Suites & Coverage',
      icon: `<path d="M9 3v7.2a4 4 0 01-1.3 2.9l-3.4 3.1A2 2 0 005.7 20h12.6a2 2 0 001.4-3.8l-3.4-3.1A4 4 0 0115 10.2V3"/><path d="M6 3h12M12 3v7M8.5 13h7"/>`,
      target: '.tch-grid, .tch-empty-list, .tco-grid, .rpa-empty, #mainContent',
      what: 'QA suite repository managing test modules, scenarios, expected results, and pass-rate coverage.',
      why: 'Keeps large regression suites repeatable, searchable, and auditable before every launch.',
      features: [
        'Per-project Pass Rate rings & failure metrics',
        'Hierarchical Test Modules & scenario tables',
        'Excel (.xlsx) & CSV import with auto-mapping',
        'Bulk Pass / Fail / Blocked execution updates'
      ],
      tip: 'Use "Import Excel" to convert existing QA spreadsheets into structured Clair suites in seconds.'
    },
    {
      view: 'releases',
      category: 'Release',
      title: 'Release Management',
      spotLabel: 'Release Pipeline & Builds',
      icon: `<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><polygon points="12 22.08 12 12 3 6.92 3 17.08 12 22.08"/><polygon points="12 22.08 21 17.08 21 6.92 12 12 12 22.08"/><polygon points="12 12 21 6.92 12 1.84 3 6.92 12 12"/>`,
      target: '.rl-groups, .rl-pipeline, .rpa-empty, #mainContent',
      what: 'Tracks release builds from Draft and Testing through Approved and Released with linked scope.',
      why: 'Maintains one clear record of what shipped in each version, when, and by whom.',
      features: [
        'Stage pipeline filter (Draft → Released)',
        'Work Items synced from Release Points',
        'Clickable Jira ticket chips in Details modal',
        'One-click stakeholder Release Notes export'
      ],
      tip: 'Click any release row to inspect clickable Jira chips, checklist readiness, and copy-ready notes.'
    },
    {
      view: 'releasepoints',
      category: 'Release',
      title: 'Release Points',
      spotLabel: 'Pre-Release Verification Checklists',
      icon: `<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>`,
      target: '.rpa-list, .rpa-empty, #mainContent',
      what: 'Expandable verification checklists pairing developer tasks and Jira tickets with upcoming builds.',
      why: 'Ensures every fix is verified pre-launch while auto-populating Release Work Items.',
      features: [
        'Import from Jira filtered by Assignee',
        'Live color-coded Jira status badges',
        'Bulk Add & Bulk Assign dev tools',
        'One-click Mark as Released & version bump'
      ],
      tip: 'In "Import from Jira", pick a specific Assignee to pull only their ready tickets into the checklist.'
    },
    {
      view: 'jira',
      category: 'Release',
      title: 'Jira Integration',
      spotLabel: 'Jira Sync Dashboard & Statuses',
      icon: `<path d="M12 2L2 12l10 10 10-10L12 2z"/><path d="M12 8l-4 4 4 4 4-4-4-4z"/>`,
      target: '.jd-qa, .jd-grid, .rpa-empty, #mainContent',
      what: 'Direct Jira Cloud dashboard showing project ticket counts, status mappings, and QA automation.',
      why: 'Creates Ready-for-QA closing tasks automatically and lets you update Jira inside Clair.',
      features: [
        '5x/day scheduled + manual RFQA auto-tasks',
        'Custom per-project Jira status mapping',
        'Inline ticket transitions & comment drawer',
        'Weekly QA Report & Reopen 2nd-RFQA alerts'
      ],
      tip: 'Tickets marked Reopen in a QA task trigger a fresh QA task once moved back to Ready for QA.'
    },
    {
      view: 'developers',
      category: 'System',
      title: 'Developers, Alerts & Activity',
      spotLabel: 'Team Roster & Project Mapping',
      icon: `<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>`,
      target: '.dev-table-card, .rpa-empty, #mainContent',
      what: 'Team roster mapping developers to projects, alongside 30s Notifications and the Activity audit log.',
      why: 'Routes synced Jira tickets to the right developer owner and logs all workspace history.',
      features: [
        'Map developers to assigned Clair projects',
        'Exact Jira name matching for auto-assign',
        '30s background Jira alert Notifications',
        'Chronological Activity log across modules'
      ],
      tip: 'Match each developer’s exact Jira display name so imported checklists and QA tasks auto-link.'
    },
    {
      view: 'settings',
      category: 'Power Tools',
      title: 'Cloud Sync, Shortcuts & Settings',
      spotLabel: 'Search, Backups & Preferences',
      icon: `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>`,
      target: '.topbar-right, .st-layout, #mainContent',
      what: 'Topbar utilities (Ctrl+K search, JSON backups, alerts, account sync) plus workspace Settings below.',
      why: 'Configures cloud backup, Light/Dark theme, Jira credentials, and visible sidebar modules.',
      features: [
        'Google/Email multi-account cloud sync',
        'Ctrl+K Command Palette & > quick actions',
        'Manual & daily automatic JSON backups',
        'Theme toggle, sidebar modules & QA rules'
      ],
      tip: 'Press Ctrl+K anywhere to jump views, run > New Task, or restart this tour anytime.'
    }
  ];

  let active = false;
  let stage = 'idle'; // 'idle' | 'welcome' | 'step'
  let activeSteps = [];
  let stepIndex = 0;
  let keyBound = false;
  let resizeBound = false;
  let settleTimer = null;

  const hasChromeStorage = () => typeof chrome !== 'undefined' && !!(chrome.storage && chrome.storage.local);

  const isCompleted = async () => {
    try {
      if (typeof ClairDB !== 'undefined' && (await ClairDB.getPref(PREF_KEY, '')) === 'true') return true;
    } catch (e) { /* ignore */ }
    if (hasChromeStorage()) {
      try {
        const res = await chrome.storage.local.get(STORAGE_KEY);
        if (res && res[STORAGE_KEY]) return true;
      } catch (e) { /* ignore */ }
    }
    try {
      if (localStorage.getItem(STORAGE_KEY) === 'true') return true;
    } catch (e) { /* ignore */ }
    return false;
  };

  const markCompleted = async () => {
    try {
      if (typeof ClairDB !== 'undefined') await ClairDB.setPref(PREF_KEY, 'true');
    } catch (e) { /* ignore */ }
    if (hasChromeStorage()) {
      try { await chrome.storage.local.set({ [STORAGE_KEY]: true }); } catch (e) { /* ignore */ }
    }
    try { localStorage.setItem(STORAGE_KEY, 'true'); } catch (e) { /* ignore */ }
  };

  const resolveActiveSteps = () => {
    const hidden = new Set((typeof state !== 'undefined' && state.hiddenModules) || []);
    const visible = STEPS.filter(s => !hidden.has(s.view));
    return visible.length ? visible : STEPS;
  };

  const ensureLayer = () => {
    let layer = document.getElementById('clairTourLayer');
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'clairTourLayer';
      layer.className = 'tour-layer';
      document.body.appendChild(layer);
    }
    return layer;
  };

  const clearNavHighlights = () => {
    document.querySelectorAll('.nav-item.tour-nav-active').forEach(el => el.classList.remove('tour-nav-active'));
  };

  const findTargetEl = (step) => {
    if (!step || !step.target) return document.getElementById('mainContent');
    const selectors = step.target.split(',').map(s => s.trim()).filter(Boolean);
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.width > 12 && r.height > 12) return el;
      }
    }
    return document.getElementById('mainContent');
  };

  const setDockOpen = (on) => {
    const cls = document.body && document.body.classList;
    if (!cls) return;
    if (on) cls.add('tour-dock-open');
    else cls.remove('tour-dock-open');
  };

  const positionPopoverAndSpotlight = () => {
    if (!active || stage !== 'step') return;
    const step = activeSteps[stepIndex];
    const layer = document.getElementById('clairTourLayer');
    const spot = document.getElementById('clairTourSpot');
    const spotTag = document.getElementById('clairTourSpotTag');
    if (!layer || !spot || !step) return;

    const target = findTargetEl(step);
    const pad = 8;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const isDesktopDock = vw >= 960;
    const safeRight = isDesktopDock ? vw - 356 : vw - 10;
    const safeBottom = isDesktopDock ? vh - 10 : vh - 290;

    if (!target) {
      spot.style.display = 'none';
      if (spotTag) spotTag.style.display = 'none';
      return;
    }

    const r = target.getBoundingClientRect();
    const sTop = Math.max(8, r.top - pad);
    const sLeft = Math.max(8, r.left - pad);
    const sWidth = Math.max(48, Math.min(safeRight - sLeft, r.width + pad * 2));
    const sHeight = Math.max(40, Math.min(safeBottom - sTop, r.height + pad * 2));

    spot.style.display = 'block';
    spot.style.top = `${Math.round(sTop)}px`;
    spot.style.left = `${Math.round(sLeft)}px`;
    spot.style.width = `${Math.round(sWidth)}px`;
    spot.style.height = `${Math.round(sHeight)}px`;

    if (spotTag) {
      spotTag.textContent = step.spotLabel || step.title;
      spotTag.style.display = 'inline-flex';
      const tagTop = sTop >= 36 ? sTop - 13 : sTop + 8;
      const maxTagLeft = Math.max(12, safeRight - 210);
      spotTag.style.top = `${Math.round(tagTop)}px`;
      spotTag.style.left = `${Math.round(Math.min(maxTagLeft, sLeft + 12))}px`;
    }
  };

  const renderTour = () => {
    const layer = ensureLayer();
    clearNavHighlights();

    if (stage === 'welcome') {
      setDockOpen(false);
      const hiddenCount = ((typeof state !== 'undefined' && state.hiddenModules) || []).length;
      const total = activeSteps.length;
      layer.innerHTML = `
        <div class="tour-backdrop" data-tour="skip"></div>
        <div class="tour-welcome-card" role="dialog" aria-modal="true" aria-label="Welcome to Clair Guided Tour">
          <div class="tour-welcome-badge">First-Time Walkthrough · ${total} Modules</div>
          <div class="tour-welcome-logo">
            <div class="logo-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20.5 10.7A7.5 7.5 0 1 0 20.5 21.3" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round"/>
                <path d="M22.2 12.1Q22.2 16 26.1 16Q22.2 16 22.2 19.9Q22.2 16 18.3 16Q22.2 16 22.2 12.1Z" fill="#ffffff"/>
              </svg>
            </div>
            <div>
              <h2>Welcome to Clair</h2>
              <p>Let’s walk through every module on live pages — highlighting boards, charts, checklists, and shortcuts so you feel at home immediately.</p>
            </div>
          </div>

          <div class="tour-welcome-grid">
            <div class="tour-wg-item"><strong>Projects, Tasks &amp; Gantt</strong><span>Kanban boards, calendars, timelines &amp; Markdown notes.</span></div>
            <div class="tour-wg-item"><strong>QA Suites &amp; Insights</strong><span>Test case execution matrices, Excel import &amp; bug triage.</span></div>
            <div class="tour-wg-item"><strong>Releases &amp; Checklists</strong><span>Build pipelines, Release Points &amp; auto Work Items sync.</span></div>
            <div class="tour-wg-item"><strong>Jira &amp; Cloud Sync</strong><span>Ready-for-QA auto tasks, 30s alerts &amp; multi-device backup.</span></div>
          </div>
          ${hiddenCount ? `<div class="tour-welcome-note">Showing your ${total} active modules (${hiddenCount} hidden module${hiddenCount === 1 ? '' : 's'} skipped).</div>` : ''}

          <div class="tour-welcome-actions">
            <button type="button" class="btn-ghost" data-tour="skip">Skip tour</button>
            <button type="button" class="btn-primary" id="tourBeginBtn" data-tour="begin">
              Start Guided Tour
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:15px;height:15px;"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
            </button>
          </div>
          <div class="tour-kbd-hint">Press <strong>Enter</strong> to start · Replay anytime from <strong>Settings → General</strong> or <strong>Help &amp; Guide</strong>.</div>
        </div>`;
      layer.classList.add('show');
      setTimeout(() => document.getElementById('tourBeginBtn')?.focus(), 30);
      return;
    }

    const step = activeSteps[stepIndex];
    if (!step) { finish(true); return; }

    setDockOpen(true);
    if (typeof setView === 'function' && state.view !== step.view) {
      setView(step.view);
    }
    const ct = document.getElementById('mainContent');
    if (ct) ct.scrollTop = 0;

    const navBtn = document.querySelector(`.nav-item[data-view="${step.view}"]`);
    if (navBtn) {
      navBtn.classList.add('tour-nav-active');
      try { navBtn.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* ignore */ }
    }

    const total = activeSteps.length;
    const isFirst = stepIndex === 0;
    const isLast = stepIndex === total - 1;
    const pct = Math.round(((stepIndex + 1) / total) * 100);
    const features = Array.isArray(step.features) ? step.features : [];

    layer.innerHTML = `
      <div class="tour-spotlight" id="clairTourSpot" aria-hidden="true"></div>
      <div class="tour-spot-tag" id="clairTourSpotTag" aria-hidden="true">${escapeHtml(step.spotLabel || step.title)}</div>
      <aside class="tour-card" id="clairTourCard" role="dialog" aria-modal="false" aria-label="${escapeHtml(step.title)} tour step">
        <div class="tour-card-head-wrap">
          <div class="tour-card-progress"><span style="width:${pct}%"></span></div>

          <div class="tour-card-top">
            <span class="tour-cat-pill">${escapeHtml(step.category)}</span>
            <span class="tour-step-counter">${stepIndex + 1} / ${total}</span>
            <button type="button" class="tour-close-btn" data-tour="skip" aria-label="Exit tour" title="Exit tour (Esc)">✕</button>
          </div>

          <div class="tour-card-head">
            <div class="tour-card-ico" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9">${step.icon}</svg>
            </div>
            <div class="tour-card-titles">
              <h3>${escapeHtml(step.title)}</h3>
              <span class="tour-card-focus">${escapeHtml(step.spotLabel || step.title)}</span>
            </div>
          </div>
        </div>

        <div class="tour-card-body">
          <div class="tour-explain-block">
            <span class="tour-explain-label">What it does</span>
            <p>${escapeHtml(step.what)}</p>
          </div>

          <div class="tour-explain-block">
            <span class="tour-explain-label">Why use it</span>
            <p>${escapeHtml(step.why)}</p>
          </div>

          ${features.length ? `
            <div class="tour-feat-box">
              <span class="tour-explain-label">Key Features</span>
              <ol class="tour-feat-list">
                ${features.map((f, i) => `<li><span class="tour-feat-num" aria-hidden="true">${i + 1}</span><span>${escapeHtml(f)}</span></li>`).join('')}
              </ol>
            </div>
          ` : ''}

          <div class="tour-tip-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M9 18h6M10 22h4M12 2a7 7 0 00-4 12.7c.7.6 1 1.3 1 2.3h6c0-1 .3-1.7 1-2.3A7 7 0 0012 2z"/></svg>
            <span><strong>Pro Tip:</strong> ${escapeHtml(step.tip)}</span>
          </div>
        </div>

        <div class="tour-card-foot-wrap">
          <div class="tour-dots" role="tablist" aria-label="Tour steps">
            ${activeSteps.map((s, idx) => `
              <button type="button" class="tour-dot ${idx === stepIndex ? 'active' : idx < stepIndex ? 'done' : ''}"
                data-tour-jump="${idx}" title="${idx + 1}. ${escapeHtml(s.title)}" aria-label="Jump to ${escapeHtml(s.title)}"></button>
            `).join('')}
          </div>

          <div class="tour-card-foot">
            <button type="button" class="tour-skip-link" data-tour="skip">Skip tour</button>
            <div class="tour-nav-btns">
              <button type="button" class="btn-ghost tour-btn" data-tour="prev" ${isFirst ? 'disabled' : ''}>← Back</button>
              <button type="button" class="btn-primary tour-btn" id="tourNextBtn" data-tour="${isLast ? 'finish' : 'next'}">
                ${isLast ? 'Finish Tour ✓' : 'Next →'}
              </button>
            </div>
          </div>
        </div>
      </aside>`;

    layer.classList.add('show');
    wireLayerEvents(layer);

    clearTimeout(settleTimer);
    positionPopoverAndSpotlight();
    requestAnimationFrame(() => positionPopoverAndSpotlight());
    settleTimer = setTimeout(() => positionPopoverAndSpotlight(), 220);
    setTimeout(() => document.getElementById('tourNextBtn')?.focus(), 40);
  };

  const wireLayerEvents = (layer) => {
    if (!layer || layer.dataset.wired) return;
    layer.dataset.wired = '1';
    layer.addEventListener('click', (e) => {
      const jumpBtn = e.target.closest('[data-tour-jump]');
      if (jumpBtn) {
        const idx = Number(jumpBtn.dataset.tourJump);
        if (!Number.isNaN(idx) && idx >= 0 && idx < activeSteps.length) {
          stepIndex = idx;
          stage = 'step';
          renderTour();
        }
        return;
      }
      const actEl = e.target.closest('[data-tour]');
      if (!actEl) return;
      const act = actEl.dataset.tour;
      if (act === 'begin') {
        stage = 'step';
        stepIndex = 0;
        renderTour();
      } else if (act === 'next') {
        next();
      } else if (act === 'prev') {
        prev();
      } else if (act === 'skip') {
        finish(false);
      } else if (act === 'finish') {
        finish(true);
      }
    });
  };

  const bindGlobalHandlers = () => {
    if (!keyBound) {
      keyBound = true;
      document.addEventListener('keydown', (e) => {
        if (!active) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          finish(false);
        } else if (stage === 'step' && e.key === 'ArrowRight') {
          e.preventDefault();
          next();
        } else if (stage === 'step' && e.key === 'ArrowLeft') {
          e.preventDefault();
          prev();
        } else if (stage === 'welcome' && e.key === 'Enter') {
          e.preventDefault();
          stage = 'step';
          stepIndex = 0;
          renderTour();
        }
      });
    }
    if (!resizeBound) {
      resizeBound = true;
      window.addEventListener('resize', () => {
        if (active && stage === 'step') positionPopoverAndSpotlight();
      });
    }
  };

  const start = ({ skipWelcome = false } = {}) => {
    if (document.getElementById('authScreen')?.classList.contains('show')) return false;
    activeSteps = resolveActiveSteps();
    active = true;
    stepIndex = 0;
    stage = skipWelcome ? 'step' : 'welcome';
    bindGlobalHandlers();
    const layer = ensureLayer();
    wireLayerEvents(layer);
    renderTour();
    return true;
  };

  const next = () => {
    if (!active) return;
    if (stepIndex < activeSteps.length - 1) {
      stepIndex++;
      renderTour();
    } else {
      finish(true);
    }
  };

  const prev = () => {
    if (!active || stepIndex <= 0) return;
    stepIndex--;
    renderTour();
  };

  const finish = async (completed = true) => {
    clearTimeout(settleTimer);
    active = false;
    stage = 'idle';
    setDockOpen(false);
    clearNavHighlights();
    const layer = document.getElementById('clairTourLayer');
    if (layer) {
      layer.classList.remove('show');
      layer.innerHTML = '';
    }
    await markCompleted();
    if (completed) {
      if (typeof setView === 'function' && state.view !== 'dashboard') setView('dashboard');
      if (typeof showToast === 'function') showToast('Tour completed! Replay anytime in Settings → General or Help & Guide.', 'success');
    }
  };

  // Automatically starts the guided tour the very first time a user enters the app.
  // Once finished or skipped, `tour_completed` is persisted so it never repeats unasked.
  const maybeStartFirstTime = async () => {
    if (active) return false;
    if (document.getElementById('authScreen')?.classList.contains('show')) return false;
    if (await isCompleted()) return false;

    setTimeout(() => {
      if (!active && !document.getElementById('authScreen')?.classList.contains('show')) {
        start({ skipWelcome: false });
      }
    }, 320);
    return true;
  };

  return {
    STEPS,
    start,
    next,
    prev,
    finish,
    isCompleted,
    markCompleted,
    maybeStartFirstTime,
    isActive: () => active
  };
})();
