// Clair — js/about.js: About Clair, Developer Profile, Policies, Usage Guidelines & Copyright/Rights.
// Runs purely locally with zero inline script handlers (MV3 CSP safe).

let aboutState = {
  activeTab: 'all' // 'all' | 'developer' | 'policies' | 'guidelines' | 'rights'
};

const DEVELOPER_EMAIL = 'aydnapdwip@gmail.com';

const getClairVersion = () => {
  try {
    if (typeof chrome !== 'undefined' && chrome.runtime && typeof chrome.runtime.getManifest === 'function') {
      return chrome.runtime.getManifest().version || '5.3.1';
    }
  } catch (e) { /* ignore */ }
  const tag = document.getElementById('appVersion')?.textContent || '';
  const m = tag.match(/(\d+\.\d+\.\d+)/);
  return m ? m[1] : '5.3.1';
};

const openAboutPage = (tab = 'all') => {
  if (tab) aboutState.activeTab = tab;
  if (typeof setView === 'function') setView('about');
};

const renderAboutSectionDeveloper = (ver) => `
  <section class="abt-section" id="abt-sec-developer">
    <div class="abt-section-head">
      <div class="abt-section-title-row">
        <span class="abt-sec-badge dev">Developer</span>
        <h2>About the Developer</h2>
      </div>
      <p>Designed, engineered, and maintained with a local-first philosophy for engineering and QA teams.</p>
    </div>

    <div class="abt-dev-card">
      <div class="abt-dev-top">
        <div class="abt-dev-identity">
          <div class="abt-dev-avatar" aria-hidden="true">DP</div>
          <div class="abt-dev-info">
            <div class="abt-dev-name-row">
              <h3>Dwip Pandya</h3>
              <span class="abt-role-pill">Creator &amp; Lead Developer</span>
            </div>
            <div class="abt-dev-meta">
              <span class="abt-meta-chip">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/></svg>
                <span>India</span>
              </span>
              <span class="abt-meta-chip">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                <span>${DEVELOPER_EMAIL}</span>
              </span>
            </div>
          </div>
        </div>

        <div class="abt-dev-actions">
          <button type="button" class="btn-primary abt-btn" data-about-copy="${DEVELOPER_EMAIL}">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
            <span>Copy Email</span>
          </button>
          <button type="button" class="btn-ghost abt-btn" data-about-nav="help">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><circle cx="12" cy="17" r="0.8" fill="currentColor" stroke="none"/></svg>
            <span>System Guide</span>
          </button>
          <button type="button" class="btn-ghost abt-btn" data-action="start-tour">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polygon points="10 8 16 12 10 16 10 8"/></svg>
            <span>Product Tour</span>
          </button>
        </div>
      </div>

      <p class="abt-dev-bio">
        Built to unify project environments, Kanban execution, Ready-for-QA Jira automation, test case repositories, and release readiness checklists inside one fast, privacy-respecting local workspace — with zero server setup required.
      </p>

      <div class="abt-specs-grid">
        <div class="abt-spec-item">
          <span class="abt-spec-label">Extension Runtime</span>
          <strong>v${escapeHtml(ver)} · Manifest V3</strong>
        </div>
        <div class="abt-spec-item">
          <span class="abt-spec-label">Local Persistence</span>
          <strong>SQLite WASM + IndexedDB</strong>
        </div>
        <div class="abt-spec-item">
          <span class="abt-spec-label">Cloud Sync (Optional)</span>
          <strong>Supabase Auth + RLS</strong>
        </div>
        <div class="abt-spec-item">
          <span class="abt-spec-label">Issue Tracker Bridge</span>
          <strong>Direct Jira Cloud REST v3</strong>
        </div>
      </div>
    </div>
  </section>
`;

