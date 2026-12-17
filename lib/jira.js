// jira.js — minimal Jira Cloud client (REST API v3, API-token auth).
// Scope: test the connection, list projects, search issues (summary + assignee only).
//
// Credentials live in chrome.storage.local under JIRA_KEY — outside Clair's SQLite
// database, so they never appear in JSON exports or automatic backups. They are
// NOT encrypted: Chrome stores extension storage as plain data in the profile.
// The token is read here only to build the Authorization header; it is never
// returned to callers, rendered, logged, or included in error messages.
const ClairJira = (() => {
  const JIRA_KEY = 'jiraConfig'; // { site, email, token, accountName, accountId, connectedAt }
  const HOST_PATTERN = 'https://*.atlassian.net/*'; // optional_host_permissions in manifest.json

  class JiraError extends Error {
    constructor(message, status = 0) { super(message); this.name = 'JiraError'; this.status = status; }
  }

  // "yourcompany", "yourcompany.atlassian.net", "https://yourcompany.atlassian.net/jira/..." → https://yourcompany.atlassian.net
  const normalizeSite = (input) => {
    let s = String(input || '').trim();
    if (!s) throw new JiraError('Enter your Jira site URL, e.g. https://yourcompany.atlassian.net');
    if (!/^[a-z]+:\/\//i.test(s)) s = s.includes('.') ? 'https://' + s : `https://${s}.atlassian.net`;
    let url;
    try { url = new URL(s); } catch (e) { throw new JiraError('That is not a valid URL. Use the form https://yourcompany.atlassian.net'); }
    if (url.protocol !== 'https:') throw new JiraError('The Jira site URL must start with https://');
    if (!/^[a-z0-9][a-z0-9-]*\.atlassian\.net$/i.test(url.hostname)) {
      throw new JiraError('Only Jira Cloud sites (https://yourcompany.atlassian.net) are supported.');
    }
    return `https://${url.hostname.toLowerCase()}`;
  };

  const readConfig = async () => (await chrome.storage.local.get(JIRA_KEY))[JIRA_KEY] || null;

  // Safe to put in app state / the DOM: never includes the token.
  const getPublicConfig = async () => {
    const c = await readConfig();
    if (!c) return null;
    return { site: c.site, email: c.email, hasToken: !!c.token, accountName: c.accountName || '', accountId: c.accountId || '', connectedAt: c.connectedAt || '' };
  };

  // UTF-8-safe base64 (btoa alone throws on non-Latin-1 characters).
  const b64 = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    bytes.forEach(b => { bin += String.fromCharCode(b); });
    return btoa(bin);
  };

  const hasPermission = () => chrome.permissions.contains({ origins: [HOST_PATTERN] });
  // Must run from a user gesture (a button click) the first time.
  const ensurePermission = async () => {
    if (await hasPermission()) return;
    let granted = false;
    try { granted = await chrome.permissions.request({ origins: [HOST_PATTERN] }); } catch (e) { granted = false; }
    if (!granted) throw new JiraError('Clair needs permission to contact *.atlassian.net. Click Save again and choose "Allow".');
  };

  const sleep = (ms) => new Promise(r => setTimeout(r, ms));

  // {site}{path} (GET by default; POST with a JSON body via opts). Maps every failure to
  // a readable JiraError without credentials.
  const request = async (cfg, path, params = {}, opts = {}) => {
    const url = new URL(cfg.site + path);
    Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v); });
    const host = new URL(cfg.site).hostname;
    const method = opts.method || 'GET';
    const headers = { Authorization: `Basic ${b64(`${cfg.email}:${cfg.token}`)}`, Accept: 'application/json' };
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      headers['X-Atlassian-Token'] = 'no-check'; // REST call, not a browser form post
    }
    for (let attempt = 0; ; attempt++) {
      let res;
      try {
        res = await fetch(url.toString(), {
          method,
          credentials: 'omit', // never fall back to the browser's Jira login cookies
          cache: 'no-store',
          headers,
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
        });
      } catch (e) {
        if (!(await hasPermission())) throw new JiraError('Clair no longer has permission to contact Jira. Open Settings → Integrations and click Save to allow it again.');
        throw new JiraError(`Could not reach ${host}. Check the site URL and your internet connection.`);
      }
      if (res.ok) {
        let text = '';
        try { text = await res.text(); } catch (e) { /* treated as empty */ }
        if (!text) return {}; // e.g. 204 No Content after a transition
        try { return JSON.parse(text); } catch (e) { throw new JiraError(`${host} returned an unexpected response. Is this a Jira Cloud site?`, res.status); }
      }
      if (res.status === 429 && attempt < 2) {
        const wait = Math.min(10, parseInt(res.headers.get('Retry-After'), 10) || 2 * (attempt + 1));
        await sleep(wait * 1000);
        continue;
      }
      let detail = '';
      let raw = '';
      try { raw = await res.text(); } catch (e) { /* no body */ }
      try {
        const body = JSON.parse(raw);
        detail = [...(body.errorMessages || []), ...Object.values(body.errors || {})].filter(Boolean).join(' ');
      } catch (e) { /* non-JSON error body */ }
      switch (res.status) {
        case 401: throw new JiraError('Jira rejected the email or API token. Check that the email is your Atlassian account email and that the token is valid (not revoked or expired).', 401);
        case 403:
          if ((res.headers.get('X-Seraph-LoginReason') || '').includes('AUTHENTICATION_DENIED')) {
            throw new JiraError('Jira temporarily blocked API logins for this account (too many failed attempts). Sign in to Jira in your browser once, then try again.', 403);
          }
          if (/xsrf/i.test(raw)) { const e = new JiraError('Jira refused the request (XSRF check).', 403); e.code = 'XSRF'; throw e; }
          throw new JiraError(`Your Jira account doesn't have permission for this.${detail ? ' ' + detail : ''}`, 403);
        case 404: throw new JiraError(`Not found on ${host}.${detail ? ' ' + detail : ' Check the site URL.'}`, 404);
        case 400: throw new JiraError(detail || 'Jira could not process the request.', 400);
        case 429: throw new JiraError('Jira is rate-limiting requests. Wait a minute and try again.', 429);
        default: throw new JiraError(`Jira returned an error (HTTP ${res.status}).${detail ? ' ' + detail : ''}`, res.status);
      }
    }
  };

  const requireConfig = async () => {
    const c = await readConfig();
    if (!c || !c.token) throw new JiraError('Jira is not connected. Set it up in Settings → Integrations.');
    return c;
  };

  // Verify credentials against a site; returns account + project count. Does not store anything.
  const probe = async (cfg) => {
    const me = await request(cfg, '/rest/api/3/myself');
    const projects = await request(cfg, '/rest/api/3/project/search', { maxResults: 1 });
    return {
      accountName: me.displayName || cfg.email,
      accountId: me.accountId || '',
      accountEmail: me.emailAddress || cfg.email, // emailAddress may be hidden by profile privacy
      workspace: new URL(cfg.site).hostname,
      projectCount: typeof projects.total === 'number' ? projects.total : (projects.values || []).length
    };
  };

  // Save + verify. A blank token keeps the stored one (only when site and email are unchanged).
  const saveConfig = async ({ site, email, token }) => {
    const cleanSite = normalizeSite(site);
    const cleanEmail = String(email || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new JiraError('Enter the email address of your Atlassian account.');
    await ensurePermission(); // first await, so the click's user gesture is still valid for the prompt
    const existing = await readConfig();
    let cleanToken = String(token || '').trim();
    if (!cleanToken) {
      if (existing && existing.token && existing.site === cleanSite && existing.email === cleanEmail) cleanToken = existing.token;
      else throw new JiraError('Paste your Jira API token.');
    }
    const cfg = { site: cleanSite, email: cleanEmail, token: cleanToken };
    const result = await probe(cfg); // only store credentials that actually work
    await chrome.storage.local.set({ [JIRA_KEY]: { ...cfg, accountName: result.accountName, accountId: result.accountId, connectedAt: new Date().toISOString() } });
    return result;
  };

  const testConnection = async () => probe(await requireConfig());

  // Removes stored credentials and the host permission. Project↔Jira links are kept
  // (they hold no credentials) so reconnecting restores them.
  const disconnect = async () => {
    await chrome.storage.local.remove(JIRA_KEY);
    try { await chrome.permissions.remove({ origins: [HOST_PATTERN] }); } catch (e) { /* already removed */ }
  };

  // Projects visible to the account, paginated by startAt.
  const listProjects = async ({ query = '', startAt = 0 } = {}) => {
    const cfg = await requireConfig();
    const data = await request(cfg, '/rest/api/3/project/search', { query: query.trim(), startAt, maxResults: 50, orderBy: 'name' });
    return {
      site: cfg.site,
      projects: (data.values || []).map(p => ({ id: String(p.id), key: p.key, name: p.name })),
      nextStartAt: data.isLast === false ? (data.startAt || 0) + (data.values || []).length : null,
      total: data.total
    };
  };

  const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]*-\d+$/i;
  const jqlString = (s) => '"' + String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';

  // Issues in one project, newest first, only summary + assignee. Paginated by nextPageToken.
  const searchIssues = async ({ projectKey, text = '', assignee = '', nextPageToken = '' }) => {
    const cfg = await requireConfig();
    const q = text.trim();
    let filter = '';
    if (ISSUE_KEY_RE.test(q)) filter = ` AND key = ${jqlString(q.toUpperCase())}`;
    else if (/^\d+$/.test(q)) filter = ` AND key = ${jqlString(`${projectKey}-${q}`)}`;
    else if (q) {
      // Text search: drop JQL reserved characters rather than risk a syntax error.
      const words = q.replace(/[+\-&|!(){}[\]^~*?:\\/"]/g, ' ').trim();
      if (words) filter = ` AND summary ~ ${jqlString(words + '*')}`;
    }
    const asg = String(assignee || '').trim();
    if (asg === '__unassigned__') filter += ' AND assignee is EMPTY';
    else if (asg === '__me__') filter += ' AND assignee = currentUser()';
    else if (asg) filter += ` AND assignee = ${jqlString(asg)}`;

    const jql = `project = ${jqlString(projectKey)}${filter} ORDER BY created DESC`;
    let data;
    try {
      data = await request(cfg, '/rest/api/3/search/jql', { jql, fields: 'summary,assignee,status,issuetype,priority', maxResults: 50, nextPageToken });
    } catch (e) {
      // A well-formed key that doesn't exist (or isn't visible) is "no results", not an error.
      if (e.status === 400 && filter.startsWith(' AND key')) return { site: cfg.site, issues: [], nextPageToken: null };
      if (e.status === 400 && /project/i.test(e.message)) throw new JiraError(`The Jira project "${projectKey}" no longer exists or you can't access it. Re-link the Clair project to a Jira project.`, 400);
      throw e;
    }
    return {
      site: cfg.site,
      issues: (data.issues || []).map(i => ({
        id: String(i.id),
        key: i.key,
        summary: (i.fields && i.fields.summary) || '(no summary)',
        type: (i.fields && i.fields.issuetype && i.fields.issuetype.name) || '',
        priority: (i.fields && i.fields.priority && i.fields.priority.name) || '',
        assignee: (i.fields && i.fields.assignee && i.fields.assignee.displayName) || '',
        assigneeAccountId: (i.fields && i.fields.assignee && i.fields.assignee.accountId) || '',
        statusId: (i.fields && i.fields.status && i.fields.status.id) ? String(i.fields.status.id) : '',
        status: (i.fields && i.fields.status && i.fields.status.name) || '',
        statusCategory: (i.fields && i.fields.status && i.fields.status.statusCategory && i.fields.status.statusCategory.key) || '',
        url: `${cfg.site}/browse/${i.key}`
      })),
      nextPageToken: data.isLast === false && data.nextPageToken ? data.nextPageToken : null
    };
  };

  // Best-effort batched issue type & priority lookup by Jira keys (used to enrich reports when not cached).
  const getIssueMeta = async (keys = []) => {
    const out = {};
    const valid = [...new Set((keys || []).map(k => String(k || '').trim().toUpperCase()).filter(k => ISSUE_KEY_RE.test(k)))];
    if (!valid.length) return out;
    try {
      const cfg = await requireConfig();
      for (let i = 0; i < valid.length; i += 50) {
        const batch = valid.slice(i, i + 50);
        const jql = `key in (${batch.map(jqlString).join(',')})`;
        try {
          const data = await request(cfg, '/rest/api/3/search/jql', { jql, fields: 'issuetype,priority', maxResults: 50 });
          (data.issues || []).forEach(iss => {
            if (!iss || !iss.key) return;
            const typeName = iss.fields && iss.fields.issuetype && iss.fields.issuetype.name;
            const prioName = iss.fields && iss.fields.priority && iss.fields.priority.name;
            out[String(iss.key).toUpperCase()] = {
              type: typeName ? String(typeName) : '',
              priority: prioName ? String(prioName) : ''
            };
          });
        } catch (e) {
          // If one unknown/deleted key fails JQL key in (...), ignore gracefully.
        }
      }
    } catch (e) { /* unconfigured or offline */ }
    return out;
  };

  const getIssueTypes = async (keys = []) => {
    const meta = await getIssueMeta(keys);
    const out = {};
    Object.entries(meta).forEach(([k, v]) => { if (v && v.type) out[k] = v.type; });
    return out;
  };

  // Best-effort list of assignable Jira users for a project (returns [] if lacking Browse Users permission).
  const getProjectAssignees = async (projectKey) => {
    try {
      const cfg = await requireConfig();
      const data = await request(cfg, '/rest/api/3/user/assignable/search', { project: projectKey, maxResults: 100 });
      if (!Array.isArray(data)) return [];
      return data
        .filter(u => u && u.accountId && u.displayName)
        .map(u => ({ accountId: String(u.accountId), displayName: String(u.displayName) }));
    } catch (e) {
      return [];
    }
  };

  const DASH_FIELDS = ['summary', 'status', 'assignee', 'issuetype', 'priority', 'created', 'updated'];
  const compactIssue = (site, i) => {
    const f = i.fields || {};
    return {
      id: String(i.id), key: i.key,
      summary: f.summary || '(no summary)',
      type: (f.issuetype && f.issuetype.name) || 'Unknown',
      subtask: !!(f.issuetype && f.issuetype.subtask),
      statusId: f.status ? String(f.status.id) : '',
      status: (f.status && f.status.name) || 'Unknown',
      statusCategory: (f.status && f.status.statusCategory && f.status.statusCategory.key) || '',
      assignee: (f.assignee && f.assignee.displayName) || '',
      assigneeAccountId: (f.assignee && f.assignee.accountId) || '',
      priority: (f.priority && f.priority.name) || '',
      created: f.created || '', updated: f.updated || '',
      url: `${site}/browse/${i.key}`
    };
  };

  // Every issue of a project (all issue types, sub-tasks included), following
  // nextPageToken until Jira reports the last page. Throws on any failure, so callers
  // only ever get a complete result. onProgress(fetchedSoFar) is called per page.
  const fetchAllIssues = async ({ projectKey, onProgress } = {}) => {
    const cfg = await requireConfig();
    const jql = `project = ${jqlString(projectKey)} ORDER BY updated DESC`;
    const byId = new Map();
    let token = '';
    let usePost = true;
    const seenTokens = new Set();
    for (let page = 0; page < 2000; page++) {
      let data;
      try {
        data = usePost
          ? await request(cfg, '/rest/api/3/search/jql', {}, { method: 'POST', body: { jql, fields: DASH_FIELDS, maxResults: 100, ...(token ? { nextPageToken: token } : {}) } })
          : await request(cfg, '/rest/api/3/search/jql', { jql, fields: DASH_FIELDS.join(','), maxResults: 100, nextPageToken: token });
      } catch (e) {
        // Some sites reject POSTs from extensions with an XSRF check; the GET form is equivalent.
        if (usePost && (e.code === 'XSRF' || e.status === 405 || e.status === 415)) { usePost = false; page--; continue; }
        if (e.status === 400 && /project/i.test(e.message)) throw new JiraError(`The Jira project "${projectKey}" no longer exists or you can't access it.`, 400);
        throw e;
      }
      (data.issues || []).forEach(i => byId.set(String(i.id), compactIssue(cfg.site, i))); // de-duplicates
      if (onProgress) onProgress(byId.size);
      const next = data.nextPageToken;
      if (data.isLast === true || !next) return { site: cfg.site, issues: [...byId.values()] };
      if (seenTokens.has(next)) throw new JiraError('Jira returned the same page twice; stopped to avoid an endless loop. Try again.');
      seenTokens.add(next);
      token = next;
    }
    throw new JiraError('This project has more issues than Clair can fetch in one sync.');
  };

  // Every workflow status the project's issue types can be in (id, name, Jira category).
  const getProjectStatuses = async (projectKey) => {
    const cfg = await requireConfig();
    const data = await request(cfg, `/rest/api/3/project/${encodeURIComponent(projectKey)}/statuses`);
    const byId = new Map();
    (Array.isArray(data) ? data : []).forEach(t => (t.statuses || []).forEach(s => {
      if (!byId.has(String(s.id))) byId.set(String(s.id), { id: String(s.id), name: s.name, category: (s.statusCategory && s.statusCategory.key) || '' });
    }));
    return [...byId.values()];
  };

  // ── Single-issue operations (Jira page → ticket panel) ──
  const issuePath = (key) => `/rest/api/3/issue/${encodeURIComponent(key)}`;

  // One issue, in the same compact shape as fetchAllIssues.
  const getIssue = async (key) => {
    const cfg = await requireConfig();
    return compactIssue(cfg.site, await request(cfg, issuePath(key), { fields: DASH_FIELDS.join(',') }));
  };

  // Transitions available to this user for this issue right now (workflow-specific).
  const getTransitions = async (key) => {
    const cfg = await requireConfig();
    const data = await request(cfg, `${issuePath(key)}/transitions`);
    return (data.transitions || []).filter(t => t.isAvailable !== false).map(t => ({
      id: String(t.id), name: t.name || '',
      toId: t.to ? String(t.to.id) : '', toName: (t.to && t.to.name) || t.name || ''
    }));
  };

  const doTransition = async (key, transitionId) => {
    const cfg = await requireConfig();
    await request(cfg, `${issuePath(key)}/transitions`, {}, { method: 'POST', body: { transition: { id: String(transitionId) } } });
  };

  // Comment text (light Markdown) → Atlassian Document Format, so comments look in Jira
  // the way they were written: "- " / "* " bullet lists, "1. " numbered lists, "# "
  // headings, "> " quotes, ``` code blocks, **bold**, *italic* / _italic_, `code`,
  // [text](url) and bare URLs as links. Other lines: blank lines split paragraphs,
  // single newlines become hard breaks. Underscores inside words (LONG_ANSWER) stay text.
  const INLINE_RE = /(\*\*[^*\n]+?\*\*|__[^_\n]+?__|`[^`\n]+`|\[[^\]\n]+\]\((?:https?:\/\/|mailto:)[^)\s]+\)|https?:\/\/[^\s<>()]+[^\s<>().,;:!?'"]|(?<![\w*])\*[^*\s](?:[^*\n]*[^*\s])?\*(?![\w*])|(?<![\w_])_[^_\s](?:[^_\n]*[^_\s])?_(?![\w_]))/g;
  const adfInline = (line) => {
    const out = [];
    const text = (t, marks) => { if (t) out.push(marks ? { type: 'text', text: t, marks } : { type: 'text', text: t }); };
    let last = 0;
    for (const m of line.matchAll(INLINE_RE)) {
      text(line.slice(last, m.index));
      const tok = m[0];
      let link;
      if (tok.startsWith('**') || tok.startsWith('__')) text(tok.slice(2, -2), [{ type: 'strong' }]);
      else if (tok.startsWith('`')) text(tok.slice(1, -1), [{ type: 'code' }]);
      else if ((link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(tok))) text(link[1], [{ type: 'link', attrs: { href: link[2] } }]);
      else if (/^https?:\/\//.test(tok)) text(tok, [{ type: 'link', attrs: { href: tok } }]);
      else text(tok.slice(1, -1), [{ type: 'em' }]);
      last = m.index + tok.length;
    }
    text(line.slice(last));
    return out;
  };
  const toAdf = (input) => {
    const lines = String(input).replace(/\r\n?/g, '\n').split('\n');
    const content = [];
    let para = null, list = null;
    const endPara = () => { para = null; };
    const endList = () => { list = null; };
    for (let k = 0; k < lines.length; k++) {
      const line = lines[k];
      const fence = /^\s*```\s*(\S*)\s*$/.exec(line);
      if (fence) { // fenced code block, kept verbatim
        endPara(); endList();
        const code = [];
        for (k++; k < lines.length && !/^\s*```\s*$/.test(lines[k]); k++) code.push(lines[k]);
        content.push({ type: 'codeBlock', ...(fence[1] ? { attrs: { language: fence[1] } } : {}), content: code.length ? [{ type: 'text', text: code.join('\n') }] : [] });
        continue;
      }
      const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
      const num = /^\s*(\d+)[.)]\s+(.*)$/.exec(line);
      if (bullet || num) {
        endPara();
        const type = bullet ? 'bulletList' : 'orderedList';
        if (!list || list.type !== type) {
          list = { type, content: [] };
          if (num && +num[1] !== 1) list.attrs = { order: +num[1] };
          content.push(list);
        }
        list.content.push({ type: 'listItem', content: [{ type: 'paragraph', content: adfInline(bullet ? bullet[1] : num[2]) }] });
        continue;
      }
      const heading = /^\s*(#{1,6})\s+(.*)$/.exec(line);
      if (heading) { endPara(); endList(); content.push({ type: 'heading', attrs: { level: heading[1].length }, content: adfInline(heading[2]) }); continue; }
      const quote = /^\s*>\s?(.*)$/.exec(line);
      if (quote) { endPara(); endList(); content.push({ type: 'blockquote', content: [{ type: 'paragraph', content: adfInline(quote[1]) }] }); continue; }
      if (!line.trim()) { endPara(); endList(); continue; }
      endList();
      if (para) para.content.push({ type: 'hardBreak' }, ...adfInline(line));
      else { para = { type: 'paragraph', content: adfInline(line) }; content.push(para); }
    }
    return { type: 'doc', version: 1, content: content.length ? content : [{ type: 'paragraph', content: [] }] };
  };
  // ADF → plain text for display (text nodes, mentions, emoji; lists with bullets/numbers).
  const adfText = (node) => {
    if (!node) return '';
    if (typeof node === 'string') return node;
    if (node.type === 'text') return node.text || '';
    if (node.type === 'hardBreak') return '\n';
    if (node.type === 'mention' || node.type === 'emoji') return (node.attrs && (node.attrs.text || node.attrs.shortName)) || '';
    // Smart links (pasted URLs) keep the URL in attrs, not in text.
    if (['inlineCard', 'blockCard', 'embedCard'].includes(node.type)) return (node.attrs && node.attrs.url) ? node.attrs.url + (node.type === 'inlineCard' ? '' : '\n\n') : '';
    if (node.type === 'media' || node.type === 'mediaInline') return '[attachment]';
    if (node.type === 'bulletList' || node.type === 'orderedList') {
      const start = (node.attrs && node.attrs.order) || 1;
      return (node.content || []).map((li, n) => `${node.type === 'bulletList' ? '•' : `${start + n}.`} ${adfText(li).replace(/\s+$/, '')}`).join('\n') + '\n\n';
    }
    const inner = (node.content || []).map(adfText).join('');
    if (node.type === 'listItem') return inner.replace(/\n+$/, '') + '\n';
    return ['paragraph', 'heading', 'codeBlock', 'blockquote'].includes(node.type) ? inner + '\n\n' : inner;
  };
  const compactComment = (c) => ({
    id: String(c.id), author: (c.author && c.author.displayName) || 'Unknown', authorId: (c.author && c.author.accountId) || '',
    editor: (c.updateAuthor && c.updateAuthor.displayName) || '', editorId: (c.updateAuthor && c.updateAuthor.accountId) || '',
    text: adfText(c.body).replace(/\n{3,}/g, '\n\n').replace(/\s+$/, ''), created: c.created || '', updated: c.updated || ''
  });

  const addComment = async (key, text) => {
    const cfg = await requireConfig();
    return compactComment(await request(cfg, `${issuePath(key)}/comment`, {}, { method: 'POST', body: { body: toAdf(text) } }));
  };

  const addAttachment = async (key, fileBlob, filename = 'screenshot.png') => {
    const cfg = await requireConfig();
    const url = new URL(`${cfg.site}${issuePath(key)}/attachments`);
    const formData = new FormData();
    formData.append('file', fileBlob, filename);
    const headers = {
      Authorization: `Basic ${b64(`${cfg.email}:${cfg.token}`)}`,
      Accept: 'application/json',
      'X-Atlassian-Token': 'no-check'
    };
    try {
      const res = await fetch(url.toString(), {
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        headers,
        body: formData
      });
      if (!res.ok) {
        let err = '';
        try { err = await res.text(); } catch (e) {}
        console.warn('Failed to upload attachment to Jira:', res.status, err);
        return null;
      }
      return await res.json();
    } catch (e) {
      console.warn('Attachment upload failed:', e);
      return null;
    }
  };

  // All comments, oldest first, following startAt pagination.
  const getComments = async (key) => {
    const cfg = await requireConfig();
    const out = [];
    for (let startAt = 0, page = 0; page < 200; page++) {
      const data = await request(cfg, `${issuePath(key)}/comment`, { startAt, maxResults: 100, orderBy: 'created' });
      const list = data.comments || [];
      out.push(...list.map(compactComment));
      startAt += list.length;
      if (!list.length || startAt >= (data.total || 0)) break;
    }
    return out;
  };

  // Status changes of an issue (from its changelog, every page), oldest first:
  // [{ historyId, created, fromId, fromName, toId, toName }].
  const getStatusChanges = async (key) => {
    const cfg = await requireConfig();
    const out = [];
    for (let startAt = 0, page = 0; page < 200; page++) {
      const data = await request(cfg, `${issuePath(key)}/changelog`, { startAt, maxResults: 100 });
      const values = data.values || [];
      values.forEach(h => (h.items || []).forEach(it => {
        if (it.fieldId === 'status' || it.field === 'status') {
          out.push({ historyId: String(h.id), created: h.created || '', fromId: String(it.from || ''), fromName: it.fromString || '', toId: String(it.to || ''), toName: it.toString || '' });
        }
      }));
      startAt += values.length;
      if (!values.length || data.isLast === true || startAt >= (data.total || 0)) break;
    }
    return out;
  };

  // ── Watching for changes (notifications) ──
  // Tickets updated in the last `minutes` minutes across the given projects. Relative
  // JQL dates ("-5m") avoid any timezone mismatch with the Jira profile.
  const searchUpdated = async ({ projectKeys, minutes }) => {
    const cfg = await requireConfig();
    if (!projectKeys.length) return [];
    const jql = `project in (${projectKeys.map(jqlString).join(', ')}) AND updated >= -${Math.max(1, Math.ceil(minutes))}m ORDER BY updated DESC`;
    const out = [];
    let token = '';
    for (let page = 0; page < 5; page++) {
      const data = await request(cfg, '/rest/api/3/search/jql', {}, { method: 'POST', body: { jql, fields: [...DASH_FIELDS, 'creator'], maxResults: 100, ...(token ? { nextPageToken: token } : {}) } });
      (data.issues || []).forEach(i => {
        const cr = (i.fields && i.fields.creator) || {};
        out.push({ ...compactIssue(cfg.site, i), projectKey: (i.key || '').split('-')[0], creator: cr.displayName || '', creatorId: cr.accountId || '' });
      });
      if (data.isLast === true || !data.nextPageToken) break;
      token = data.nextPageToken;
    }
    return out;
  };

  // The latest changelog entries of an issue (all fields), oldest first, with who made them.
  const getRecentHistory = async (key) => {
    const cfg = await requireConfig();
    const head = await request(cfg, `${issuePath(key)}/changelog`, { startAt: 0, maxResults: 1 });
    const total = head.total || 0;
    const data = total > 1 ? await request(cfg, `${issuePath(key)}/changelog`, { startAt: Math.max(0, total - 50), maxResults: 50 }) : head;
    return (data.values || []).map(h => ({
      id: String(h.id), created: h.created || '',
      author: (h.author && h.author.displayName) || 'Someone', authorId: (h.author && h.author.accountId) || '',
      items: (h.items || []).map(it => ({ field: it.field || it.fieldId || '', fieldId: it.fieldId || '', from: it.fromString || '', to: it.toString || '' }))
    }));
  };

  // The newest comments of an issue (up to 20), newest first.
  const getRecentComments = async (key) => {
    const cfg = await requireConfig();
    const data = await request(cfg, `${issuePath(key)}/comment`, { startAt: 0, maxResults: 20, orderBy: '-created' });
    return (data.comments || []).map(compactComment);
  };

  return { searchUpdated, getRecentHistory, getRecentComments, JIRA_KEY, normalizeSite, getPublicConfig, saveConfig, testConnection, disconnect, listProjects, searchIssues, getIssueMeta, getIssueTypes, getProjectAssignees, fetchAllIssues, getProjectStatuses, getIssue, getTransitions, doTransition, addComment, addAttachment, getComments, getStatusChanges, toAdf, adfPlain: (text) => adfText(toAdf(text)) };
})();
