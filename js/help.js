// Clair — js/help.js: Dedicated Help & Architecture Reference Page with Interactive Flow Diagrams.
// Loaded in order by index.html (classic scripts share one global scope).

let helpState = {
  activeSection: 'overview', // 'overview' | 'workflows' | 'relations' | 'commands' | 'shortcuts' | 'roadmap' | module ID
  searchQuery: ''
};

const HELP_MODULES = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    icon: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
    badge: 'Overview',
    color: '#059669',
    summary: 'Central mission control displaying live portfolio health metrics, task velocity charts, test pass rates, and active release pipelines.',
    features: [
      { title: 'Top KPI Summary Cards', desc: 'Real-time totals for active projects, tasks across all lifecycle stages, upcoming releases, and QA test coverage.' },
      { title: 'Weekly Velocity Bar Chart', desc: 'Visual bar chart tracking completed tasks week-by-week for the selected month to measure engineering throughput.' },
      { title: 'Actionable Recent Tasks Widget', desc: 'Highlights tasks requiring attention: overdue items, due today, due soon, and recently completed work.' },
      { title: 'Test Pass Rates by Project', desc: 'Live horizontal progress bars charting pass/fail rates per project with immediate defect visibility.' },
      { title: 'In-Flight Release Stage Pipeline', desc: 'Displays release trains moving through Draft, Planned, Testing, Approved, and Released alongside Release Points checklists.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Counts', desc: 'Active project statuses and completion percentages' },
      { id: 'tasks', name: 'Tasks', badge: 'Velocity', desc: 'Live task counts grouped by To-Do, In Progress, Done' },
      { id: 'testcases', name: 'Test Cases', badge: 'Quality', desc: 'Pass vs fail rates aggregated per project' },
      { id: 'releases', name: 'Releases', badge: 'Pipeline', desc: 'In-flight release stages and linked release points' }
    ],
    outbound: [
      { id: 'settings', name: 'Excel Report', badge: 'Export', desc: 'Feeds high-level KPI cards into multi-sheet Excel workbooks' }
    ],
    proTip: 'The weekly velocity chart updates in real time as you complete tasks. Use it during sprint reviews without pulling manual reports.'
  },
  {
    id: 'projects',
    name: 'Projects',
    icon: `<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/>`,
    badge: 'Core Entity',
    color: '#0284c7',
    summary: 'Primary workspace container. Every task, release, release point, note, and test case links back to one or more projects.',
    features: [
      { title: 'Dual View Modes', desc: 'Switch seamlessly between the 3-column List view (with drag reordering) and the 5-stage Lifecycle Kanban board.' },
      { title: '5 Lifecycle Stages', desc: 'Track project status through: Yet to Start → On Going → Completed → Monitoring → On Hold.' },
      { title: 'Platform-Aware Versioning', desc: 'Single version tracker for Web apps; independent Android & iOS previous/upcoming trackers for Mobile Apps with 1-click Release increments.' },
      { title: 'Environments & Access Vault', desc: 'Stores QA & Production URLs, logins, and masked passwords locally with 1-click copy and show/hide.' },
      { title: 'Deep Project Details Page', desc: 'Full hub showing developer involvement bars, release history, task filters, environment cards, and Jira project copy/open links.' }
    ],
    inbound: [
      { id: 'developers', name: 'Developers', badge: 'Staffing', desc: 'Assigned engineers appear in project pills and filtered assignment dropdowns' },
      { id: 'jira', name: 'Jira Cloud', badge: 'Link', desc: 'Optional Jira project mapping (supports multiple Clair projects on one Jira key)' }
    ],
    outbound: [
      { id: 'tasks', name: 'Tasks & Insights', badge: 'Parent', desc: 'Root container linking all daily execution and triage items' },
      { id: 'releases', name: 'Releases & Points', badge: 'Versions', desc: 'Provides version tags and environment history for releases' },
      { id: 'testcases', name: 'Test Cases & Notes', badge: 'Suites', desc: 'Scopes QA modules, test scenarios, and Markdown documentation' }
    ],
    proTip: 'In List view, drag and drop project cards to prioritize your focus list — Clair persists your exact manual order.'
  },
  {
    id: 'tasks',
    name: 'Tasks',
    icon: `<path d="M9 12l2 2 4-4"/><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M3 9h18"/>`,
    badge: 'Execution',
    color: '#059669',
    summary: 'Kanban execution board with drag-and-drop columns, completion audit logs, and automated Jira "Ticket closing" QA tasks.',
    features: [
      { title: '4-Column Scrollable Kanban', desc: 'To-Do, In Progress, Done, and On Hold columns scroll independently while preserving scroll position across syncs.' },
      { title: 'QA Ticket Closing Checklist', desc: 'Auto QA tasks support Verified & closed (Done), Still open (In Progress for partial checkpoints), and Reopen outcomes.' },
      { title: 'Screenshot Paste & Jira Upload', desc: 'Paste (Ctrl+V) or drop screenshots directly in the QA composer; previews inline and uploads to Jira as attachments.' },
      { title: 'Work Done Audit Log', desc: 'Records verification outcomes, reasons, timestamps, and Jira comment history automatically.' },
      { title: 'Multi-Project & Assignee Routing', desc: 'Assign tasks across multiple projects and team members; Jira QA tasks auto-route by assignee.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Scope', desc: 'Every task maps to one or more Clair projects' },
      { id: 'developers', name: 'Developers', badge: 'Assignees', desc: 'Assigned engineers filter board and timeline lanes' },
      { id: 'jira', name: 'Jira Sync', badge: 'Auto RFQA', desc: 'Ready-for-QA tickets generate batch Ticket Closing tasks (max 5/task)' }
    ],
    outbound: [
      { id: 'timeline', name: 'Timeline / Gantt', badge: 'Bars', desc: 'Start and due dates render as horizontal Gantt schedule bars' },
      { id: 'calendar', name: 'Calendar', badge: 'Agenda', desc: 'Plots daily deadlines and multi-day task spans' },
      { id: 'dashboard', name: 'Dashboard', badge: 'Metrics', desc: 'Powers velocity bars, completion rates, and overdue badges' }
    ],
    proTip: 'For multi-checkpoint Jira tickets that are 5/6 done, choose "Still open" to attach notes/screenshots and move the Jira ticket to In Progress without closing it prematurely.'
  },
  {
    id: 'timeline',
    name: 'Interactive Timeline / Gantt',
    icon: `<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="8" x2="13" y2="8" stroke-width="2.2"/><line x1="10" y1="12" x2="18" y2="12" stroke-width="2.2"/><line x1="6" y1="16" x2="14" y2="16" stroke-width="2.2"/>`,
    badge: 'Planning',
    color: '#d97706',
    summary: 'Horizontal scheduling chart displaying project spans, overlapping tasks, release milestone diamonds, and developer workloads.',
    features: [
      { title: 'Multi-Scale Zoom Levels', desc: 'Switch effortlessly between Days, Weeks (12-week horizon), and Months views.' },
      { title: 'Project & Developer Grouping', desc: 'Group By Project for portfolio roadmaps or Group By Developer to spot overlapping task bottlenecks.' },
      { title: 'Collapsible Clean Hierarchy', desc: 'Groups start cleanly collapsed with 1-click Expand All / Collapse All toggles.' },
      { title: 'Release Milestone Diamonds', desc: 'Target release dates plot as interactive diamond milestones right along project tracks.' },
      { title: 'Live "Today" Marker', desc: 'Vertical indicator highlights today with a 1-click Today centering control.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Tracks', desc: 'Project groups calculate overall start/end boundaries' },
      { id: 'tasks', name: 'Tasks', badge: 'Bars', desc: 'Task startDate and endDate render as draggable timeline bars' },
      { id: 'releases', name: 'Releases', badge: 'Diamonds', desc: 'Plots scheduled release dates as milestone markers' }
    ],
    outbound: [
      { id: 'developers', name: 'Workload View', badge: 'Balance', desc: 'Exposes overlapping deadlines across developer swimlanes' }
    ],
    proTip: 'Switch to "By Developer" grouping before sprint planning to catch weeks where an engineer has 4+ concurrent overlapping tasks.'
  },
  {
    id: 'notes',
    name: 'Notes',
    icon: `<path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>`,
    badge: 'Knowledge Base',
    color: '#0891b2',
    summary: 'Project-scoped Markdown documentation workspace with a 3-panel explorer, formatting toolbar, and live HTML preview.',
    features: [
      { title: 'Project → Folder Hierarchy', desc: 'Keeps technical specs, API docs, and runbooks structured under each project with optional 1-level subfolders.' },
      { title: 'Rich Markdown Toolbar', desc: 'One-click buttons for headings, bold, italic, checklists, fenced code blocks, links, and tables.' },
      { title: 'Live Preview Toggle', desc: 'Switch cleanly between raw Markdown authoring and styled reading mode with auto-saving.' },
      { title: 'Real-Time Search', desc: 'Search across note titles, contents, and project tags.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Container', desc: 'Every folder and note lives cleanly inside its parent project' }
    ],
    outbound: [
      { id: 'releasepoints', name: 'Runbooks', badge: 'Reference', desc: 'Stores release steps, credentials context, and post-mortems' }
    ],
    proTip: 'Use Markdown checklists (`- [ ] verify webhook`) inside project notes for repeatable deployment runbooks.'
  },
  {
    id: 'calendar',
    name: 'Calendar',
    icon: `<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>`,
    badge: 'Schedule',
    color: '#7c3aed',
    summary: 'Monthly schedule grid highlighting daily task load, multi-day execution spans, completion summaries, and quick task creation.',
    features: [
      { title: 'Month Grid + Daily Agenda', desc: 'Interactive month calendar paired with a right-hand daily breakdown and status filter chips.' },
      { title: 'Smart Density Summary', desc: 'Shows up to 2 open tasks per day plus a compact "✓ N done" chip to avoid cell overflow.' },
      { title: '1-Click Quick Task Add', desc: 'Add tasks pre-dated to any selected calendar day right from the agenda header.' }
    ],
    inbound: [
      { id: 'tasks', name: 'Tasks', badge: 'Schedule', desc: 'Reads startDate, endDate, and completedDate' }
    ],
    outbound: [
      { id: 'tasks', name: 'Quick Add', badge: 'Create', desc: 'Creates pre-dated tasks straight into the Tasks board' }
    ],
    proTip: 'Click any date cell and check the right panel filter chips (Open / Completed / Overdue) to plan your daily queue.'
  },
  {
    id: 'tests',
    name: 'Project Insights',
    icon: `<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2"/><rect x="9" y="3" width="6" height="4" rx="1"/><path d="M9 12l2 2 4-4"/>`,
    badge: 'Triage & Ideas',
    color: '#e11d48',
    summary: 'Lightweight triage board for capturing Issues, Enhancements, and Technical Notes before or alongside formal tasks.',
    features: [
      { title: '3 Feedback Categories', desc: 'Organize findings into Issue, Enhancement, and Technical Note streams.' },
      { title: 'Triage Workflow', desc: 'Move items across In Dev → QA → Done → Known Issue with assignee tracking.' },
      { title: 'Assignment Filter', desc: 'Filter between "Yet to be assigned" and "Assigned" items per project and developer.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Tagging', desc: 'Scoped per project for quick review' },
      { id: 'developers', name: 'Developers', badge: 'Owner', desc: 'Attributes bugs and ideas to engineers' }
    ],
    outbound: [
      { id: 'tasks', name: 'Formal Work', badge: 'Escalation', desc: 'High-priority insights graduate into scheduled Tasks or Jira tickets' }
    ],
    proTip: 'Keep Project Insights open during client calls or QA sweeps to log rough findings fast without slowing down the meeting.'
  },
  {
    id: 'testcases',
    name: 'Test Case Management',
    icon: `<path d="M9 3v7.2a4 4 0 01-1.3 2.9l-3.4 3.1A2 2 0 005.7 20h12.6a2 2 0 001.4-3.8l-3.4-3.1A4 4 0 0115 10.2V3"/><path d="M6 3h12M12 3v7M8.5 13h7"/>`,
    badge: 'Quality & QA',
    color: '#16a34a',
    summary: 'Structured QA test suite organizing scenarios by functional module, tracking execution outcomes, and supporting Excel import/export.',
    features: [
      { title: '3-Level QA Drilldown', desc: 'Portfolio Home (pass-rate cards) → Project Overview (charts & modules) → Interactive Scenarios Table.' },
      { title: 'Inline Autosave Editing', desc: 'Expand any scenario row to edit steps, expected/actual results, status, severity, or Defect ID with instant save.' },
      { title: 'Excel Import with Dedupe', desc: 'Smart header detection, duplicate ID review UI, and Simplified Scenario mapping.' },
      { title: 'Bulk Selection Updates', desc: 'Select multiple scenarios to batch-update run status, assignee, module, priority, or execution date.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects & Modules', badge: 'Hierarchy', desc: 'Organizes scenarios cleanly under functional modules' }
    ],
    outbound: [
      { id: 'dashboard', name: 'QA Metrics', badge: 'Pass %', desc: 'Aggregates pass/fail rates into Dashboard & Excel reports' }
    ],
    proTip: 'Use Excel import to onboard existing QA sheets in seconds — Clair previews potential duplicates before committing.'
  },
  {
    id: 'releases',
    name: 'Release Management',
    icon: `<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><polygon points="12 22.08 12 12 3 6.92 3 17.08 12 22.08"/><polygon points="12 22.08 21 17.08 21 6.92 12 12 12 22.08"/><polygon points="12 12 21 6.92 12 1.84 3 6.92 12 12"/>`,
    badge: 'Deployment',
    color: '#ea580c',
    summary: 'Coordinates software releases through a 7-stage pipeline with automatic Release Point ticket sync and formatted Release Notes.',
    features: [
      { title: '7-Stage Release Pipeline', desc: 'Track deployments across Draft → Planned → In Progress → Testing → Approved → Released / Rolled Back.' },
      { title: 'Auto-Synced Work Items', desc: 'Tickets added to linked Release Points automatically populate and stay synced in the Work Items field.' },
      { title: 'Redesigned Release Details Modal', desc: 'Spacious 4-column metadata grid, developer avatars, clickable Jira ticket pills, Release Point progress cards, and formatted Markdown release notes.' },
      { title: 'Email Release Notes Generator', desc: '1-click generates formatted announcement emails with version, developers, description, and work items.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Versions', desc: 'Attaches project release versions and managers' },
      { id: 'releasepoints', name: 'Release Points', badge: 'Auto Sync', desc: 'Automatically pushes checklist ticket keys into Work Items' }
    ],
    outbound: [
      { id: 'timeline', name: 'Timeline Milestones', badge: 'Gantt', desc: 'Plots release dates as diamond milestones' },
      { id: 'dashboard', name: 'Release Pipeline', badge: 'Overview', desc: 'Feeds in-flight and shipped release cards on Dashboard' }
    ],
    proTip: 'Link a Release Point to your Release (or match project + version) and Clair keeps your Work Items list updated automatically whenever tickets change.'
  },
  {
    id: 'releasepoints',
    name: 'Release Points',
    icon: `<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>`,
    badge: 'Verification',
    color: '#0d9488',
    summary: 'Checklist-driven release readiness tracker with live Jira ticket statuses, inline editing, link copying, and Release Work Items sync.',
    features: [
      { title: 'Live Ticket Status Pills', desc: 'Automatically displays each ticket\'s Jira status (Done, Ready for QA, In Progress, Reopened) beside the developer name.' },
      { title: 'Jira Ticket Importer', desc: 'Search connected Jira projects and import issues (summary, key, status, assignee) with duplicate protection.' },
      { title: '1-Click Link Copy & Status Search', desc: 'Copy ticket links inline without toggling checkboxes, and filter Release Points by ticket status (e.g. "Ready for QA").' },
      { title: 'Auto Sync to Releases', desc: 'Checklist tickets stay synchronized automatically with the linked Release Management Work Items field.' }
    ],
    inbound: [
      { id: 'jira', name: 'Jira Cloud', badge: 'Import + Status', desc: 'Imports tickets and provides live status colors from sync cache' },
      { id: 'projects', name: 'Projects', badge: 'Scope', desc: 'Filters versions and eligible project developers' }
    ],
    outbound: [
      { id: 'releases', name: 'Release Management', badge: 'Work Items', desc: 'Syncs checklist tickets directly into Release Work Items & readiness cards' }
    ],
    proTip: 'Type a status like "In Progress" or "Ready for QA" into the Release Points search bar to instantly reveal release checklists with open tickets.'
  },
  {
    id: 'jira',
    name: 'Jira Integration',
    icon: `<path d="M12 2L2 12l10 10 10-10L12 2z"/><path d="M12 8l-4 4 4 4 4-4-4-4z"/>`,
    badge: 'Sync & Automation',
    color: '#2563eb',
    summary: 'Direct bi-directional Jira Cloud integration featuring offline issue caching, board display controls, link copying, and automated QA workflows.',
    features: [
      { title: 'Board Display & Sync Exclusion', desc: 'Use "Remove Display" on cards and "Display Projects" in the toolbar to hide inactive projects and skip them during syncs.' },
      { title: 'Pending Queue & Rich Comments', desc: 'Queue status transitions and Markdown comments offline, then push cleanly via Sync to Jira with ADF formatting.' },
      { title: '1-Click Ticket Link Copying', desc: 'Copy buttons right beside Open in Jira in ticket rows, project headers, and expanded issue panels.' },
      { title: 'Auto QA Pipeline & Catch-Up', desc: 'Runs at scheduled slots, on Check Now, and catches up missed offline updates when Clair launches.' }
    ],
    inbound: [
      { id: 'settings', name: 'Jira Credentials', badge: 'API Token', desc: 'Site URL, email, and Atlassian API token stored locally' },
      { id: 'projects', name: 'Linked Projects', badge: 'Mapping', desc: 'Project keys, status mappings, and board visibility' }
    ],
    outbound: [
      { id: 'tasks', name: 'Auto QA Tasks', badge: 'RFQA Sync', desc: 'Creates Ticket Closing tasks and updates outcomes' },
      { id: 'notifications', name: 'Notifications', badge: '30s Poll', desc: 'Pushes comment, status, assignee, and new-ticket alerts' },
      { id: 'releasepoints', name: 'Release Points', badge: 'Status + Import', desc: 'Supplies issue search import and live ticket status pills' }
    ],
    proTip: 'Hide finished projects using "Remove Display" to keep your Jira board clutter-free and make 30-second background polling dramatically faster.'
  },
  {
    id: 'developers',
    name: 'Developers & Team',
    icon: `<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>`,
    badge: 'People',
    color: '#4f46e5',
    summary: 'Team directory powering smart project assignee filters, Timeline developer lanes, and automatic Jira assignee routing.',
    features: [
      { title: 'Project-Scoped Directory', desc: 'Link developers to specific projects so dropdowns show the right engineers first.' },
      { title: 'Auto Jira Assignee Routing', desc: 'When multiple Clair projects share one Jira key (e.g. Web + Mobile), RFQA tickets auto-route to the assignee\'s project.' },
      { title: 'Workload & Activity Visibility', desc: 'Inspect active vs completed task breakdown per developer inside Project Details and Timeline.' }
    ],
    inbound: [
      { id: 'projects', name: 'Projects', badge: 'Memberships', desc: 'Maps each engineer to their active projects' }
    ],
    outbound: [
      { id: 'tasks', name: 'Task Assignment', badge: 'Routing', desc: 'Powers manual pickers and automatic Jira QA routing' },
      { id: 'timeline', name: 'Developer Lanes', badge: 'Gantt', desc: 'Builds per-person scheduling swimlanes' }
    ],
    proTip: 'Keep each developer\'s project assignments accurate when sharing one Jira project across Web and Mobile teams so QA tasks route automatically.'
  },
  {
    id: 'notifications',
    name: 'Notifications',
    icon: `<path d="M18 8A6 6 0 006 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 01-3.46 0"/>`,
    badge: 'Alerts',
    color: '#f59e0b',
    summary: 'Near real-time activity monitor for Jira comments, status transitions, assignee updates, new tickets, and QA task creation.',
    features: [
      { title: '30-Second Background Watch', desc: 'Chrome alarm polls visible Jira projects every 30s for new comments, status changes, assignees, and new issues.' },
      { title: 'Check Now Dual Sync', desc: 'Clicking Check Now immediately polls Jira changes AND runs the RFQA Ticket Closing sync in parallel.' },
      { title: 'Offline Catch-Up Recovery', desc: 'Recover missed Jira updates automatically upon reopening Clair after PC sleep or shutdown.' },
      { title: 'Desktop Notifications & Chime', desc: 'Optional sound chime, desktop OS notifications, and day-grouped filters (Unread, Comments, Status, QA Tasks).' }
    ],
    inbound: [
      { id: 'jira', name: 'Jira Watcher', badge: '30s + Catch-Up', desc: 'Monitors changelog, comments, and newly entered RFQA tickets' }
    ],
    outbound: [
      { id: 'tasks', name: 'Deep Links', badge: 'Navigation', desc: 'Clicking a notification jumps directly to the Jira ticket or QA Task' }
    ],
    proTip: 'Toggle notification categories and "Include my own changes" anytime under Settings → Notifications.'
  },
  {
    id: 'settings',
    name: 'Settings & Storage',
    icon: `<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06a1.65 1.65 0 00.33-1.82 1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06a1.65 1.65 0 001.82.33H9a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/>`,
    badge: 'System & Admin',
    color: '#64748b',
    summary: 'Workspace control panel for themes, sidebar modules, Jira API configuration, QA comment templates, Excel reports, and automated daily backups.',
    features: [
      { title: 'Theme & Sidebar Modules', desc: 'Switch Light / Dark / System themes, set default start page, and hide/show sidebar modules.' },
      { title: 'Daily Scheduled Backups', desc: 'Automatically exports portable JSON snapshots to your Downloads/Backup folder on a daily timer.' },
      { title: 'Executive Excel (.xlsx) Export', desc: 'Generates styled multi-sheet workbooks covering KPIs, Projects, Tasks, QA Suites, and Releases.' },
      { title: 'QA Workflow Templates', desc: 'Customize Verified, Still Open, and Reopen comment templates with `{key}`, `{summary}`, `{developer}` placeholders.' }
    ],
    inbound: [
      { id: 'dashboard', name: 'Workspace Data', badge: 'Aggregate', desc: 'Exports all 14 SQLite tables into JSON & Excel deliverables' }
    ],
    outbound: [
      { id: 'jira', name: 'All Modules', badge: 'Config', desc: 'Controls theme, Jira tokens, notification filters, and backup schedules' }
    ],
    proTip: 'Use "Export Report" in Settings → Data & Backups before stakeholder demos to generate a formatted multi-sheet Excel summary.'
  }
];