const renderAboutSectionPolicies = () => `
  <section class="abt-section" id="abt-sec-policies">
    <div class="abt-section-head">
      <div class="abt-section-title-row">
        <span class="abt-sec-badge policy">Policies</span>
        <h2>Privacy &amp; Security Policies</h2>
      </div>
      <p>How Clair handles local persistence, optional cloud synchronization, integration tokens, and user data ownership.</p>
    </div>

    <div class="abt-grid-2">
      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v6c0 1.66 3.58 3 8 3s8-1.34 8-3V5"/><path d="M4 11v6c0 1.66 3.58 3 8 3s8-1.34 8-3v-6"/></svg>
          </span>
          <h3>1. Local-First &amp; Zero Telemetry</h3>
        </div>
        <p class="abt-card-copy">
          All workspace records — projects, tasks, timelines, notes, QA suites, and releases — execute locally via WebAssembly SQLite and persist in IndexedDB.
          Clair embeds <strong>zero analytics SDKs, zero tracking pixels, zero ads, and zero background telemetry</strong>.
        </p>
      </article>

      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico blue">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          </span>
          <h3>2. Optional Cloud Sync &amp; Isolation</h3>
        </div>
        <p class="abt-card-copy">
          Google OAuth (PKCE) and Email sign-in are strictly optional; Guest Mode works completely offline.
          When enabled, records sync over TLS only with your configured Supabase project under <strong>Row Level Security (<code>auth.uid() = user_id</code>)</strong>, and signing out wipes local account state cleanly.
        </p>
      </article>

      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
          </span>
          <h3>3. Credentials &amp; Token Security</h3>
        </div>
        <p class="abt-card-copy">
          Personal Jira API tokens remain stored strictly per browser profile in Chrome local storage and are
          <strong>never uploaded to Supabase, never included in JSON backups, and never logged</strong>.
          Project environment passwords stay masked in the UI until explicitly revealed.
        </p>
      </article>

      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico purple">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          </span>
          <h3>4. Data Ownership &amp; Deletion</h3>
        </div>
        <p class="abt-card-copy">
          You hold full ownership of every record created inside Clair. Export your complete workspace to portable JSON or Excel workbooks anytime, keep daily automatic local backups, or erase all local records permanently via <strong>Settings → Danger Zone</strong>.
        </p>
      </article>
    </div>
  </section>
`;

const renderAboutSectionGuidelines = () => `
  <section class="abt-section" id="abt-sec-guidelines">
    <div class="abt-section-head">
      <div class="abt-section-title-row">
        <span class="abt-sec-badge guide">Guidelines</span>
        <h2>Usage &amp; Operational Guidelines</h2>
      </div>
      <p>Recommended standards for reliable QA closing workflows, Jira integration, backups, and security hygiene.</p>
    </div>

    <div class="abt-grid-2">
      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/></svg>
          </span>
          <h3>Workspace &amp; QA Best Practices</h3>
        </div>
        <ul class="abt-step-list">
          <li>
            <span class="abt-step-num" aria-hidden="true">1</span>
            <span><strong>Match Jira Display Names:</strong> Keep developer names identical to Jira display names so Ready-for-QA tasks and imported Release Points auto-assign cleanly.</span>
          </li>
          <li>
            <span class="abt-step-num" aria-hidden="true">2</span>
            <span><strong>Map Project Statuses First:</strong> Configure per-project QA, Done, and Reopen status mappings under Jira Integrations before enabling scheduled sync slots.</span>
          </li>
          <li>
            <span class="abt-step-num" aria-hidden="true">3</span>
            <span><strong>Use Accurate QA Outcomes:</strong> Select <em>Verified &amp; closed</em> for passed tickets, <em>Still open</em> for partial fixes, and <em>Reopen</em> to auto-track a 2nd Ready-for-QA cycle.</span>
          </li>
          <li>
            <span class="abt-step-num" aria-hidden="true">4</span>
            <span><strong>Link Releases Early:</strong> Pair Release Points with upcoming versions so Release Management Work Items stay synced before launch.</span>
          </li>
        </ul>
        <div class="abt-card-foot">
          <button type="button" class="btn-ghost sm" data-about-settings="integrations">Jira Integrations</button>
          <button type="button" class="btn-ghost sm" data-about-settings="qa">QA Templates</button>
        </div>
      </article>

      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico amber">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          </span>
          <h3>Acceptable Use &amp; Security Conduct</h3>
        </div>
        <ul class="abt-bullet-list">
          <li>
            <span class="abt-bullet-dot amber" aria-hidden="true"></span>
            <span>Connect only Jira Cloud sites (<code>*.atlassian.net</code>) and Supabase projects that you are authorized to access.</span>
          </li>
          <li>
            <span class="abt-bullet-dot amber" aria-hidden="true"></span>
            <span>Store only staging or QA environment credentials inside Project Details — avoid entering personal passwords or sensitive production secrets.</span>
          </li>
          <li>
            <span class="abt-bullet-dot amber" aria-hidden="true"></span>
            <span>Follow internal confidentiality rules before distributing exported JSON backups, Release Notes, or Excel QA reports.</span>
          </li>
          <li>
            <span class="abt-bullet-dot amber" aria-hidden="true"></span>
            <span>Keep daily automatic backups active and export a manual snapshot before clearing browser profiles or switching devices.</span>
          </li>
        </ul>
        <div class="abt-card-foot">
          <button type="button" class="btn-ghost sm" data-about-settings="data">Data &amp; Backups</button>
          <button type="button" class="btn-ghost sm" data-about-settings="account">Cloud Account Setup</button>
        </div>
      </article>
    </div>
  </section>
`;