// Navigate cleanly to the full Help page
const openHelpPage = (section = 'overview') => {
  if (section) helpState.activeSection = section;
  if (typeof setView === 'function') {
    setView('help');
    const ct = document.getElementById('mainContent');
    if (ct) ct.scrollTop = 0;
  }
};

// Backwards-compatible alias for any callers referencing openHelpModal
const openHelpModal = (section = 'overview') => openHelpPage(section);
const closeHelpModal = () => {};

// ─── Mermaid-Style Interactive Vector SVG Diagram Engine ───
const hlpSvgEdgeLabel = (x, y, text) => {
  if (!text) return '';
  const padX = 8;
  const w = Math.max(44, text.length * 6.4 + padX * 2);
  return `
    <g class="hlp-svg-elabel" transform="translate(${x}, ${y})">
      <rect x="${-w / 2}" y="-11" width="${w}" height="22" rx="11" />
      <text text-anchor="middle" dominant-baseline="central">${escapeHtml(text)}</text>
    </g>`;
};

const hlpSvgNode = (n) => {
  const clickAttr = n.nav ? `data-navtarget="${escapeHtml(n.nav)}" tabindex="0" role="button"` : '';
  const cls = `hlp-svg-node ${n.tone ? `tone-${n.tone}` : ''} ${n.nav ? 'clickable' : ''}`;
  const cx = n.x + n.w / 2;
  const cy = n.y + n.h / 2;

  if (n.shape === 'diamond') {
    const pts = `${cx},${n.y} ${n.x + n.w},${cy} ${cx},${n.y + n.h} ${n.x},${cy}`;
    return `
      <g class="${cls}" ${clickAttr}>
        <polygon points="${pts}" class="hlp-svg-shape" />
        <text x="${cx}" y="${n.sub ? cy - 7 : cy}" text-anchor="middle" dominant-baseline="central" class="hlp-svg-title">${escapeHtml(n.title)}</text>
        ${n.sub ? `<text x="${cx}" y="${cy + 11}" text-anchor="middle" dominant-baseline="central" class="hlp-svg-sub">${escapeHtml(n.sub)}</text>` : ''}
      </g>`;
  }

  if (n.shape === 'db') {
    const rx = n.w / 2;
    const ry = 10;
    const topY = n.y + ry;
    const botY = n.y + n.h - ry;
    const bodyD = `M ${n.x} ${topY} L ${n.x} ${botY} A ${rx} ${ry} 0 0 0 ${n.x + n.w} ${botY} L ${n.x + n.w} ${topY}`;
    return `
      <g class="${cls}" ${clickAttr}>
        <path d="${bodyD}" class="hlp-svg-shape" />
        <ellipse cx="${cx}" cy="${topY}" rx="${rx}" ry="${ry}" class="hlp-svg-shape hlp-svg-db-top" />
        <text x="${cx}" y="${n.sub ? cy - 2 : cy + 4}" text-anchor="middle" dominant-baseline="central" class="hlp-svg-title">${escapeHtml(n.title)}</text>
        ${n.sub ? `<text x="${cx}" y="${cy + 15}" text-anchor="middle" dominant-baseline="central" class="hlp-svg-sub">${escapeHtml(n.sub)}</text>` : ''}
      </g>`;
  }

  const rx = n.shape === 'stadium' ? Math.round(n.h / 2) : 10;
  return `
    <g class="${cls}" ${clickAttr}>
      <rect x="${n.x}" y="${n.y}" width="${n.w}" height="${n.h}" rx="${rx}" class="hlp-svg-shape" />
      <text x="${cx}" y="${n.sub ? cy - 9 : cy}" text-anchor="middle" dominant-baseline="central" class="hlp-svg-title">${escapeHtml(n.title)}</text>
      ${n.sub ? `<text x="${cx}" y="${cy + 10}" text-anchor="middle" dominant-baseline="central" class="hlp-svg-sub">${escapeHtml(n.sub)}</text>` : ''}
    </g>`;
};

const hlpWrapDiagram = ({ id, title, subtitle, badge, vbW, vbH, bodySvg, legend = [] }) => `
  <div class="hlp-diagram-card">
    <div class="hlp-diagram-head">
      <div>
        <div class="hlp-diagram-title">${escapeHtml(title)} ${badge ? `<span class="hlp-dtag">${escapeHtml(badge)}</span>` : ''}</div>
        ${subtitle ? `<div class="hlp-diagram-sub">${escapeHtml(subtitle)}</div>` : ''}
      </div>
      ${legend.length ? `<div class="hlp-diagram-legend">${legend.map(l => `<span class="hlp-leg"><i style="background:${l.color}"></i>${escapeHtml(l.label)}</span>`).join('')}</div>` : ''}
    </div>
    <div class="hlp-diagram-scroll">
      <svg class="hlp-diagram-svg" viewBox="0 0 ${vbW} ${vbH}" role="img" aria-label="${escapeHtml(title)}">
        <defs>
          <marker id="hlp-arr-${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" class="hlp-svg-arrowhead" />
          </marker>
          <marker id="hlp-arr-acc-${id}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M 0 1.5 L 9 5 L 0 8.5 z" class="hlp-svg-arrowhead accent" />
          </marker>
        </defs>
        ${bodySvg}
      </svg>
    </div>
  </div>`;