const renderAboutSectionRights = () => `
  <section class="abt-section" id="abt-sec-rights">
    <div class="abt-section-head">
      <div class="abt-section-title-row">
        <span class="abt-sec-badge rights">Rights &amp; Legal</span>
        <h2>Copyright, All Rights Reserved &amp; Attributions</h2>
      </div>
      <p>Intellectual property notice, permitted use boundaries, and open-source software credits.</p>
    </div>

    <div class="abt-rights-banner">
      <div class="abt-rights-seal" aria-hidden="true">©</div>
      <div class="abt-rights-copy">
        <div class="abt-rights-title-row">
          <h3>Copyright © 2026 Dwip Pandya. All Rights Reserved.</h3>
          <span class="abt-rights-tag">All Rights Reserved</span>
        </div>
        <p>
          All source code, UI architecture, visual design system, custom Clair brand mark, QA automation logic,
          architecture diagrams, documentation, and bundled assets in this software remain the exclusive intellectual property of
          <strong>Dwip Pandya</strong> unless expressly noted under third-party open-source attributions below.
          Unauthorized copying, commercial redistribution, rebranding, sublicensing, or derivative resale without prior written permission from the author is strictly prohibited.
        </p>
      </div>
    </div>

    <div class="abt-grid-2">
      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico green">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
          </span>
          <h3>Permitted Use</h3>
        </div>
        <ul class="abt-perm-list ok">
          <li>
            <span class="abt-perm-mark ok" aria-hidden="true">✓</span>
            <span>Personal, engineering, QA, and release tracking on your authorized browsers and workstations.</span>
          </li>
          <li>
            <span class="abt-perm-mark ok" aria-hidden="true">✓</span>
            <span>Connecting your own Jira Cloud credentials and private self-managed Supabase cloud sync project.</span>
          </li>
          <li>
            <span class="abt-perm-mark ok" aria-hidden="true">✓</span>
            <span>Exporting and archiving workspace JSON backups, Excel reports, and Markdown release notes.</span>
          </li>
        </ul>
      </article>

      <article class="abt-card">
        <div class="abt-card-head">
          <span class="abt-card-ico danger">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </span>
          <h3>Restricted Without Written Permission</h3>
        </div>
        <ul class="abt-perm-list no">
          <li>
            <span class="abt-perm-mark no" aria-hidden="true">✕</span>
            <span>Repackaging, publishing, or redistributing Clair as your own extension, template, or SaaS offering.</span>
          </li>
          <li>
            <span class="abt-perm-mark no" aria-hidden="true">✕</span>
            <span>Removing, altering, or concealing copyright notices, author credits, or Clair brand attribution.</span>
          </li>
          <li>
            <span class="abt-perm-mark no" aria-hidden="true">✕</span>
            <span>Selling, sublicensing, or commercially distributing Clair source files or visual assets externally.</span>
          </li>
        </ul>
      </article>
    </div>

    <div class="abt-ack-box">
      <div class="abt-ack-head">
        <h4>Third-Party Open-Source Acknowledgements (Bundled Locally in <code>vendor/</code>)</h4>
        <span class="abt-ack-pill">MV3 CSP Offline Compliant</span>
      </div>
      <div class="abt-ack-grid">
        <div class="abt-ack-item">
          <div class="abt-ack-top">
            <strong>sql.js</strong>
            <span class="abt-lic-tag">MIT</span>
          </div>
          <span>SQLite database engine compiled to WebAssembly.</span>
        </div>
        <div class="abt-ack-item">
          <div class="abt-ack-top">
            <strong>Chart.js v4.4.4</strong>
            <span class="abt-lic-tag">MIT</span>
          </div>
          <span>Interactive dashboard metrics and velocity charts.</span>
        </div>
        <div class="abt-ack-item">
          <div class="abt-ack-top">
            <strong>ExcelJS</strong>
            <span class="abt-lic-tag">MIT</span>
          </div>
          <span>Multi-sheet formatted Excel report generation.</span>
        </div>
        <div class="abt-ack-item">
          <div class="abt-ack-top">
            <strong>SheetJS (xlsx)</strong>
            <span class="abt-lic-tag">Apache-2.0</span>
          </div>
          <span>Spreadsheet parsing for test case import workflows.</span>
        </div>
      </div>
    </div>
  </section>
`;