// Diagram 1: System Architecture & Local-First Data Flow (collision-free orthogonal & outer-channel routing)
const renderArchitectureFlowSvg = () => {
  const id = 'arch';
  const body = `
    <!-- Subgraph: Browser Tab -->
    <rect x="18" y="48" width="596" height="222" rx="14" class="hlp-svg-subg" />
    <text x="34" y="68" class="hlp-svg-subg-label">CHROME TAB — 0ms LOCAL-FIRST UI</text>

    <!-- Subgraph: Background Service Worker -->
    <rect x="18" y="302" width="596" height="128" rx="14" class="hlp-svg-subg" />
    <text x="34" y="322" class="hlp-svg-subg-label">MANIFEST V3 SERVICE WORKER (background.js)</text>

    <!-- Subgraph: Cloud & Outputs -->
    <rect x="646" y="48" width="256" height="382" rx="14" class="hlp-svg-subg ext" />
    <text x="662" y="68" class="hlp-svg-subg-label">CLOUD &amp; OUTPUTS</text>

    <!-- Row 1 Horizontal Edges: UI <-> ClairDB <-> IndexedDB -->
    <path d="M 204 114 L 256 114" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" marker-start="url(#hlp-arr-acc-${id})" />
    ${hlpSvgEdgeLabel(230, 92, 'SQL')}

    <path d="M 400 114 L 456 114" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" marker-start="url(#hlp-arr-acc-${id})" />
    ${hlpSvgEdgeLabel(428, 92, 'Persist')}

    <!-- Top Arch: Clair UI <-> Jira Cloud REST v3 (cleanly above subgraphs along y:18) -->
    <path d="M 120 80 L 120 20 L 774 20 L 774 80" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" marker-start="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(447, 20, 'Direct Jira REST API (No Proxy)')}

    <!-- Vertical Snapshot: ClairDB -> JSON & Excel Engine -->
    <path d="M 328 152 L 328 198" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(372, 175, 'Snapshot')}

    <!-- Export horizontal: JSON & Excel Engine -> Executive .xlsx Reports -->
    <path d="M 424 224 L 666 224" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(490, 205, 'Export .xlsx')}

    <!-- Worker Internal Horizontal Edges: chrome.alarms -> Jira Sync -> Auto-Backup -->
    <path d="M 184 374 L 236 374" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />
    <path d="M 408 374 L 460 374" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />

    <!-- Auto-Backup -> Portable Backups & Alerts -->
    <path d="M 594 374 L 666 374" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />

    <!-- Read Snapshot: IndexedDB down to Auto-Backup (straight vertical through x:552, label cleanly in gap at y:286) -->
    <path d="M 552 152 L 552 340" class="hlp-svg-edge dashed" marker-end="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(552, 286, 'Read Snapshot')}

    <!-- Outer Right Highway: Jira Sync Engine -> Jira Cloud REST v3 (never crosses middle Export arrow!) -->
    <path d="M 322 408 L 322 454 L 924 454 L 924 115 L 882 115" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" marker-start="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(646, 454, '30s Poll & 2h QA Sync')}

    <!-- Nodes: Chrome Tab -->
    ${hlpSvgNode({ x: 36, y: 80, w: 168, h: 68, title: 'Clair UI (21 Modules)', sub: 'Vanilla JS · CSS Grid', tone: 'accent' })}
    ${hlpSvgNode({ x: 256, y: 76, w: 144, h: 76, shape: 'db', title: 'ClairDB (sql.js)', sub: 'SQLite 3 WASM', tone: 'accent' })}
    ${hlpSvgNode({ x: 456, y: 76, w: 140, h: 76, shape: 'db', title: 'IndexedDB', sub: 'main.sqlite bytes', tone: 'indigo' })}
    ${hlpSvgNode({ x: 234, y: 198, w: 190, h: 52, shape: 'stadium', title: 'JSON & Excel Engine', sub: 'Backup JSON · xlsx Report', nav: 'settings' })}

    <!-- Nodes: Background Worker -->
    ${hlpSvgNode({ x: 36, y: 340, w: 148, h: 68, title: 'chrome.alarms', sub: '30s · 2h · Daily Timer' })}
    ${hlpSvgNode({ x: 236, y: 340, w: 172, h: 68, title: 'Jira Sync Engine', sub: 'Watcher + Catch-up', tone: 'info', nav: 'jira' })}
    ${hlpSvgNode({ x: 460, y: 340, w: 136, h: 68, title: 'Auto-Backup', sub: 'Offscreen Builder', nav: 'settings' })}

    <!-- Nodes: Cloud & Outputs -->
    ${hlpSvgNode({ x: 668, y: 80, w: 212, h: 70, title: 'Jira Cloud REST v3', sub: 'Issues · Transitions · ADF', tone: 'info', nav: 'jira' })}
    ${hlpSvgNode({ x: 668, y: 192, w: 212, h: 64, shape: 'stadium', title: 'Executive .xlsx Reports', sub: 'Downloads/Reports', tone: 'warn', nav: 'settings' })}
    ${hlpSvgNode({ x: 668, y: 340, w: 212, h: 68, shape: 'stadium', title: 'Portable Backups & Alerts', sub: 'Downloads/Backup · Bell', tone: 'purple', nav: 'notifications' })}
  `;
  return hlpWrapDiagram({
    id,
    title: 'Local-First System Architecture Flowchart',
    subtitle: 'How Clair combines 0ms browser SQLite performance with durable IndexedDB storage, automated background workers, and direct Jira Cloud sync.',
    badge: 'Architecture',
    vbW: 946,
    vbH: 478,
    bodySvg: body,
    legend: [
      { color: 'var(--accent)', label: 'Local SQLite Flow' },
      { color: 'var(--info)', label: 'Jira Cloud Sync' },
      { color: 'var(--indigo)', label: 'IndexedDB Durability' }
    ]
  });
};

// Diagram 2: Jira -> Auto QA Ticket Closing Workflow
const renderQaWorkflowSvg = () => {
  const id = 'qaflow';
  const body = `
    <rect x="16" y="18" width="888" height="394" rx="14" class="hlp-svg-subg" />
    <text x="32" y="40" class="hlp-svg-subg-label">JIRA CLOUD → AUTO QA VERIFICATION → JIRA TRANSITIONS &amp; SCREENSHOTS</text>

    <!-- Main horizontal path -->
    <path d="M 192 204 L 244 204" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(218, 178, 'Sync / 30s')}

    <path d="M 374 204 L 424 204" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    ${hlpSvgEdgeLabel(399, 178, '<=5/task')}

    <!-- Branches from Decision -->
    <path d="M 594 185 C 625 185, 620 96, 656 96" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 594 204 L 656 204" class="hlp-svg-edge warn" marker-end="url(#hlp-arr-${id})" />
    <path d="M 594 223 C 625 223, 620 312, 656 312" class="hlp-svg-edge danger" marker-end="url(#hlp-arr-${id})" />

    <!-- Bottom Catch-up / Closed in Jira feedback loop -->
    <path d="M 114 242 C 114 358, 360 368, 508 242" class="hlp-svg-edge dashed" marker-end="url(#hlp-arr-${id})" />
    ${hlpSvgEdgeLabel(310, 355, 'Already closed directly in Jira? → Auto-completes task on sync')}

    <!-- Nodes -->
    ${hlpSvgNode({ x: 34, y: 168, w: 158, h: 72, title: 'Jira: Ready for QA', sub: 'Mapped via RFQA / Status Map', tone: 'info', nav: 'jira' })}
    ${hlpSvgNode({ x: 248, y: 154, w: 126, h: 100, shape: 'diamond', title: 'New Entry?', sub: 'By Assignee' })}
    ${hlpSvgNode({ x: 428, y: 168, w: 166, h: 72, title: 'Ticket Closing Task', sub: 'Checklist + Templates', tone: 'accent', nav: 'tasks' })}

    ${hlpSvgNode({ x: 660, y: 62, w: 224, h: 68, title: '1. Verified & Closed', sub: 'Moves Jira → Done + ADF Note', tone: 'accent', nav: 'tasks' })}
    ${hlpSvgNode({ x: 660, y: 170, w: 224, h: 68, title: '2. Still Open (v4.5)', sub: 'Moves → In Progress + Images', tone: 'warn', nav: 'tasks' })}
    ${hlpSvgNode({ x: 660, y: 278, w: 224, h: 68, title: '3. Reopen Defect', sub: 'Moves → Reopen + Attachments', tone: 'danger', nav: 'tasks' })}
  `;
  return hlpWrapDiagram({
    id,
    title: 'Flowchart: Jira → QA Verification & Ticket Closing',
    subtitle: 'Trigger sources (30s Watcher, Check Now, Scheduled 2h Sync, Startup Catch-Up) and all 3 QA verification outcomes.',
    badge: 'Workflow 1',
    vbW: 920,
    vbH: 426,
    bodySvg: body,
    legend: [
      { color: 'var(--accent)', label: 'Verified & Closed' },
      { color: 'var(--warning)', label: 'Still Open (Partial)' },
      { color: 'var(--danger)', label: 'Reopened' }
    ]
  });
};

// Diagram 3: Release Points <-> Release Management Auto-Sync Workflow
const renderReleaseSyncSvg = () => {
  const id = 'relsync';
  const body = `
    <!-- Subgraph Left: Release Points -->
    <rect x="16" y="18" width="268" height="320" rx="14" class="hlp-svg-subg" />
    <text x="32" y="40" class="hlp-svg-subg-label">RELEASE POINTS CHECKLISTS</text>

    <!-- Subgraph Right: Release Management -->
    <rect x="572" y="18" width="330" height="320" rx="14" class="hlp-svg-subg ext" />
    <text x="588" y="40" class="hlp-svg-subg-label">RELEASE MANAGEMENT (AUTO-SYNC)</text>

    <!-- Internal Left edges -->
    <path d="M 150 124 L 150 156" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" />
    <path d="M 150 220 L 150 250" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />

    <!-- Left -> Matcher -->
    <path d="M 262 280 C 308 280, 300 184, 342 184" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    ${hlpSvgEdgeLabel(310, 240, 'Save / Boot')}

    <!-- Matcher -> Right -->
    <path d="M 516 184 C 544 184, 550 100, 594 100" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 516 184 L 594 190" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />

    <!-- Internal Right edges -->
    <path d="M 737 132 L 737 156" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 737 224 L 737 248" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />

    <!-- Nodes -->
    ${hlpSvgNode({ x: 38, y: 64, w: 224, h: 60, title: 'Import Jira / Add Ticket', sub: 'Search Jira or Paste Browse URL', tone: 'info', nav: 'releasepoints' })}
    ${hlpSvgNode({ x: 38, y: 160, w: 224, h: 60, title: 'Live Status & Developer', sub: 'Real-time Status Pill + Copy Link', tone: 'accent', nav: 'releasepoints' })}
    ${hlpSvgNode({ x: 38, y: 254, w: 224, h: 56, shape: 'stadium', title: 'Checklist Save / Edit', sub: 'Triggers syncReleaseWorkItems()', nav: 'releasepoints' })}

    ${hlpSvgNode({ x: 344, y: 126, w: 170, h: 116, shape: 'diamond', title: 'Match Release', sub: 'Link / Ver / Title', tone: 'purple' })}

    ${hlpSvgNode({ x: 598, y: 66, w: 278, h: 64, title: 'Smart Deduplication', sub: 'Skips existing CIMTrack-747 / shorthand', nav: 'releases' })}
    ${hlpSvgNode({ x: 598, y: 160, w: 278, h: 64, title: 'Sync Work Items Field', sub: 'Appends new & prunes removed RP keys', tone: 'accent', nav: 'releases' })}
    ${hlpSvgNode({ x: 598, y: 252, w: 278, h: 64, title: 'Release Details & Notes', sub: 'Clickable Chips + Readiness + MD Notes', tone: 'purple', nav: 'releases' })}
  `;
  return hlpWrapDiagram({
    id,
    title: 'Flowchart: Release Points → Release Management Auto-Sync',
    subtitle: 'Checklist tickets stay automatically synchronized with Release Work Items and formatted Release Details (new & historical releases).',
    badge: 'Workflow 2 · v4.5.0',
    vbW: 920,
    vbH: 356,
    bodySvg: body
  });
};

// Diagram 4: Interactive Entity Relationship (ER) Hub Diagram
const renderEntityRelationSvg = () => {
  const id = 'er';
  const body = `
    <rect x="16" y="16" width="888" height="414" rx="14" class="hlp-svg-subg" />
    <text x="32" y="38" class="hlp-svg-subg-label">RELATIONAL HUB MAP — CLICK ANY MODULE NODE TO OPEN ITS MANUAL</text>

    <!-- Connector Lines from Hubs to Modules -->
    <!-- PROJECT (cx: 300, bot: 126) -> Tasks(125,186), Jira(335,186), Releases(545,186), TestCases(760,186) -->
    <path d="M 245 126 L 125 186" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 305 126 L 335 186" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" />
    <path d="M 350 126 L 545 186" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 380 120 C 530 138, 660 155, 760 186" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />

    <!-- DEVELOPER (cx: 620, bot: 126) -> Tasks, Releases, Timeline, ReleasePoints -->
    <path d="M 555 122 C 420 142, 240 162, 165 186" class="hlp-svg-edge purple" marker-end="url(#hlp-arr-${id})" />
    <path d="M 605 126 L 565 186" class="hlp-svg-edge purple" marker-end="url(#hlp-arr-${id})" />
    <path d="M 665 126 L 780 186" class="hlp-svg-edge purple" marker-end="url(#hlp-arr-${id})" />

    <!-- Middle -> Bottom flows -->
    <path d="M 125 258 L 125 322" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />
    <path d="M 335 258 L 335 322" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" />
    <path d="M 335 258 L 185 186" class="hlp-svg-edge dashed" marker-end="url(#hlp-arr-${id})" />
    <path d="M 545 258 L 545 322" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" marker-start="url(#hlp-arr-acc-${id})" />
    <path d="M 760 258 L 760 322" class="hlp-svg-edge" marker-end="url(#hlp-arr-${id})" />

    ${hlpSvgEdgeLabel(172, 154, '1 : N')}
    ${hlpSvgEdgeLabel(320, 154, 'Key Sync')}
    ${hlpSvgEdgeLabel(460, 154, 'Versions')}
    ${hlpSvgEdgeLabel(545, 290, 'Work Items')}
    ${hlpSvgEdgeLabel(125, 290, 'Dates')}
    ${hlpSvgEdgeLabel(335, 290, '30s Watch')}
    ${hlpSvgEdgeLabel(760, 290, 'Project Scope')}

    <!-- Top Anchor Hubs -->
    ${hlpSvgNode({ x: 185, y: 58, w: 230, h: 68, title: 'PROJECT', sub: 'Web / Mobile App · Envs · Versions', tone: 'accent', nav: 'projects' })}
    ${hlpSvgNode({ x: 505, y: 58, w: 230, h: 68, title: 'DEVELOPER', sub: 'Assignees · Team · Jira Routing', tone: 'indigo', nav: 'developers' })}

    <!-- Row 2 -->
    ${hlpSvgNode({ x: 35, y: 188, w: 185, h: 68, title: 'Tasks & Kanban', sub: 'Execution · QA Checklists', tone: 'accent', nav: 'tasks' })}
    ${hlpSvgNode({ x: 245, y: 188, w: 185, h: 68, title: 'Jira Sync Engine', sub: 'Issues · Statuses · ADF', tone: 'info', nav: 'jira' })}
    ${hlpSvgNode({ x: 455, y: 188, w: 185, h: 68, title: 'Release Management', sub: '7 Stages · Release Notes', tone: 'warn', nav: 'releases' })}
    ${hlpSvgNode({ x: 668, y: 188, w: 204, h: 68, title: 'Test Cases & Modules', sub: 'Scenarios · Excel Import', tone: 'accent', nav: 'testcases' })}

    <!-- Row 3 -->
    ${hlpSvgNode({ x: 35, y: 324, w: 185, h: 68, title: 'Timeline & Calendar', sub: 'Gantt Bars · Daily Agenda', tone: 'purple', nav: 'timeline' })}
    ${hlpSvgNode({ x: 245, y: 324, w: 185, h: 68, title: 'Notifications', sub: '30s Poll · Desktop Alerts', tone: 'warn', nav: 'notifications' })}
    ${hlpSvgNode({ x: 455, y: 324, w: 185, h: 68, title: 'Release Points', sub: 'Checklists · Status Pills', tone: 'accent', nav: 'releasepoints' })}
    ${hlpSvgNode({ x: 668, y: 324, w: 204, h: 68, title: 'Notes & Insights', sub: 'Markdown Docs · Triage', nav: 'notes' })}
  `;
  return hlpWrapDiagram({
    id,
    title: 'Entity-Relationship & Module Connection Map',
    subtitle: 'Every artifact orbits Projects & Developers. Click any node below to jump straight to that module\'s documentation.',
    badge: 'Interactive ER Map',
    vbW: 920,
    vbH: 446,
    bodySvg: body
  });
};