const renderAboutPage = () => {
  const ver = getClairVersion();
  const tab = aboutState.activeTab || 'all';

  const hero = buildPageHero({
    icon: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none"/></svg>`,
    title: 'About Clair',
    subtitle: 'Developer profile, privacy & security policies, operational guidelines, and copyright rights.',
    stats: [
      { label: 'Version', value: `v${ver}`, color: '#4ade80' },
      { label: 'Manifest', value: 'MV3' },
      { label: 'Storage', value: 'Local SQLite' },
      { label: 'Rights', value: '© 2026 Reserved' }
    ]
  });

  const tabs = [
    { id: 'all', label: 'All Sections' },
    { id: 'developer', label: 'Developer' },
    { id: 'policies', label: 'Policies & Privacy' },
    { id: 'guidelines', label: 'Guidelines' },
    { id: 'rights', label: 'Copyright & Rights' }
  ];

  const toolbar = `
    <div class="filters-bar tk-toolbar std-toolbar abt-toolbar">
      <div class="abt-tabs" role="tablist" aria-label="About sections">
        ${tabs.map(t => `<button type="button" role="tab" aria-selected="${tab === t.id}" class="hlp-qtab ${tab === t.id ? 'active' : ''}" data-about-tab="${t.id}">${escapeHtml(t.label)}</button>`).join('')}
      </div>
      <div class="abt-toolbar-right">
        <span class="abt-copyright-pill">© 2026 Dwip Pandya · ${DEVELOPER_EMAIL}</span>
      </div>
    </div>`;

  const sections = [];
  if (tab === 'all' || tab === 'developer') sections.push(renderAboutSectionDeveloper(ver));
  if (tab === 'all' || tab === 'policies') sections.push(renderAboutSectionPolicies());
  if (tab === 'all' || tab === 'guidelines') sections.push(renderAboutSectionGuidelines());
  if (tab === 'all' || tab === 'rights') sections.push(renderAboutSectionRights());

  return `
    <div class="tc-page abt-page" id="aboutPageRoot">
      ${hero}
      ${toolbar}
      <div class="abt-body">
        ${sections.join('')}
      </div>
    </div>
  `;
};

const initAboutPage = () => {
  const root = document.getElementById('aboutPageRoot');
  if (!root || root.dataset.wired) return;
  root.dataset.wired = '1';

  root.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-about-tab]');
    if (tabBtn) {
      aboutState.activeTab = tabBtn.dataset.aboutTab || 'all';
      render();
      const ct = document.getElementById('mainContent');
      if (ct) ct.scrollTop = 0;
      return;
    }

    const copyBtn = e.target.closest('[data-about-copy]');
    if (copyBtn) {
      const val = copyBtn.dataset.aboutCopy;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(
          () => typeof showToast === 'function' && showToast('Developer email copied', 'success'),
          () => typeof showToast === 'function' && showToast('Could not copy email', 'error')
        );
      }
      return;
    }

    const navBtn = e.target.closest('[data-about-nav]');
    if (navBtn && typeof setView === 'function') {
      setView(navBtn.dataset.aboutNav);
      return;
    }

    const setBtn = e.target.closest('[data-about-settings]');
    if (setBtn && typeof setView === 'function') {
      state.settingsSection = setBtn.dataset.aboutSettings;
      setView('settings');
    }
  });
};