// Diagram 5: Dynamic Per-Module Inbound -> Module -> Outbound SVG Flow
const renderModuleFlowSvg = (mod) => {
  const inbound = mod.inbound || [];
  const outbound = mod.outbound || [];
  const rows = Math.max(inbound.length, outbound.length, 1);
  const rowH = 82;
  const vbH = Math.max(210, rows * rowH + 54);
  const cyCenter = vbH / 2;
  const id = `mod-${mod.id}`;

  const centerNode = { x: 350, y: cyCenter - 36, w: 180, h: 72, title: mod.name, sub: mod.badge, tone: 'accent' };
  const leftNodes = inbound.map((r, idx) => {
    const step = (vbH - 40) / inbound.length;
    const ny = 20 + idx * step + (step - 60) / 2;
    return { ...r, x: 24, y: ny, w: 210, h: 60 };
  });
  const rightNodes = outbound.map((r, idx) => {
    const step = (vbH - 40) / outbound.length;
    const ny = 20 + idx * step + (step - 60) / 2;
    return { ...r, x: 646, y: ny, w: 210, h: 60 };
  });

  const leftEdges = leftNodes.map(n => {
    const x1 = n.x + n.w;
    const y1 = n.y + n.h / 2;
    const x2 = centerNode.x;
    const y2 = cyCenter;
    const mx = (x1 + x2) / 2;
    const ly = y1 * 0.6 + y2 * 0.4;
    return `
      <path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" class="hlp-svg-edge info" marker-end="url(#hlp-arr-${id})" />
      ${hlpSvgEdgeLabel(mx, ly, n.badge)}`;
  }).join('');

  const rightEdges = rightNodes.map(n => {
    const x1 = centerNode.x + centerNode.w;
    const y1 = cyCenter;
    const x2 = n.x;
    const y2 = n.y + n.h / 2;
    const mx = (x1 + x2) / 2;
    const ly = y1 * 0.4 + y2 * 0.6;
    return `
      <path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
      ${hlpSvgEdgeLabel(mx, ly, n.badge)}`;
  }).join('');

  const body = `
    <rect x="8" y="8" width="864" height="${vbH - 16}" rx="12" class="hlp-svg-subg" />
    ${leftEdges}
    ${rightEdges}
    ${leftNodes.map(n => hlpSvgNode({ x: n.x, y: n.y, w: n.w, h: n.h, title: n.name, sub: n.desc.slice(0, 34) + (n.desc.length > 34 ? '…' : ''), tone: 'info', nav: n.id || '' })).join('')}
    ${hlpSvgNode(centerNode)}
    ${rightNodes.map(n => hlpSvgNode({ x: n.x, y: n.y, w: n.w, h: n.h, title: n.name, sub: n.desc.slice(0, 34) + (n.desc.length > 34 ? '…' : ''), tone: 'purple', nav: n.id || '' })).join('')}
  `;

  return hlpWrapDiagram({
    id,
    title: `${mod.name} Data Flow`,
    subtitle: 'Click any connected node to jump to its module documentation.',
    badge: 'Module Flow',
    vbW: 880,
    vbH,
    bodySvg: body
  });
};

// Diagram 6: Product Commercialization & Future Roadmap Flow
const renderRoadmapSvg = () => {
  const id = 'roadmap';
  const body = `
    <rect x="16" y="16" width="888" height="156" rx="14" class="hlp-svg-subg" />
    <text x="32" y="38" class="hlp-svg-subg-label">UPCOMING 4-PHASE PRODUCT ROADMAP (FROM ROADMAP.MD)</text>

    <path d="M 224 102 L 258 102" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 454 102 L 488 102" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />
    <path d="M 684 102 L 718 102" class="hlp-svg-edge accent" marker-end="url(#hlp-arr-acc-${id})" />

    ${hlpSvgNode({ x: 32, y: 64, w: 190, h: 76, title: 'Phase 1: Login & Auth', sub: 'Google + Email · Guest Migration', tone: 'accent' })}
    ${hlpSvgNode({ x: 262, y: 64, w: 190, h: 76, title: 'Phase 2: Dev & QA Modes', sub: 'Role Switch · Assigned-to-Me', tone: 'info' })}
    ${hlpSvgNode({ x: 492, y: 64, w: 190, h: 76, title: 'Phase 3: Clair Pro ($9)', sub: 'Cloud Sync · Stripe Checkout', tone: 'warn' })}
    ${hlpSvgNode({ x: 722, y: 64, w: 168, h: 76, title: 'Phase 4: Team Sharing', sub: 'Shared Workspaces & Live Checks', tone: 'purple' })}
  `;
  return hlpWrapDiagram({
    id,
    title: 'Future Product Roadmap Pipeline',
    subtitle: 'Clean, staged path from local-first v5.3.1 cloud-sync foundations to Developer + QA personas, Pro tiers, and team workspaces.',
    badge: 'Roadmap',
    vbW: 920,
    vbH: 188,
    bodySvg: body
  });
};

// ─── Full-Page Help Renderer ───
const renderHelpPage = () => {
  const hero = buildPageHero({
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none"/></svg>`,
    title: 'Help & System Guide',
    subtitle: 'Full architecture diagrams, workflow flowcharts, module documentation, and keyboard shortcuts.',
    stats: [
      { label: 'Modules', value: HELP_MODULES.length },
      { label: 'Flow Diagrams', value: '5+' },
      { label: 'Version', value: 'v5.3.1', color: '#4ade80' }
    ]
  });

  const quickTabs = [
    { id: 'overview', label: 'Overview & Architecture' },
    { id: 'workflows', label: 'Workflow Flowcharts' },
    { id: 'relations', label: 'ER System Map' },
    { id: 'commands', label: 'Commands & Shortcuts' },
    { id: 'roadmap', label: 'Future Roadmap' }
  ];

  const toolbar = `
    <div class="filters-bar tk-toolbar std-toolbar hlp-toolbar">
      <div class="page-search-wrap hlp-search-wrap">
        <svg class="page-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
        <input type="text" class="page-search-input" id="helpPageSearch" placeholder="Search workflows, modules, Jira, Release Points, shortcuts…" value="${escapeHtml(helpState.searchQuery)}" />
        ${helpState.searchQuery ? `<button type="button" class="page-search-clear" id="helpPageSearchClear">✕</button>` : ''}
      </div>
      <div class="hlp-quick-tabs" role="tablist">
        ${quickTabs.map(t => `<button type="button" class="hlp-qtab ${helpState.activeSection === t.id ? 'active' : ''}" data-navtarget="${t.id}">${escapeHtml(t.label)}</button>`).join('')}
        <button type="button" class="btn-primary hlp-tour-btn" data-action="start-tour" title="Interactive spotlight tour across every page">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg>
          <span>Start Guided Tour</span>
        </button>
      </div>
    </div>`;

  return `
    <div class="tc-page hlp-page" id="helpPageRoot">
      ${hero}
      ${toolbar}
      <div class="hlp-shell">
        <aside class="hlp-sidebar" aria-label="Documentation topics">
          <div class="hlp-nav-scroll" id="helpNavList">
            ${renderHelpNavItems()}
          </div>
        </aside>
        <section class="hlp-canvas" id="helpCanvas">
          ${renderHelpCanvasContent()}
        </section>
      </div>
    </div>
  `;
};

const renderHelpNavItems = () => {
  const q = helpState.searchQuery;

  const startTopics = [
    { id: 'overview', name: 'Overview & Architecture', icon: `<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>`, color: '#059669' },
    { id: 'workflows', name: 'Workflow Flowcharts', icon: `<polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>`, color: '#2563eb' },
    { id: 'relations', name: 'ER Relational Map', icon: `<circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><line x1="8.5" y1="8.5" x2="15.5" y2="15.5"/><circle cx="18" cy="6" r="3"/><line x1="15.5" y1="8.5" x2="8.5" y2="15.5"/>`, color: '#0284c7' }
  ].filter(t => !q || t.name.toLowerCase().includes(q) || 'architecture local-first privacy sqlite diagrams mermaid workflows'.includes(q));

  const filteredModules = HELP_MODULES.filter(m => {
    if (!q) return true;
    return m.name.toLowerCase().includes(q) ||
      m.summary.toLowerCase().includes(q) ||
      m.badge.toLowerCase().includes(q) ||
      m.features.some(f => f.title.toLowerCase().includes(q) || f.desc.toLowerCase().includes(q));
  });

  const toolTopics = [
    { id: 'commands', name: 'Command Palette (Ctrl+K)', icon: `<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>`, color: '#d97706' },
    { id: 'shortcuts', name: 'Keyboard Shortcuts', icon: `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 16h8"/>`, color: '#7c3aed' },
    { id: 'roadmap', name: 'Future Roadmap', icon: `<path d="M13 10V3L4 14h7v7l9-11h-7z"/>`, color: '#ea580c' }
  ].filter(t => !q || t.name.toLowerCase().includes(q) || 'commands hotkeys shortcuts ctrl+k roadmap auth pro'.includes(q));

  let html = '';

  const renderGroup = (title, items) => {
    if (!items.length) return '';
    return `
      <div class="hlp-nav-group">
        <div class="hlp-nav-group-title">${title}</div>
        ${items.map(item => {
          const active = helpState.activeSection === item.id;
          return `
            <button type="button" class="hlp-nav-item ${active ? 'active' : ''}" data-navtarget="${item.id}" title="${escapeHtml(item.name)}">
              <span class="hlp-nav-icon" style="color:${item.color || 'var(--accent)'}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${item.icon}</svg></span>
              <span class="hlp-nav-label">${escapeHtml(item.name)}</span>
              ${item.color ? `<span class="hlp-nav-dot" style="background:${item.color}"></span>` : ''}
            </button>`;
        }).join('')}
      </div>`;
  };

  html += renderGroup('Getting Started & Diagrams', startTopics);
  html += renderGroup(`All Modules (${filteredModules.length})`, filteredModules);
  html += renderGroup('Power Tools & Plans', toolTopics);

  if (!html) {
    html = `<div style="padding:24px 12px;text-align:center;color:var(--text-muted);font-size:12.5px;">No topics found for “${escapeHtml(q)}”.</div>`;
  }
  return html;
};

const renderHelpCanvasContent = () => {
  const active = helpState.activeSection;

  // 1. Overview & Architecture
  if (active === 'overview') {
    return `
      <div class="help-doc-hero">
        <div class="help-dh-meta">
          <div class="help-dh-icon" style="background:var(--accent-subtle); color:var(--accent);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </div>
          <div class="help-dh-title-wrap">
            <h2>Architecture &amp; Core Philosophy <span class="help-dh-tag" style="background:var(--accent-subtle); color:var(--accent);">Local-First v5.3.1</span></h2>
            <p class="help-dh-summary">Clair runs natively in your browser using SQLite WebAssembly + IndexedDB durability, synchronizing directly with Jira Cloud with zero remote servers.</p>
          </div>
        </div>
        <button type="button" class="help-dh-jump-btn" data-navtarget="workflows">
          <span>View Flow Diagrams</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
        </button>
      </div>

      ${renderArchitectureFlowSvg()}

      <div class="help-section-title">The Four Architectural Pillars</div>
      <div class="help-feature-grid">
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#059669;"></span>1. WebAssembly SQLite Engine</div>
          <p class="help-fc-body">ACID-compliant SQLite 3 running in-memory via WebAssembly. Reads and writes across all 14 tables execute locally at 0ms latency.</p>
        </div>
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#0284c7;"></span>2. Durable IndexedDB Persistence</div>
          <p class="help-fc-body">Serialized SQLite bytes persist to IndexedDB after every commit and broadcast across open Clair tabs via BroadcastChannel.</p>
        </div>
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#7c3aed;"></span>3. Direct Jira Cloud Integration</div>
          <p class="help-fc-body">Connects straight to Jira Cloud REST v3 APIs with local ticket caching, 30s background change polling, and automated RFQA task batches.</p>
        </div>
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#ea580c;"></span>4. Automated Backups &amp; Excel Reports</div>
          <p class="help-fc-body">Scheduled background alarms export daily JSON backups while Settings generates styled multi-sheet Excel workbooks anytime.</p>
        </div>
      </div>

      <div class="help-section-title">Technical Specifications</div>
      <div class="help-matrix-table-wrap">
        <table class="help-matrix-table">
          <thead>
            <tr><th>Component</th><th>Technology</th><th>Implementation Detail</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>Database Engine</strong></td><td>SQLite 3 (sql.js WASM)</td><td>In-memory relational SQL engine across 14 structured tables + metadata store</td></tr>
            <tr><td><strong>Durability</strong></td><td>IndexedDB + Multi-tab Sync</td><td>Binary snapshot serialization with sequential save queue &amp; BroadcastChannel reload</td></tr>
            <tr><td><strong>Background Automation</strong></td><td>Chrome Alarms + Service Worker</td><td>30-second Jira change watcher, 2-hour office QA sync slots, daily auto-backup</td></tr>
            <tr><td><strong>Export Formats</strong></td><td>Portable JSON &amp; Excel (.xlsx)</td><td>Single-file JSON archives + Chart/KPI formatted Excel workbooks</td></tr>
            <tr><td><strong>Runtime</strong></td><td>Chrome Extension MV3</td><td>100% vanilla HTML/CSS/JS — zero external CDN dependencies or build steps</td></tr>
          </tbody>
        </table>
      </div>

      <div class="help-protip-box" style="margin-top:20px;">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        <div><strong>Local Privacy Guarantee:</strong> All project environments, test suites, notes, and Jira tokens stay strictly inside your browser's local database.</div>
      </div>
    `;
  }

  // 2. End-to-End Workflows & Flowcharts
  if (active === 'workflows') {
    return `
      <div class="help-doc-hero">
        <div class="help-dh-meta">
          <div class="help-dh-icon" style="background:var(--info-light); color:var(--info);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          </div>
          <div class="help-dh-title-wrap">
            <h2>Workflow Flowcharts &amp; Pipelines <span class="help-dh-tag" style="background:var(--info-light); color:var(--info);">Visual Guides</span></h2>
            <p class="help-dh-summary">Step-by-step flow diagrams illustrating Clair's automated Jira QA verification loop and Release Work Items synchronization.</p>
          </div>
        </div>
      </div>

      ${renderQaWorkflowSvg()}
      ${renderReleaseSyncSvg()}

      <div class="help-section-title">How Automated Jira Routing Works</div>
      <div class="help-matrix-table-wrap">
        <table class="help-matrix-table">
          <thead>
            <tr><th>Trigger</th><th>When It Runs</th><th>What Gets Synced</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>Startup Catch-Up</strong></td><td>1.5s after opening Clair</td><td>Recovers last 24h of missed Jira comments, status changes, and newly Ready-for-QA tickets after sleep/shutdown</td></tr>
            <tr><td><strong>Background Watcher</strong></td><td>Every 30 seconds (chrome.alarms)</td><td>Polls visible (non-hidden) linked Jira projects for updates &amp; posts unread bell + desktop notifications</td></tr>
            <tr><td><strong>Check Now Button</strong></td><td>Notifications page manual click</td><td>Runs both Jira change polling AND the RFQA auto-task pipeline simultaneously</td></tr>
            <tr><td><strong>QA Task Sync</strong></td><td>9:30, 11:30, 1:30, 3:30, 5:30 PM</td><td>Groups new RFQA tickets (up to 5 per task) into project-routed Ticket Closing tasks</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  // 3. Relational Flow Map (ER Map)
  if (active === 'relations') {
    return `
      <div class="help-doc-hero">
        <div class="help-dh-meta">
          <div class="help-dh-icon" style="background:var(--info-light); color:var(--info);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="6" cy="6" r="3"/><circle cx="18" cy="18" r="3"/><line x1="8.5" y1="8.5" x2="15.5" y2="15.5"/><circle cx="18" cy="6" r="3"/><line x1="15.5" y1="8.5" x2="8.5" y2="15.5"/></svg>
          </div>
          <div class="help-dh-title-wrap">
            <h2>Entity-Relationship &amp; Data Map <span class="help-dh-tag" style="background:var(--info-light); color:var(--info);">ER Diagram</span></h2>
            <p class="help-dh-summary">Explore how Projects and Developers anchor Tasks, Jira Sync, Releases, Release Points, Test Cases, and Schedules.</p>
          </div>
        </div>
      </div>

      ${renderEntityRelationSvg()}

      <div class="help-section-title">Relational Connections Matrix</div>
      <div class="help-matrix-table-wrap">
        <table class="help-matrix-table">
          <thead>
            <tr><th>Source</th><th>Relationship</th><th>Target</th><th>Operational Behavior</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>Projects</strong></td><td>1 to Many</td><td><strong>Tasks &amp; Insights</strong></td><td>Tasks link to one or more project IDs; Project Details aggregates completion %, timelines, and team load.</td></tr>
            <tr><td><strong>Developers</strong></td><td>Many to Many</td><td><strong>Projects &amp; Tasks</strong></td><td>Determines contextual dropdowns, Timeline developer lanes, and automatic Jira assignee routing.</td></tr>
            <tr><td><strong>Release Points</strong></td><td>Auto Sync</td><td><strong>Release Management</strong></td><td>Checklist tickets automatically populate and update Release Management Work Items (via link, version, or title).</td></tr>
            <tr><td><strong>Jira Cloud</strong></td><td>Bi-Directional</td><td><strong>Tasks, Points &amp; Alerts</strong></td><td>Feeds live statuses into Release Points, auto-creates QA Ticket Closing tasks, and triggers 30s notifications.</td></tr>
            <tr><td><strong>Test Cases</strong></td><td>Grouped by</td><td><strong>Project Modules</strong></td><td>Functional scenarios track pass/fail metrics and feed directly into Dashboard KPIs &amp; Excel reports.</td></tr>
          </tbody>
        </table>
      </div>
    `;
  }

  // 4. Commands & Shortcuts
  if (active === 'commands' || active === 'shortcuts') {
    return `
      <div class="help-doc-hero">
        <div class="help-dh-meta">
          <div class="help-dh-icon" style="background:var(--warning-light); color:var(--warning);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>
          </div>
          <div class="help-dh-title-wrap">
            <h2>Command Palette &amp; Keyboard Shortcuts <span class="help-dh-tag" style="background:var(--warning-light); color:var(--warning);">Ctrl+K</span></h2>
            <p class="help-dh-summary">Press <kbd>Ctrl+K</kbd> (or <kbd>⌘K</kbd>) anywhere to search projects, Jira tickets, tasks, or run <code>&gt;</code> quick commands.</p>
          </div>
        </div>
      </div>

      <div class="help-section-title">Command Palette Quick Actions</div>
      <div class="help-cmd-list">
        ${[
          ['> New Task: [title] @[dev] #[project]', '> New Task: Fix login bug @Rutvik #CIMTrack', 'Opens the New Task modal with title, assignee, and project pre-filled.'],
          ['> Sync Jira Now', '> Sync Jira Now', 'Immediately triggers the Jira watcher and Ready-for-QA sync pipeline.'],
          ['> Toggle Dark/Light Mode', '> Toggle Dark/Light Mode', 'Switches between Clean Light and High-Contrast Dark modes instantly.'],
          ['> Export Backup', '> Export Backup', 'Downloads a complete JSON archive of your SQLite workspace.'],
          ['> Go to [Project Name]', '> Go to Tender 360', 'Jumps directly to that project\'s Project Details overview page.'],
          ['> Help / > Help: Flow Diagrams', '> Help', 'Opens this full-page Help & Architecture Guide.']
        ].map(([code, copyVal, desc]) => `
          <div class="help-cmd-row">
            <div class="help-cmd-code-wrap">
              <span class="help-cmd-code">${escapeHtml(code)}</span>
              <button type="button" class="help-cmd-copy-btn" data-copy="${escapeHtml(copyVal)}">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>Copy
              </button>
            </div>
            <span class="help-cmd-desc">${escapeHtml(desc)}</span>
          </div>`).join('')}
      </div>

      <div class="help-section-title">Global Keyboard Shortcuts</div>
      <div class="help-hotkeys-grid">
        <div class="help-hk-item"><span class="help-hk-label">Open Command Palette / Global Search</span><div class="help-hk-keys"><kbd>Ctrl</kbd><kbd>K</kbd></div></div>
        <div class="help-hk-item"><span class="help-hk-label">Save &amp; Commit Active Modal Form</span><div class="help-hk-keys"><kbd>Ctrl</kbd><kbd>Enter</kbd></div></div>
        <div class="help-hk-item"><span class="help-hk-label">Close Active Modal or Palette</span><div class="help-hk-keys"><kbd>Esc</kbd></div></div>
        <div class="help-hk-item"><span class="help-hk-label">Paste Screenshot into QA Ticket Closing</span><div class="help-hk-keys"><kbd>Ctrl</kbd><kbd>V</kbd></div></div>
        <div class="help-hk-item"><span class="help-hk-label">Toggle Release Point Checklist Item</span><div class="help-hk-keys"><kbd>Space</kbd><kbd>Enter</kbd></div></div>
        <div class="help-hk-item"><span class="help-hk-label">Navigate Command Search Results</span><div class="help-hk-keys"><kbd>↑</kbd><kbd>↓</kbd></div></div>
      </div>

      <div class="help-protip-box">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
        <div><strong>Power User Tip:</strong> Type any Jira issue key (e.g. <code>CIMTRACK-747</code>) in <kbd>Ctrl+K</kbd> to jump straight to that ticket on the Jira page with its details &amp; comments panel already expanded.</div>
      </div>
    `;
  }

  // 5. Future Roadmap Overview
  if (active === 'roadmap') {
    return `
      <div class="help-doc-hero">
        <div class="help-dh-meta">
          <div class="help-dh-icon" style="background:var(--violet-light); color:var(--violet);">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
          </div>
          <div class="help-dh-title-wrap">
            <h2>Product Vision &amp; Future Roadmap <span class="help-dh-tag" style="background:var(--violet-light); color:var(--violet);">ROADMAP.md</span></h2>
            <p class="help-dh-summary">Clair's planned evolution from local-first QA &amp; release tracker into a dual-persona Developer + QA SaaS extension.</p>
          </div>
        </div>
      </div>

      ${renderRoadmapSvg()}

      <div class="help-feature-grid">
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#059669;"></span>Phase 1: User Login &amp; Auth</div>
          <p class="help-fc-body">1-click Google OAuth &amp; Email/Password via Supabase Auth, local Guest Mode onboarding with seamless cloud upload, and account profile controls.</p>
        </div>
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#0284c7;"></span>Phase 2: Developer vs. QA Mode</div>
          <p class="help-fc-body">Role selector hiding QA clutter for engineers, "Assigned to Me" Jira auto-task creation, 1-click Git branch/commit copies, and Daily Standup generator.</p>
        </div>
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#d97706;"></span>Phase 3: Clair Pro Cloud Sync</div>
          <p class="help-fc-body">Multi-device background sync keeping local 0ms SQLite speed, automated cloud recovery backups, and Stripe Pro upgrades.</p>
        </div>
        <div class="help-feat-card">
          <div class="help-fc-header"><span class="help-fc-dot" style="background:#7c3aed;"></span>Phase 4: Team Workspaces</div>
          <p class="help-fc-body">Invite teammates by email to collaborate live on shared Release Point checklists and team release coordination.</p>
        </div>
      </div>
    `;
  }

  // 6. Individual Module Deep-Dive
  const mod = HELP_MODULES.find(m => m.id === active);
  if (mod) {
    return `
      <div class="help-doc-hero">
        <div class="help-dh-meta">
          <div class="help-dh-icon" style="background:${mod.color}18; color:${mod.color};">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${mod.icon}</svg>
          </div>
          <div class="help-dh-title-wrap">
            <h2>${escapeHtml(mod.name)} <span class="help-dh-tag" style="background:${mod.color}18; color:${mod.color};">${escapeHtml(mod.badge)}</span></h2>
            <p class="help-dh-summary">${escapeHtml(mod.summary)}</p>
          </div>
        </div>
        <button type="button" class="help-dh-jump-btn" data-jumpview="${mod.id}">
          <span>Open ${escapeHtml(mod.name)}</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/></svg>
        </button>
      </div>

      ${renderModuleFlowSvg(mod)}

      <div class="help-section-title">Core Capabilities &amp; Features</div>
      <div class="help-feature-grid">
        ${mod.features.map(f => `
          <div class="help-feat-card">
            <div class="help-fc-header">
              <span class="help-fc-dot" style="background:${mod.color};"></span>
              ${escapeHtml(f.title)}
            </div>
            <p class="help-fc-body">${escapeHtml(f.desc)}</p>
          </div>
        `).join('')}
      </div>

      <div class="help-section-title">Connected Modules Breakdown</div>
      <div class="help-relations-grid">
        ${(mod.inbound || []).map(r => `
          <div class="help-rel-card clickable" data-navtarget="${r.id || ''}">
            <div class="help-rc-head">
              <span>Inbound Input</span>
              <span class="help-rc-badge">${escapeHtml(r.badge)}</span>
            </div>
            <span class="help-rc-target">← ${escapeHtml(r.name)}</span>
            <p class="help-rc-desc">${escapeHtml(r.desc)}</p>
          </div>
        `).join('')}
        ${(mod.outbound || []).map(r => `
          <div class="help-rel-card clickable" data-navtarget="${r.id || ''}">
            <div class="help-rc-head">
              <span>Outbound Output</span>
              <span class="help-rc-badge">${escapeHtml(r.badge)}</span>
            </div>
            <span class="help-rc-target">→ ${escapeHtml(r.name)}</span>
            <p class="help-rc-desc">${escapeHtml(r.desc)}</p>
          </div>
        `).join('')}
      </div>

      ${mod.proTip ? `
        <div class="help-protip-box">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
          <div><strong>Pro Tip:</strong> ${escapeHtml(mod.proTip)}</div>
        </div>
      ` : ''}
    `;
  }

  return `<div style="padding:40px;text-align:center;color:var(--text-muted);">Select a topic from the sidebar to explore documentation and diagrams.</div>`;
};

const selectHelpSection = (target) => {
  if (!target) return;
  helpState.activeSection = target;
  const root = document.getElementById('helpPageRoot');
  if (!root) return;
  const navList = root.querySelector('#helpNavList');
  if (navList) navList.innerHTML = renderHelpNavItems();
  root.querySelectorAll('.hlp-qtab').forEach(tab => {
    const tId = tab.dataset.navtarget;
    const isMatch = tId === target || (tId === 'commands' && target === 'shortcuts');
    tab.classList.toggle('active', isMatch);
  });
  const canvas = root.querySelector('#helpCanvas');
  if (canvas) canvas.innerHTML = renderHelpCanvasContent();
  const mainCt = document.getElementById('mainContent');
  if (mainCt) mainCt.scrollTop = 0;
  initHelpPage();
};

const initHelpPage = () => {
  const root = document.getElementById('helpPageRoot');
  if (!root) return;

  const searchInput = root.querySelector('#helpPageSearch');
  if (searchInput) {
    searchInput.oninput = (e) => {
      helpState.searchQuery = e.target.value.toLowerCase().trim();
      const navList = root.querySelector('#helpNavList');
      if (navList) navList.innerHTML = renderHelpNavItems();
      initHelpNavDelegation(root);
    };
  }

  const clearBtn = root.querySelector('#helpPageSearchClear');
  if (clearBtn) {
    clearBtn.onclick = () => {
      helpState.searchQuery = '';
      if (searchInput) searchInput.value = '';
      render();
    };
  }

  initHelpNavDelegation(root);

  root.querySelectorAll('[data-jumpview]').forEach(btn => {
    btn.onclick = () => {
      const view = btn.dataset.jumpview;
      if (typeof setView === 'function') setView(view);
    };
  });

  root.querySelectorAll('[data-copy]').forEach(btn => {
    btn.onclick = async () => {
      const text = btn.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
        const originalHtml = btn.innerHTML;
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg> Copied!`;
        btn.style.color = 'var(--accent)';
        btn.style.borderColor = 'var(--accent)';
        setTimeout(() => {
          btn.innerHTML = originalHtml;
          btn.style.color = '';
          btn.style.borderColor = '';
        }, 1800);
      } catch (err) {
        console.warn('Clipboard write failed:', err);
      }
    };
  });
};

const initHelpNavDelegation = (root) => {
  root.querySelectorAll('[data-navtarget]').forEach(btn => {
    const t = btn.dataset.navtarget;
    if (!t) return;
    btn.onclick = () => selectHelpSection(t);
    btn.onkeydown = (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selectHelpSection(t);
      }
    };
  });
};
