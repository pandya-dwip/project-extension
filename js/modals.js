// Clair — js/modals.js: Developer, project and task forms; detail modal; search helpers.
// Part of the former app.js, loaded in order by index.html (classic scripts share one global scope).

// ─── Developer Management (Admin Panel Modal & CRUD) ────────────
const openDevModal = (devId = null) => {
  const titleEl = document.getElementById('devModalTitle');
  const nameInput = document.getElementById('devNameInput');
  const idInput = document.getElementById('editDevId');
  const checklist = document.getElementById('devModalProjectChecklist');
  const searchInput = document.getElementById('devModalProjectSearch');

  const dev = devId ? (state.developers || []).find(d => d.id === devId) : null;

  const saveBtn = document.getElementById('saveDevModalBtn');
  if (titleEl) titleEl.textContent = dev ? 'Edit Developer' : 'Add New Developer';
  if (saveBtn) saveBtn.textContent = dev ? 'Update Developer' : 'Save Developer';
  if (nameInput) nameInput.value = dev ? dev.name : '';
  if (idInput) idInput.value = dev ? dev.id : '';
  if (searchInput) searchInput.value = '';

  const assignedSet = new Set(dev ? (dev.projectIds || []) : []);

  if (checklist) {
    checklist.innerHTML = (state.projects || []).map(p => {
      const isChecked = assignedSet.has(p.id);
      const statusClass = getProjectStatusPillClass(p);
      const statusLabel = (Array.isArray(p.statuses) && p.statuses.length > 0)
        ? p.statuses[0]
        : (p.overallProjectStatus ? p.overallProjectStatus.replace(/_/g, ' ') : '');

      return `
        <label class="dev-project-checkbox-row ${isChecked ? 'checked' : ''}" data-name="${escapeHtml(p.name.toLowerCase())}">
          <div class="dev-project-checkbox-row-left">
            <input type="checkbox" name="devProjectCheck" value="${p.id}" ${isChecked ? 'checked' : ''} />
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width: 14px; height: 14px; color: var(--text-muted); flex-shrink: 0;"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>
            <span class="dev-project-checkbox-row-name">${escapeHtml(p.name)}</span>
          </div>
          ${statusLabel ? `<span class="dev-pill status-pill ${statusClass}" style="font-size: 10px; padding: 2px 7px;">${escapeHtml(statusLabel)}</span>` : ''}
        </label>
      `;
    }).join('') || '<div style="font-size: 12.5px; color: var(--text-muted); padding: 12px; text-align: center;">No projects created yet</div>';
  }

  showModal('developerModal');
};

const saveDeveloper = async () => {
  const nameInput = document.getElementById('devNameInput');
  const idInput = document.getElementById('editDevId');

  const name = nameInput ? nameInput.value.trim() : '';
  const id = idInput ? idInput.value : '';

  if (!name) {
    showToast('Developer name is required', 'error');
    if (nameInput) nameInput.focus();
    return;
  }

  const checkboxes = document.querySelectorAll('input[name="devProjectCheck"]:checked');
  const projectIds = Array.from(checkboxes).map(cb => cb.value);

  if (id) {
    const dev = state.developers.find(d => d.id === id);
    if (dev) {
      dev.name = name;
      dev.projectIds = projectIds;
      dev.updatedAt = new Date().toISOString();
      showToast('Developer updated');
    }
  } else {
    state.developers.push({
      id: 'dev-' + uid(),
      name,
      projectIds,
      createdAt: new Date().toISOString()
    });
    showToast('Developer added');
  }

  await storage.save();
  closeModals();
  render();
};

const editDeveloper = (devId) => {
  openDevModal(devId);
};

const confirmDeleteDeveloper = (devId) => {
  const dev = state.developers.find(d => d.id === devId);
  if (!dev) return;
  document.getElementById('confirmMessage').textContent = `Delete developer "${dev.name}"? This action cannot be undone.`;
  confirmCallback = () => deleteDeveloper(devId);
  showModal('confirmModal');
};

const deleteDeveloper = async (devId) => {
  state.developers = state.developers.filter(d => d.id !== devId);
  state.tasks.forEach(t => {
    t.developerIds = (t.developerIds || []).filter(id => id !== devId);
  });
  state.tests.forEach(t => {
    if (t.developer === devId) t.developer = '';
  });

  if (state.devSelectedIds) {
    state.devSelectedIds = state.devSelectedIds.filter(id => id !== devId);
  }

  await storage.save();
  closeModals();
  render();
  showToast('Developer deleted');
};

const confirmBulkDeleteDevelopers = () => {
  const count = (state.devSelectedIds || []).length;
  if (count === 0) return;
  document.getElementById('confirmMessage').textContent = `Delete ${count} selected developer${count > 1 ? 's' : ''}? This action cannot be undone.`;
  confirmCallback = () => bulkDeleteDevelopers();
  showModal('confirmModal');
};

const bulkDeleteDevelopers = async () => {
  const toDelete = new Set(state.devSelectedIds || []);
  state.developers = state.developers.filter(d => !toDelete.has(d.id));
  state.tasks.forEach(t => {
    t.developerIds = (t.developerIds || []).filter(id => !toDelete.has(id));
  });
  state.tests.forEach(t => {
    if (toDelete.has(t.developer)) t.developer = '';
  });

  state.devSelectedIds = [];
  await storage.save();
  closeModals();
  render();
  showToast(`Deleted ${toDelete.size} developers`);
};

// ─── Project Modal ───────────────────────────────────────
let selectedStatuses = [];

const renderStatusPicker = () => {
  const picker = document.getElementById('statusPicker');
  picker.innerHTML = STATUS_OPTIONS.map(s => `
    <span class="status-option status-pill ${STATUS_CLASS[s] || 'na'} ${selectedStatuses.includes(s) ? 'selected' : ''}"
      data-status="${s}">${s}</span>
  `).join('');

  picker.querySelectorAll('.status-option').forEach(el => {
    el.addEventListener('click', () => {
      const s = el.dataset.status;
      if (selectedStatuses.includes(s)) {
        selectedStatuses = selectedStatuses.filter(x => x !== s);
        el.classList.remove('selected');
      } else if (selectedStatuses.length < 3) {
        selectedStatuses.push(s);
        el.classList.add('selected');
      } else {
        showToast('Maximum 3 statuses per project', 'error');
      }
      updateSelectedStatusDisplay();
    });
  });
};

const updateSelectedStatusDisplay = () => {
  const el = document.getElementById('selectedStatuses');
  el.innerHTML = selectedStatuses.map(s => statusPill(s)).join('');
};

const openProjectModal = (id = null) => {
  const modal = document.getElementById('projectModal');
  const title = document.getElementById('projectModalTitle');

  selectedStatuses = [];

  if (id) {
    const ordered = typeof sortProjectsByIndex === 'function' ? sortProjectsByIndex(state.projects) : state.projects;
    const p = state.projects.find(x => x.id === id);
    if (!p) return;
    const posIdx = Math.max(0, ordered.findIndex(x => x.id === id));
    title.textContent = 'Edit Project';
    document.getElementById('projectId').value = p.id;
    document.getElementById('projectName').value = p.name;
    const idxInput = document.getElementById('projectIndexNumber');
    if (idxInput) {
      idxInput.value = (p.indexNumber !== undefined && p.indexNumber !== null && p.indexNumber !== '' && Number.isFinite(Number(p.indexNumber)))
        ? String(p.indexNumber)
        : '';
      idxInput.placeholder = `Auto (#${posIdx + 1})`;
    }
    document.getElementById('projectDesc').value = p.description || '';

    const type = p.projectType || 'web';
    document.getElementById('projectType').value = type;
    setProjectTypeUI(type);

    if (type === 'app') {
      document.getElementById('projectAndroidPrev').value = p.androidPreviousVersion || '';
      document.getElementById('projectAndroidUpcoming').value = p.androidUpcomingVersion || '';
      document.getElementById('projectIosPrev').value = p.iosPreviousVersion || '';
      document.getElementById('projectIosUpcoming').value = p.iosUpcomingVersion || '';
    } else {
      document.getElementById('projectPreviousVersion').value = p.previousVersion || '';
      document.getElementById('projectUpcomingVersion').value = p.upcomingVersion || p.version || '';
    }

    document.getElementById('projectClient').value = p.clientName || '';
    document.getElementById('projectTeam').value = p.assignedTeam || '';
    setProjectEnvFields(p);
    document.getElementById('projectDueDate').value = p.dueDate || '';
    document.getElementById('projectPriority').value = p.priority || '';
    document.getElementById('projectOverallStatus').value = p.overallProjectStatus || 'YET_TO_START';

    selectedStatuses = [...(p.statuses || [])];
    projectJiraSelection = p.jira ? { ...p.jira } : null;
  } else {
    projectJiraSelection = null;
    title.textContent = 'New Project';
    setProjectEnvFields({});
    document.getElementById('projectId').value = '';
    document.getElementById('projectName').value = '';
    const idxInput = document.getElementById('projectIndexNumber');
    if (idxInput) {
      idxInput.value = '';
      idxInput.placeholder = `Auto (#${(state.projects || []).length + 1})`;
    }
    document.getElementById('projectDesc').value = '';
    document.getElementById('projectType').value = 'web';
    setProjectTypeUI('web');
    document.getElementById('projectPreviousVersion').value = '';
    document.getElementById('projectUpcomingVersion').value = '';
    document.getElementById('projectAndroidPrev').value = '';
    document.getElementById('projectAndroidUpcoming').value = '';
    document.getElementById('projectIosPrev').value = '';
    document.getElementById('projectIosUpcoming').value = '';
    document.getElementById('projectClient').value = '';
    document.getElementById('projectTeam').value = '';
    document.getElementById('projectDueDate').value = '';
    document.getElementById('projectPriority').value = '';
    document.getElementById('projectOverallStatus').value = 'YET_TO_START';
  }

  renderStatusPicker();
  updateSelectedStatusDisplay();
  projectJiraPrevious = null;
  wireProjectJiraField();
  renderProjectJiraField();

  // Wire up type toggle buttons
  document.querySelectorAll('#projectTypeToggle .type-btn').forEach(btn => {
    btn.onclick = () => {
      const t = btn.dataset.type;
      document.getElementById('projectType').value = t;
      // If creating a new project, clear version fields on type switch
      if (!document.getElementById('projectId').value) {
        document.getElementById('projectPreviousVersion').value = '';
        document.getElementById('projectUpcomingVersion').value = '';
        document.getElementById('projectAndroidPrev').value = '';
        document.getElementById('projectAndroidUpcoming').value = '';
        document.getElementById('projectIosPrev').value = '';
        document.getElementById('projectIosUpcoming').value = '';
      }
      setProjectTypeUI(t);
    };
  });

  showModal('projectModal');
};

const setProjectTypeUI = (type) => {
  document.getElementById('webVersionFields').style.display = type === 'web' ? '' : 'none';
  document.getElementById('appVersionFields').style.display = type === 'app' ? '' : 'none';
  document.querySelectorAll('#projectTypeToggle .type-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.type === type);
  });
};

const saveProject = async () => {
  const id = document.getElementById('projectId').value;
  const name = document.getElementById('projectName').value.trim();
  const rawIdxVal = (document.getElementById('projectIndexNumber')?.value || '').trim();
  const desc = document.getElementById('projectDesc').value.trim();
  const projectType = document.getElementById('projectType').value;
  const clientName = document.getElementById('projectClient').value.trim();
  const assignedTeam = document.getElementById('projectTeam').value.trim();
  const dueDate = document.getElementById('projectDueDate').value;
  const priority = document.getElementById('projectPriority').value;
  const overallProjectStatus = document.getElementById('projectOverallStatus').value;
  const envData = readProjectEnvFields();

  if (!name) { showToast('Project name is required', 'error'); return; }

  let parsedIndex = null;
  if (rawIdxVal !== '') {
    const n = Number(rawIdxVal);
    if (!Number.isInteger(n) || n < 1) {
      showToast('Index Number must be a whole number (1 or higher)', 'error');
      return;
    }
    parsedIndex = n;
  }

  let versionData = {};

  if (projectType === 'app') {
    const androidUpcoming = document.getElementById('projectAndroidUpcoming').value.trim();
    const iosUpcoming = document.getElementById('projectIosUpcoming').value.trim();
    if (!androidUpcoming || !iosUpcoming) {
      showToast('Android and iOS upcoming versions are required', 'error'); return;
    }
    versionData = {
      androidPreviousVersion: document.getElementById('projectAndroidPrev').value.trim(),
      androidUpcomingVersion: androidUpcoming,
      iosPreviousVersion: document.getElementById('projectIosPrev').value.trim(),
      iosUpcomingVersion: iosUpcoming,
    };
  } else {
    const upcomingVer = document.getElementById('projectUpcomingVersion').value.trim();
    if (!upcomingVer) { showToast('Upcoming Release Version is required', 'error'); return; }
    versionData = {
      previousVersion: document.getElementById('projectPreviousVersion').value.trim(),
      upcomingVersion: upcomingVer,
    };
  }

  const now = new Date().toISOString();
  const logVersion = projectType === 'app'
    ? `Android ${versionData.androidUpcomingVersion} / iOS ${versionData.iosUpcomingVersion}`
    : versionData.upcomingVersion;

  let savedId = id;
  if (id) {
    const idx = state.projects.findIndex(p => p.id === id);
    if (idx === -1) return;
    const old = state.projects[idx];
    state.projects[idx] = {
      ...old,
      name,
      description: desc,
      projectType,
      ...versionData,
      statuses: selectedStatuses,
      clientName,
      assignedTeam,
      dueDate,
      priority,
      overallProjectStatus,
      ...envData,
      updatedAt: now
    };
    if (parsedIndex !== null) state.projects[idx].indexNumber = parsedIndex;
    else delete state.projects[idx].indexNumber;
    if (projectJiraSelection) state.projects[idx].jira = { ...projectJiraSelection };
    else delete state.projects[idx].jira;
    // Clean up old fields if type changed
    if (projectType === 'app') {
      delete state.projects[idx].previousVersion;
      delete state.projects[idx].upcomingVersion;
      delete state.projects[idx].version;
    } else {
      delete state.projects[idx].androidPreviousVersion;
      delete state.projects[idx].androidUpcomingVersion;
      delete state.projects[idx].iosPreviousVersion;
      delete state.projects[idx].iosUpcomingVersion;
    }
    logActivity(`Updated project "${name}" → ${logVersion}`, 'project');
    showToast('Project updated');
  } else {
    savedId = uid();
    state.projects.unshift({
      id: savedId,
      name,
      ...(parsedIndex !== null ? { indexNumber: parsedIndex } : {}),
      description: desc,
      projectType,
      ...versionData,
      statuses: selectedStatuses,
      clientName,
      assignedTeam,
      dueDate,
      priority,
      overallProjectStatus,
      ...envData,
      ...(projectJiraSelection ? { jira: { ...projectJiraSelection } } : {}),
      createdAt: now,
      updatedAt: now
    });
    logActivity(`Created project "${name}" (${logVersion})`, 'project');
    showToast('Project created');
  }

  if (typeof sortProjectsByIndex === 'function') {
    state.projects = sortProjectsByIndex(state.projects, savedId);
  }

  await storage.save();
  if (typeof ClairSync !== 'undefined' && typeof ClairAuth !== 'undefined' && ClairAuth.isSignedIn() && ClairAuth.isConfigured()) {
    ClairSync.pushNow().catch(() => {});
  }
  closeModals();
  render();
  updateStorageInfo();
};

const confirmDeleteProject = (id) => {
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  document.getElementById('confirmMessage').textContent =
    `Delete project "${p.name}"? This action cannot be undone.`;
  confirmCallback = () => deleteProject(id);
  showModal('confirmModal');
};

const deleteProject = async (id) => {
  const p = state.projects.find(x => x.id === id);
  if (!p) return;
  state.projects = state.projects.filter(x => x.id !== id);
  state.noteFolders = (state.noteFolders || []).filter(f => f.projectId !== id);
  state.notes = (state.notes || []).filter(n => n.projectId !== id);
  if (state.activeNoteProjectId === id) {
    state.activeNoteProjectId = null;
    state.activeNoteFolderId = null;
    state.activeNoteId = null;
  }
  logActivity(`Deleted project "${p.name}"`, 'delete');
  await storage.save();
  closeModals();
  render();
  updateStorageInfo();
  showToast('Project deleted');
};

// Manual drag-to-reorder for the Projects list view — moves draggedId to sit
// just before/after targetId in state.projects and syncs sequential indexNumber values.
const reorderProjects = async (draggedId, targetId, insertBefore) => {
  const ordered = typeof sortProjectsByIndex === 'function' ? sortProjectsByIndex(state.projects) : [...state.projects];
  const fromIdx = ordered.findIndex(p => p.id === draggedId);
  if (fromIdx === -1) return;
  const [moved] = ordered.splice(fromIdx, 1);
  let toIdx = ordered.findIndex(p => p.id === targetId);
  if (toIdx === -1) { ordered.splice(fromIdx, 0, moved); return; }
  if (!insertBefore) toIdx += 1;
  ordered.splice(toIdx, 0, moved);
  const now = new Date().toISOString();
  ordered.forEach((p, i) => {
    const nextIdx = i + 1;
    if (Number(p.indexNumber) !== nextIdx) {
      p.indexNumber = nextIdx;
      p.updatedAt = now;
    }
  });
  state.projects = ordered;
  await storage.save();
  if (typeof ClairSync !== 'undefined' && typeof ClairAuth !== 'undefined' && ClairAuth.isSignedIn() && ClairAuth.isConfigured()) {
    ClairSync.pushNow().catch(() => {});
  }
  render();
};

// ─── Project Indexing Modal (bulk positioning & direct Supabase sync) ───
let projectIndexDraft = [];
let projectIndexEditSeq = 0;
let projectIndexDragId = null;

const getProjectVersionTag = (p) => {
  if (!p) return '';
  if (p.projectType === 'app') {
    const parts = [];
    if (p.androidUpcomingVersion) parts.push(`Android ${p.androidUpcomingVersion}`);
    if (p.iosUpcomingVersion) parts.push(`iOS ${p.iosUpcomingVersion}`);
    return parts.join(' · ');
  }
  return p.upcomingVersion || p.version || '';
};

const renderProjectIndexList = () => {
  const listEl = document.getElementById('projectIndexList');
  const countEl = document.getElementById('projectIndexCountLabel');
  if (!listEl) return;

  if (countEl) {
    countEl.textContent = `${projectIndexDraft.length} project${projectIndexDraft.length === 1 ? '' : 's'}`;
  }

  if (!projectIndexDraft.length) {
    listEl.innerHTML = `<div class="pi-empty">No projects yet. Create a project first to configure display order.</div>`;
    return;
  }

  listEl.innerHTML = projectIndexDraft.map((item, i) => {
    const sub = [item.clientName, item.versionLabel].filter(Boolean).join(' · ');
    return `
      <div class="pi-row" data-pi-id="${escapeHtml(item.id)}" draggable="true">
        <span class="pi-drag" title="Drag to reorder" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="18" r="1"/></svg>
        </span>
        <input type="number" class="pi-num-input" min="1" step="1" data-pi-num="${escapeHtml(item.id)}" value="${item.indexNumber}" aria-label="Index number for ${escapeHtml(item.name)}" />
        <div class="pi-info">
          <div class="pi-name-row">
            <span class="pi-name">${escapeHtml(item.name)}</span>
            <span class="project-type-badge ${item.projectType === 'app' ? 'app' : 'web'}">${item.projectType === 'app' ? 'App' : 'Web'}</span>
          </div>
          ${sub ? `<span class="pi-sub">${escapeHtml(sub)}</span>` : ''}
        </div>
        <div class="pi-move-btns">
          <button type="button" class="pi-move-btn" data-pi-move="up" data-pi-id="${escapeHtml(item.id)}" title="Move up" aria-label="Move ${escapeHtml(item.name)} up" ${i === 0 ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="18 15 12 9 6 15"/></svg>
          </button>
          <button type="button" class="pi-move-btn" data-pi-move="down" data-pi-id="${escapeHtml(item.id)}" title="Move down" aria-label="Move ${escapeHtml(item.name)} down" ${i === projectIndexDraft.length - 1 ? 'disabled' : ''}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
        </div>
      </div>`;
  }).join('');
};

const syncDraftFromInputs = () => {
  document.querySelectorAll('#projectIndexList .pi-num-input').forEach(inp => {
    const id = inp.dataset.piNum;
    const item = projectIndexDraft.find(x => String(x.id) === String(id));
    if (!item) return;
    const val = Number(String(inp.value || '').trim());
    if (Number.isInteger(val) && val >= 1 && val !== item.indexNumber) {
      item.indexNumber = val;
      item.editSeq = ++projectIndexEditSeq;
    }
  });
};

const resolveDraftOrdering = () => {
  syncDraftFromInputs();
  const sorted = projectIndexDraft
    .map((item, pos) => ({ item, pos, n: Number(item.indexNumber) }))
    .sort((a, b) => {
      const aNum = Number.isInteger(a.n) && a.n >= 1 ? a.n : Infinity;
      const bNum = Number.isInteger(b.n) && b.n >= 1 ? b.n : Infinity;
      if (aNum !== bNum) return aNum - bNum;
      if ((a.item.editSeq || 0) !== (b.item.editSeq || 0)) return (b.item.editSeq || 0) - (a.item.editSeq || 0);
      return a.pos - b.pos;
    })
    .map(x => x.item);

  const nums = sorted.map(x => Number(x.indexNumber));
  const hasInvalid = nums.some(n => !Number.isInteger(n) || n < 1);
  const hasDuplicates = new Set(nums).size !== nums.length;
  if (hasInvalid || hasDuplicates) {
    sorted.forEach((item, i) => { item.indexNumber = i + 1; });
  }
  projectIndexDraft = sorted;
  return projectIndexDraft;
};

const openProjectIndexModal = () => {
  const sorted = typeof sortProjectsByIndex === 'function' ? sortProjectsByIndex(state.projects) : [...(state.projects || [])];
  projectIndexEditSeq = 0;
  projectIndexDraft = sorted.map((p, i) => ({
    id: String(p.id),
    name: p.name || 'Untitled Project',
    projectType: p.projectType || 'web',
    clientName: p.clientName || '',
    versionLabel: getProjectVersionTag(p),
    indexNumber: (p.indexNumber !== undefined && p.indexNumber !== null && p.indexNumber !== '' && Number.isFinite(Number(p.indexNumber)))
      ? Number(p.indexNumber)
      : i + 1,
    editSeq: 0
  }));
  renderProjectIndexList();
  showModal('projectIndexModal');
};

const saveProjectIndexOrder = async () => {
  for (const inp of document.querySelectorAll('#projectIndexList .pi-num-input')) {
    const raw = String(inp.value || '').trim();
    const num = Number(raw);
    if (!raw || !Number.isInteger(num) || num < 1) {
      showToast('Every index number must be a whole number (1 or higher)', 'error');
      inp.focus();
      return;
    }
  }

  const resolved = resolveDraftOrdering();
  const btn = document.getElementById('saveProjectIndexBtn');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Saving…';
  }

  try {
    const now = new Date().toISOString();
    const byId = new Map((state.projects || []).map(p => [String(p.id), p]));
    const nextProjects = [];
    let changedCount = 0;

    resolved.forEach((item, pos) => {
      const p = byId.get(String(item.id));
      if (!p) return;
      const oldIdx = state.projects.findIndex(x => String(x.id) === String(p.id));
      if (Number(p.indexNumber) !== item.indexNumber || oldIdx !== pos) {
        p.indexNumber = item.indexNumber;
        p.updatedAt = now;
        changedCount++;
      }
      nextProjects.push(p);
      byId.delete(String(item.id));
    });
    // Preserve any unexpected extras just in case
    for (const extra of byId.values()) nextProjects.push(extra);

    state.projects = typeof sortProjectsByIndex === 'function' ? sortProjectsByIndex(nextProjects) : nextProjects;
    if (changedCount > 0) {
      logActivity(`Updated display order for ${changedCount} project${changedCount === 1 ? '' : 's'}`, 'project');
    }

    await storage.save();

    let syncedToCloud = false;
    if (typeof ClairSync !== 'undefined' && typeof ClairAuth !== 'undefined' && ClairAuth.isSignedIn() && ClairAuth.isConfigured()) {
      syncedToCloud = !!(await ClairSync.pushNow());
    }

    closeModals();
    render();
    updateStorageInfo();
    showToast(syncedToCloud ? 'Project order saved & synced to Supabase!' : 'Project display order updated', 'success');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Save Indexing';
    }
  }
};

const initProjectIndexModal = () => {
  document.getElementById('closeProjectIndexModal')?.addEventListener('click', closeModals);
  document.getElementById('cancelProjectIndexModal')?.addEventListener('click', closeModals);
  document.getElementById('saveProjectIndexBtn')?.addEventListener('click', saveProjectIndexOrder);

  document.getElementById('autoNumberProjectIndexBtn')?.addEventListener('click', () => {
    resolveDraftOrdering();
    projectIndexDraft.forEach((item, i) => {
      item.indexNumber = i + 1;
      item.editSeq = ++projectIndexEditSeq;
    });
    renderProjectIndexList();
  });

  const listEl = document.getElementById('projectIndexList');
  if (!listEl || listEl.dataset.wired) return;
  listEl.dataset.wired = '1';

  listEl.addEventListener('click', (e) => {
    const moveBtn = e.target.closest('[data-pi-move]');
    if (!moveBtn) return;
    syncDraftFromInputs();
    const id = moveBtn.dataset.piId;
    const dir = moveBtn.dataset.piMove === 'up' ? -1 : 1;
    const idx = projectIndexDraft.findIndex(x => String(x.id) === String(id));
    const target = idx + dir;
    if (idx === -1 || target < 0 || target >= projectIndexDraft.length) return;
    const [moved] = projectIndexDraft.splice(idx, 1);
    projectIndexDraft.splice(target, 0, moved);
    projectIndexDraft.forEach((item, i) => { item.indexNumber = i + 1; });
    renderProjectIndexList();
  });

  listEl.addEventListener('input', (e) => {
    const inp = e.target.closest('.pi-num-input');
    if (!inp) return;
    const id = inp.dataset.piNum;
    const item = projectIndexDraft.find(x => String(x.id) === String(id));
    const val = Number(String(inp.value || '').trim());
    if (item && Number.isInteger(val) && val >= 1) {
      item.indexNumber = val;
      item.editSeq = ++projectIndexEditSeq;
    }
  });

  listEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.closest('.pi-num-input')) {
      e.preventDefault();
      resolveDraftOrdering();
      renderProjectIndexList();
    }
  });

  listEl.addEventListener('dragstart', (e) => {
    const row = e.target.closest('.pi-row');
    if (!row) return;
    projectIndexDragId = row.dataset.piId;
    row.classList.add('dragging');
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', projectIndexDragId);
    }
  });

  listEl.addEventListener('dragend', () => {
    projectIndexDragId = null;
    listEl.querySelectorAll('.pi-row').forEach(r => r.classList.remove('dragging', 'drag-over-top', 'drag-over-bottom'));
  });

  listEl.addEventListener('dragover', (e) => {
    const row = e.target.closest('.pi-row');
    if (!row || !projectIndexDragId || row.dataset.piId === projectIndexDragId) return;
    e.preventDefault();
    listEl.querySelectorAll('.pi-row').forEach(r => r.classList.remove('drag-over-top', 'drag-over-bottom'));
    const rect = row.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    row.classList.add(before ? 'drag-over-top' : 'drag-over-bottom');
  });

  listEl.addEventListener('drop', (e) => {
    const row = e.target.closest('.pi-row');
    if (!row || !projectIndexDragId || row.dataset.piId === projectIndexDragId) return;
    e.preventDefault();
    const rect = row.getBoundingClientRect();
    const before = e.clientY < rect.top + rect.height / 2;
    const fromIdx = projectIndexDraft.findIndex(x => String(x.id) === String(projectIndexDragId));
    if (fromIdx === -1) return;
    const [moved] = projectIndexDraft.splice(fromIdx, 1);
    let toIdx = projectIndexDraft.findIndex(x => String(x.id) === String(row.dataset.piId));
    if (toIdx === -1) { projectIndexDraft.splice(fromIdx, 0, moved); return; }
    if (!before) toIdx += 1;
    projectIndexDraft.splice(toIdx, 0, moved);
    projectIndexDraft.forEach((item, i) => { item.indexNumber = i + 1; });
    projectIndexDragId = null;
    renderProjectIndexList();
  });
};

const confirmClearReleaseHistory = (projectId) => {
  const p = state.projects.find(proj => proj.id === projectId);
  if (!p) return;
  document.getElementById('confirmMessage').textContent =
    `Clear all release history for "${p.name}"? This action cannot be undone.`;
  confirmCallback = () => clearReleaseHistory(projectId);
  showModal('confirmModal');
};

const clearReleaseHistory = async (projectId) => {
  const p = state.projects.find(proj => proj.id === projectId);
  if (!p) return;
  p.releaseHistory = [];
  delete p.lastReleaseAt;
  delete p.lastReleaseLog;
  p.updatedAt = new Date().toISOString();
  await storage.save();
  closeModals();
  showToast('Release history cleared!');
  render();
};

// ─── Task Modal ──────────────────────────────────────────
const filterChecklist = (containerId, query) => {
  const container = document.getElementById(containerId);
  if (!container) return;
  const labels = container.querySelectorAll('.dev-project-label');
  const q = query.toLowerCase().trim();
  labels.forEach(label => {
    const text = label.textContent.toLowerCase();
    if (text.includes(q)) {
      label.style.display = '';
    } else {
      label.style.display = 'none';
    }
  });
};

const loadTaskProjectChecklist = (selectedProjectIds = []) => {
  const container = document.getElementById('taskProjectChecklist');
  if (!container) return;
  container.innerHTML = state.projects.map(p => `
    <label class="dev-project-label">
      <input type="checkbox" name="taskProjectCheck" value="${p.id}" ${selectedProjectIds.includes(p.id) ? 'checked' : ''} />
      <span>${p.name}</span>
    </label>
  `).join('') || emptyNote('No projects added yet.');
};

const loadTaskDevChecklist = (selectedDevIds = []) => {
  const container = document.getElementById('taskDevChecklist');
  if (!container) return;

  const checkedProjects = Array.from(document.querySelectorAll('input[name="taskProjectCheck"]:checked')).map(cb => cb.value);

  let devs = state.developers;
  if (checkedProjects.length > 0) {
    // Developers of the selected projects — plus anyone already on the task, so editing
    // never silently drops an assigned developer who isn't linked to that project.
    devs = state.developers.filter(d =>
      selectedDevIds.includes(d.id) || (d.projectIds || []).some(pid => checkedProjects.includes(pid))
    );
  }

  container.innerHTML = devs.map(d => `
    <label class="dev-project-label">
      <input type="checkbox" name="taskDevCheck" value="${d.id}" ${selectedDevIds.includes(d.id) ? 'checked' : ''} />
      <span>${d.name}</span>
    </label>
  `).join('') || emptyNote('No developers linked to selected project(s).');
};

const openTaskModal = (id = null, defaultDate = null) => {
  const modal = document.getElementById('taskModal');
  const title = document.getElementById('taskModalTitle');

  const todayIso = new Date().toISOString().split('T')[0];

  // Reset search inputs when opening modal
  const projectSearch = document.getElementById('taskProjectSearch');
  if (projectSearch) projectSearch.value = '';
  const devSearch = document.getElementById('taskDevSearch');
  if (devSearch) devSearch.value = '';

  if (id) {
    const t = state.tasks.find(x => x.id === id);
    if (!t) return;
    title.textContent = 'Edit Task';
    document.getElementById('taskId').value = t.id;
    document.getElementById('taskTitle').value = t.title;
    document.getElementById('taskDesc').value = t.description || '';
    document.getElementById('taskWorkDone').value = t.workDone || '';
    document.getElementById('taskTags').value = (t.tags || []).join(', ');
    document.getElementById('taskStartDate').value = t.startDate || t.date || '';
    document.getElementById('taskEndDate').value = t.endDate || '';
    document.getElementById('taskStatus').value = t.status || 'To-Do';
    document.getElementById('taskPriority').value = t.priority || 'Medium';
    loadTaskProjectChecklist(t.projectIds || []);
    loadTaskDevChecklist(t.developerIds || []);
    const cdg = document.getElementById('completionDateGroup');
    const cdi = document.getElementById('taskCompletedDate');
    if (t.status === 'Done') {
      cdg.style.display = '';
      cdi.value = t.completedDate ? t.completedDate.split('T')[0] : todayIso;
    } else {
      cdg.style.display = 'none';
      cdi.value = '';
    }
  } else {
    title.textContent = 'New Task';
    document.getElementById('taskId').value = '';
    document.getElementById('taskTitle').value = '';
    document.getElementById('taskDesc').value = '';
    document.getElementById('taskWorkDone').value = '';
    document.getElementById('taskTags').value = '';
    document.getElementById('taskStartDate').value = defaultDate || todayIso;
    document.getElementById('taskEndDate').value = defaultDate || '';
    document.getElementById('taskStatus').value = 'To-Do';
    document.getElementById('taskPriority').value = 'Medium';
    loadTaskProjectChecklist([]);
    loadTaskDevChecklist([]);
    document.getElementById('completionDateGroup').style.display = 'none';
    document.getElementById('taskCompletedDate').value = '';
  }

  // Toggle completion date field when status changes
  document.getElementById('taskStatus').onchange = function () {
    const cdg = document.getElementById('completionDateGroup');
    const cdi = document.getElementById('taskCompletedDate');
    if (this.value === 'Done') {
      cdg.style.display = '';
      if (!cdi.value) cdi.value = todayIso;
    } else {
      cdg.style.display = 'none';
      cdi.value = '';
    }
  };

  showModal('taskModal');
};

const saveTask = async () => {
  const id = document.getElementById('taskId').value;
  const title = document.getElementById('taskTitle').value.trim();
  const desc = document.getElementById('taskDesc').value.trim();
  const workDone = document.getElementById('taskWorkDone').value.trim();
  const tags = document.getElementById('taskTags').value.split(',').map(s => s.trim()).filter(s => s !== '');
  const startDate = document.getElementById('taskStartDate').value;
  const endDate = document.getElementById('taskEndDate').value;
  const status = document.getElementById('taskStatus').value;
  const priority = document.getElementById('taskPriority').value || 'Medium';
  const projectIds = Array.from(document.querySelectorAll('input[name="taskProjectCheck"]:checked')).map(cb => cb.value);
  const developerIds = Array.from(document.querySelectorAll('input[name="taskDevCheck"]:checked')).map(cb => cb.value);

  if (!title) { showToast('Task title is required', 'error'); return; }

  const now = new Date().toISOString();

  const completedDateInput = document.getElementById('taskCompletedDate').value;

  if (id) {
    const idx = state.tasks.findIndex(t => t.id === id);
    if (idx === -1) return;
    const old = state.tasks[idx];
    let completedDate = null;
    if (status === 'Done') {
      completedDate = completedDateInput
        ? new Date(completedDateInput + 'T12:00:00').toISOString()
        : (old.completedDate || now);
    }
    state.tasks[idx] = { ...old, title, description: desc, workDone, tags, startDate, endDate, status, priority, projectIds, developerIds, completedDate, updatedAt: now };
    delete state.tasks[idx].date;
    logActivity(`Updated task "${title}"`, 'task');
    showToast('Task updated');
  } else {
    let completedDate = null;
    if (status === 'Done') {
      completedDate = completedDateInput
        ? new Date(completedDateInput + 'T12:00:00').toISOString()
        : now;
    }
    state.tasks.unshift({
      id: uid(), title, description: desc, workDone, tags, startDate, endDate, status, priority, projectIds, developerIds,
      completedDate, createdAt: now, updatedAt: now
    });
    logActivity(`Added task "${title}"`, 'task');
    showToast('Task added');
  }

  await storage.save();
  closeModals();
  render();
  updateStorageInfo();
};

// ─── Bulk Task Creation Modal ─────────────────────────────
let bulkTaskRows = [];
let bulkTaskMode = 'rows'; // 'rows' | 'paste'

const normalizeBulkStatus = (raw) => {
  const v = String(raw || '').trim().toLowerCase().replace(/[\s_-]+/g, ' ');
  if (v === 'to do' || v === 'todo') return 'To-Do';
  if (v === 'in progress' || v === 'inprogress') return 'In Progress';
  if (v === 'on hold' || v === 'onhold') return 'On Hold';
  if (v === 'done' || v === 'completed' || v === 'complete') return 'Done';
  return '';
};

const normalizeBulkPriority = (raw) => {
  const v = String(raw || '').trim().toLowerCase();
  if (v === 'urgent' || v === 'critical') return 'Urgent';
  if (v === 'high') return 'High';
  if (v === 'medium' || v === 'med' || v === 'normal') return 'Medium';
  if (v === 'low') return 'Low';
  return '';
};

const normalizeBulkDate = (raw) => {
  const s = String(raw || '').trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return '';
};

const buildBulkPasteTemplate = () => {
  const addDays = (days) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };
  return [
    'Title | Description | Work Done | Status | Priority | Due Date',
    `Verify GST validation on invoice | Check edge cases & rounding | Validated negative & zero totals | In Progress | High | ${addDays(2)}`,
    `Update release notes for v5.4.1 | Include Jira keys & summary | | To-Do | Medium | ${addDays(5)}`,
    `Regression test Safari layout | Verify responsive modals | Tested all modals on Safari 18 | Done | Low | ${addDays(0)}`
  ].join('\n');
};

const parseBulkTaskLines = (raw) => {
  return String(raw || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean)
    .map(line => {
      const clean = line.replace(/^(?:[-*•]+|\d+[.)]|\[\s?[xX]?\s?\])\s*/, '').trim();
      const parts = clean.split('|').map(s => s.trim());
      const title = parts[0] || '';
      const description = parts[1] || '';

      // Skip optional pasted header line (5-col or 6-col)
      const isHeader = title.toLowerCase() === 'title' && /desc/i.test(description);
      if (isHeader) return null;

      // Support both 6-col (Title | Desc | Work Done | Status | Priority | Due)
      // and legacy 5-col (Title | Desc | Status | Priority | Due) formats cleanly.
      const col2IsStatus = parts.length === 5 && !!normalizeBulkStatus(parts[2] || '');
      let workDone = '';
      let status = '';
      let priority = '';
      let endDate = '';

      if (col2IsStatus) {
        status = normalizeBulkStatus(parts[2] || '');
        priority = normalizeBulkPriority(parts[3] || '');
        endDate = normalizeBulkDate(parts[4] || '');
      } else {
        workDone = parts[2] || '';
        status = normalizeBulkStatus(parts[3] || '');
        priority = normalizeBulkPriority(parts[4] || '');
        endDate = normalizeBulkDate(parts[5] || '');
      }
      return { title, description, workDone, status, priority, endDate };
    })
    .filter(item => item && item.title.length > 0);
};

const getBulkTaskDefaults = () => ({
  status: document.getElementById('bulkTaskStatus')?.value || 'To-Do',
  priority: document.getElementById('bulkTaskPriority')?.value || 'Medium',
  startDate: document.getElementById('bulkTaskStartDate')?.value || '',
  endDate: document.getElementById('bulkTaskEndDate')?.value || '',
  tags: (document.getElementById('bulkTaskTags')?.value || '').split(',').map(s => s.trim()).filter(Boolean)
});

const syncBulkTaskRowsFromDOM = () => {
  document.querySelectorAll('#bulkTaskRowsList .bt-row').forEach(rowEl => {
    const idx = Number(rowEl.dataset.btIdx);
    if (Number.isNaN(idx) || !bulkTaskRows[idx]) return;
    bulkTaskRows[idx].title = rowEl.querySelector('.bt-title-input')?.value || '';
    bulkTaskRows[idx].status = rowEl.querySelector('.bt-status-select')?.value || 'To-Do';
    bulkTaskRows[idx].priority = rowEl.querySelector('.bt-prio-select')?.value || 'Medium';
    bulkTaskRows[idx].endDate = rowEl.querySelector('.bt-due-input')?.value || '';
    bulkTaskRows[idx].description = rowEl.querySelector('.bt-desc-input')?.value || '';
    bulkTaskRows[idx].workDone = rowEl.querySelector('.bt-workdone-input')?.value || '';
  });
};

const updateBulkTaskSummary = () => {
  const sumEl = document.getElementById('bulkTaskSummaryCount');
  const pasteEl = document.getElementById('bulkTaskPasteInput');
  const pasteCountEl = document.getElementById('bulkTaskPasteCount');
  const parsedPaste = pasteEl ? parseBulkTaskLines(pasteEl.value) : [];
  if (pasteCountEl) {
    pasteCountEl.textContent = `${parsedPaste.length} task${parsedPaste.length === 1 ? '' : 's'} detected`;
  }
  if (!sumEl) return;
  let validCount = 0;
  if (bulkTaskMode === 'paste') {
    validCount = parsedPaste.length;
  } else {
    const domInputs = document.querySelectorAll('#bulkTaskRowsList .bt-title-input');
    if (domInputs.length) {
      domInputs.forEach(inp => { if (String(inp.value || '').trim()) validCount++; });
    } else {
      validCount = bulkTaskRows.filter(r => String(r.title || '').trim()).length;
    }
  }
  sumEl.textContent = `${validCount} task${validCount === 1 ? '' : 's'} ready`;
};

const makeBulkTaskRow = (overrides = {}) => {
  const defs = getBulkTaskDefaults();
  return {
    title: overrides.title || '',
    description: overrides.description || '',
    workDone: overrides.workDone || '',
    status: overrides.status || defs.status,
    priority: overrides.priority || defs.priority,
    endDate: overrides.endDate !== undefined ? overrides.endDate : defs.endDate
  };
};

const renderBulkTaskRows = () => {
  const listEl = document.getElementById('bulkTaskRowsList');
  if (!listEl) return;
  const statuses = ['To-Do', 'In Progress', 'Done', 'On Hold'];
  const priorities = ['Medium', 'Urgent', 'High', 'Low'];

  listEl.innerHTML = bulkTaskRows.map((row, idx) => `
    <div class="bt-row" data-bt-idx="${idx}">
      <span class="bt-row-num" aria-hidden="true">${idx + 1}</span>
      <div class="bt-row-fields">
        <div class="bt-row-top">
          <input type="text" class="bt-title-input" value="${escapeHtml(row.title)}" placeholder="Task title (required)…" />
          <select class="bt-status-select" aria-label="Status">
            ${statuses.map(s => `<option value="${s}" ${row.status === s ? 'selected' : ''}>${s}</option>`).join('')}
          </select>
          <select class="bt-prio-select" aria-label="Priority">
            ${priorities.map(p => `<option value="${p}" ${row.priority === p ? 'selected' : ''}>${p}</option>`).join('')}
          </select>
          <input type="date" class="bt-due-input" value="${escapeHtml(row.endDate || '')}" title="Due date" aria-label="Due date" />
        </div>
        <div class="bt-row-sub">
          <input type="text" class="bt-desc-input" value="${escapeHtml(row.description)}" placeholder="Optional description / notes…" />
          <input type="text" class="bt-workdone-input" value="${escapeHtml(row.workDone || '')}" placeholder="Work done (optional)…" />
        </div>
      </div>
      <button type="button" class="bt-remove-btn" data-bt-remove="${idx}" title="Remove row" aria-label="Remove row" ${bulkTaskRows.length <= 1 ? 'disabled' : ''}>✕</button>
    </div>
  `).join('');
  updateBulkTaskSummary();
};

const setBulkTaskMode = (mode) => {
  bulkTaskMode = mode === 'paste' ? 'paste' : 'rows';
  document.querySelectorAll('#bulkTaskModeTabs [data-bt-mode]').forEach(btn => {
    const active = btn.dataset.btMode === bulkTaskMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });
  const rowsPanel = document.getElementById('bulkTaskRowsPanel');
  const pastePanel = document.getElementById('bulkTaskPastePanel');
  const rowActions = document.getElementById('bulkTaskRowActions');
  if (rowsPanel) rowsPanel.style.display = bulkTaskMode === 'rows' ? '' : 'none';
  if (pastePanel) pastePanel.style.display = bulkTaskMode === 'paste' ? '' : 'none';
  if (rowActions) rowActions.style.display = bulkTaskMode === 'rows' ? '' : 'none';
  updateBulkTaskSummary();
};

const loadBulkTaskProjectChecklist = (selectedIds = []) => {
  const container = document.getElementById('bulkTaskProjectChecklist');
  if (!container) return;
  const projects = typeof sortProjectsByIndex === 'function' ? sortProjectsByIndex(state.projects) : (state.projects || []);
  container.innerHTML = projects.map(p => `
    <label class="dev-project-label">
      <input type="checkbox" name="bulkTaskProjectCheck" value="${p.id}" ${selectedIds.includes(p.id) ? 'checked' : ''} />
      <span>${escapeHtml(p.name)}</span>
    </label>
  `).join('') || emptyNote('No projects added yet.');
};

const loadBulkTaskDevChecklist = (selectedDevIds = []) => {
  const container = document.getElementById('bulkTaskDevChecklist');
  if (!container) return;
  const checkedProjects = Array.from(document.querySelectorAll('input[name="bulkTaskProjectCheck"]:checked')).map(cb => cb.value);
  let devs = state.developers || [];
  if (checkedProjects.length > 0) {
    devs = devs.filter(d => selectedDevIds.includes(d.id) || (d.projectIds || []).some(pid => checkedProjects.includes(pid)));
  }
  container.innerHTML = devs.map(d => `
    <label class="dev-project-label">
      <input type="checkbox" name="bulkTaskDevCheck" value="${d.id}" ${selectedDevIds.includes(d.id) ? 'checked' : ''} />
      <span>${escapeHtml(d.name)}</span>
    </label>
  `).join('') || emptyNote('No developers linked to selected project(s).');
};

const openBulkTaskModal = (defaultDate = null) => {
  const todayIso = new Date().toISOString().split('T')[0];
  const stEl = document.getElementById('bulkTaskStatus');
  const prEl = document.getElementById('bulkTaskPriority');
  const sdEl = document.getElementById('bulkTaskStartDate');
  const edEl = document.getElementById('bulkTaskEndDate');
  const tgEl = document.getElementById('bulkTaskTags');
  const psEl = document.getElementById('bulkTaskProjectSearch');
  const dsEl = document.getElementById('bulkTaskDevSearch');
  const pasteEl = document.getElementById('bulkTaskPasteInput');

  if (stEl) stEl.value = 'To-Do';
  if (prEl) prEl.value = 'Medium';
  if (sdEl) sdEl.value = defaultDate || todayIso;
  if (edEl) edEl.value = defaultDate || '';
  if (tgEl) tgEl.value = '';
  if (psEl) psEl.value = '';
  if (dsEl) dsEl.value = '';
  if (pasteEl) pasteEl.value = '';

  const preselectProj = (state.filters && state.filters.taskProject) ? [state.filters.taskProject] : [];
  loadBulkTaskProjectChecklist(preselectProj);
  loadBulkTaskDevChecklist([]);

  bulkTaskRows = [makeBulkTaskRow(), makeBulkTaskRow(), makeBulkTaskRow()];
  setBulkTaskMode('rows');
  renderBulkTaskRows();
  showModal('bulkTaskModal');
  setTimeout(() => document.querySelector('#bulkTaskRowsList .bt-title-input')?.focus(), 40);
};

const saveBulkTasks = async () => {
  const defs = getBulkTaskDefaults();
  const projectIds = Array.from(document.querySelectorAll('input[name="bulkTaskProjectCheck"]:checked')).map(cb => cb.value);
  const developerIds = Array.from(document.querySelectorAll('input[name="bulkTaskDevCheck"]:checked')).map(cb => cb.value);

  let entries = [];
  if (bulkTaskMode === 'paste') {
    const pasted = parseBulkTaskLines(document.getElementById('bulkTaskPasteInput')?.value || '');
    entries = pasted.map(p => ({
      title: p.title,
      description: p.description,
      workDone: p.workDone || '',
      status: p.status || defs.status,
      priority: p.priority || defs.priority,
      endDate: p.endDate || defs.endDate
    }));
  } else {
    syncBulkTaskRowsFromDOM();
    entries = bulkTaskRows
      .map(r => ({
        title: String(r.title || '').trim(),
        description: String(r.description || '').trim(),
        workDone: String(r.workDone || '').trim(),
        status: r.status || defs.status,
        priority: r.priority || defs.priority,
        endDate: r.endDate || ''
      }))
      .filter(r => r.title.length > 0);
  }

  if (!entries.length) {
    showToast('Enter at least one task title', 'error');
    return;
  }

  const now = new Date().toISOString();
  const created = entries.map(e => ({
    id: uid(),
    title: e.title,
    description: e.description,
    workDone: e.workDone,
    tags: [...defs.tags],
    startDate: defs.startDate,
    endDate: e.endDate,
    status: e.status,
    priority: e.priority,
    projectIds: [...projectIds],
    developerIds: [...developerIds],
    completedDate: e.status === 'Done' ? now : null,
    createdAt: now,
    updatedAt: now
  }));

  for (let i = created.length - 1; i >= 0; i--) {
    state.tasks.unshift(created[i]);
  }

  logActivity(`Bulk created ${created.length} task${created.length === 1 ? '' : 's'}`, 'task');
  await storage.save();
  if (typeof ClairSync !== 'undefined' && typeof ClairAuth !== 'undefined' && ClairAuth.isSignedIn() && ClairAuth.isConfigured()) {
    ClairSync.pushNow().catch(() => {});
  }

  closeModals();
  render();
  updateStorageInfo();
  showToast(`Created ${created.length} task${created.length === 1 ? '' : 's'}!`, 'success');
};

const initBulkTaskModal = () => {
  document.getElementById('closeBulkTaskModal')?.addEventListener('click', closeModals);
  document.getElementById('cancelBulkTaskModal')?.addEventListener('click', closeModals);
  document.getElementById('saveBulkTasksBtn')?.addEventListener('click', saveBulkTasks);

  document.getElementById('bulkTaskProjectSearch')?.addEventListener('input', (e) => {
    filterChecklist('bulkTaskProjectChecklist', e.target.value);
  });
  document.getElementById('bulkTaskDevSearch')?.addEventListener('input', (e) => {
    filterChecklist('bulkTaskDevChecklist', e.target.value);
  });

  document.getElementById('bulkTaskProjectChecklist')?.addEventListener('change', (e) => {
    if (e.target.name === 'bulkTaskProjectCheck') {
      const checkedDevs = Array.from(document.querySelectorAll('input[name="bulkTaskDevCheck"]:checked')).map(cb => cb.value);
      loadBulkTaskDevChecklist(checkedDevs);
      const devQ = document.getElementById('bulkTaskDevSearch')?.value || '';
      filterChecklist('bulkTaskDevChecklist', devQ);
    }
  });

  document.getElementById('bulkTaskModeTabs')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-bt-mode]');
    if (!btn) return;
    if (bulkTaskMode === 'rows') syncBulkTaskRowsFromDOM();
    setBulkTaskMode(btn.dataset.btMode);
  });

  document.getElementById('bulkTaskApplyDefaultsBtn')?.addEventListener('click', () => {
    syncBulkTaskRowsFromDOM();
    const defs = getBulkTaskDefaults();
    bulkTaskRows.forEach(r => {
      r.status = defs.status;
      r.priority = defs.priority;
      r.endDate = defs.endDate;
    });
    renderBulkTaskRows();
    showToast('Defaults applied to all rows');
  });

  document.getElementById('bulkTaskAddRowBtn')?.addEventListener('click', () => {
    syncBulkTaskRowsFromDOM();
    bulkTaskRows.push(makeBulkTaskRow());
    renderBulkTaskRows();
    const inputs = document.querySelectorAll('#bulkTaskRowsList .bt-title-input');
    if (inputs.length) inputs[inputs.length - 1].focus();
  });

  document.getElementById('bulkTaskAddFiveBtn')?.addEventListener('click', () => {
    syncBulkTaskRowsFromDOM();
    for (let i = 0; i < 5; i++) bulkTaskRows.push(makeBulkTaskRow());
    renderBulkTaskRows();
  });

  document.getElementById('bulkTaskInsertTemplateBtn')?.addEventListener('click', () => {
    const ta = document.getElementById('bulkTaskPasteInput');
    if (!ta) return;
    ta.value = buildBulkPasteTemplate();
    updateBulkTaskSummary();
    ta.focus();
    showToast('Sample template inserted — edit fields and click Create Tasks');
  });

  document.getElementById('bulkTaskParseToRowsBtn')?.addEventListener('click', () => {
    const parsed = parseBulkTaskLines(document.getElementById('bulkTaskPasteInput')?.value || '');
    if (!parsed.length) {
      showToast('Paste at least one task line first', 'error');
      return;
    }
    bulkTaskRows = parsed.map(p => makeBulkTaskRow({
      title: p.title,
      description: p.description,
      workDone: p.workDone || '',
      status: p.status || undefined,
      priority: p.priority || undefined,
      endDate: p.endDate || undefined
    }));
    setBulkTaskMode('rows');
    renderBulkTaskRows();
    showToast(`Loaded ${parsed.length} task${parsed.length === 1 ? '' : 's'} into Rows Builder`);
  });

  document.getElementById('bulkTaskPasteInput')?.addEventListener('input', updateBulkTaskSummary);

  const listEl = document.getElementById('bulkTaskRowsList');
  if (listEl && !listEl.dataset.wired) {
    listEl.dataset.wired = '1';
    listEl.addEventListener('input', (e) => {
      if (e.target.closest('.bt-title-input')) updateBulkTaskSummary();
    });
    listEl.addEventListener('keydown', (e) => {
      const titleInp = e.target.closest('.bt-title-input');
      if (titleInp && e.key === 'Enter') {
        e.preventDefault();
        const rowEl = titleInp.closest('.bt-row');
        const idx = Number(rowEl?.dataset.btIdx);
        if (idx === bulkTaskRows.length - 1) {
          syncBulkTaskRowsFromDOM();
          bulkTaskRows.push(makeBulkTaskRow());
          renderBulkTaskRows();
          const inputs = document.querySelectorAll('#bulkTaskRowsList .bt-title-input');
          if (inputs.length) inputs[inputs.length - 1].focus();
        } else {
          const inputs = Array.from(document.querySelectorAll('#bulkTaskRowsList .bt-title-input'));
          if (inputs[idx + 1]) inputs[idx + 1].focus();
        }
      }
    });
    listEl.addEventListener('click', (e) => {
      const rmBtn = e.target.closest('[data-bt-remove]');
      if (!rmBtn || bulkTaskRows.length <= 1) return;
      syncBulkTaskRowsFromDOM();
      const idx = Number(rmBtn.dataset.btRemove);
      if (!Number.isNaN(idx)) {
        bulkTaskRows.splice(idx, 1);
        renderBulkTaskRows();
      }
    });
  }
};

const confirmDeleteTask = (id) => {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  document.getElementById('confirmMessage').textContent =
    `Delete task "${t.title}"? This action cannot be undone.`;
  confirmCallback = () => deleteTask(id);
  showModal('confirmModal');
};

const deleteTask = async (id) => {
  const t = state.tasks.find(x => x.id === id);
  if (!t) return;
  state.tasks = state.tasks.filter(x => x.id !== id);
  logActivity(`Deleted task "${t.title}"`, 'delete');
  await storage.save();
  closeModals();
  render();
  updateStorageInfo();
  showToast('Task deleted');
};

// ─── Modal helpers ───────────────────────────────────────
const showModal = (id) => {
  document.getElementById('modalBackdrop').classList.add('show');
  document.getElementById(id).classList.add('show');
};

const closeModals = () => {
  document.getElementById('modalBackdrop').classList.remove('show');
  document.querySelectorAll('.modal').forEach(m => m.classList.remove('show'));
};

const hideModal = (id) => {
  closeModals();
};

const openDetailModal = (type, id) => {
  const detailEl = document.getElementById('detailModal');
  if (detailEl) {
    detailEl.classList.toggle('modal-qa', type === 'task' && !!(state.tasks.find(t => t.id === id) || {}).autoQa);
    detailEl.classList.toggle('modal-release', type === 'release');
  }
  activeDetailType = type;
  activeDetailId = id;

  const titleEl = document.getElementById('detailModalTitle');
  const bodyEl = document.getElementById('detailModalBody');
  if (bodyEl) bodyEl.onclick = null;

  if (type === 'task') {
    const task = state.tasks.find(t => t.id === id);
    if (!task) return;

    titleEl.textContent = 'Task Details';
    const projectNames = getTaskProjectNames(task);
    const devName = getTaskDevNames(task).join(', ') || '–';

    const taskStatusClass = (task.status || 'To-Do').toLowerCase().replace(' ', '').replace('-', '');
    const priorityClass = (task.priority || 'Medium').toLowerCase();

    const today = new Date(); today.setHours(0, 0, 0, 0);
    const endDateObj = task.endDate ? new Date(task.endDate + 'T00:00:00') : null;
    const isOverdue = endDateObj && task.status !== 'Done' && endDateObj < today;
    const overdueDays = isOverdue ? Math.ceil((today - endDateObj) / 86400000) : 0;

    const deadlineHtml = task.endDate
      ? (isOverdue
        ? `<span style="color:#c0392b;font-weight:600;">${fmtDate(task.endDate)}</span>&nbsp;<span style="font-size:10.5px;color:#c0392b;font-weight:700;background:#fdecea;padding:2px 7px;border-radius:4px;letter-spacing:.3px;">+${overdueDays}d overdue</span>`
        : fmtDate(task.endDate))
      : '–';

    bodyEl.innerHTML = `
      <div class="detail-container">
        <div class="detail-header-section">
          <span class="detail-badge ${taskStatusClass}">${task.status || 'To-Do'}</span>
          <span class="priority-pill ${priorityClass}">${task.priority || 'Medium'}</span>
          ${projectNames.map(name => `<span class="detail-project-tag">${name}</span>`).join('')}
        </div>
        <h3 class="detail-title">${task.title}</h3>

        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Assigned Developer</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              <span>${devName}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Start Date</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              <span>${task.startDate ? fmtDate(task.startDate) : '–'}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Deadline</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon" style="${isOverdue ? 'color:#c0392b;' : ''}"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>
              <span>${deadlineHtml}</span>
            </div>
          </div>
          ${task.completedDate ? `
          <div class="detail-meta-item">
            <span class="detail-meta-label">Completed On</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon" style="color:var(--accent);"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><path d="M22 4L12 14.01l-3-3"/></svg>
              <span style="color:var(--accent);font-weight:500;">${fmtDate(task.completedDate)}</span>
            </div>
          </div>
          ` : ''}
          <div class="detail-meta-item">
            <span class="detail-meta-label">Created</span>
            <div class="detail-meta-value">${fmtDate(task.createdAt)} at ${fmtTime(task.createdAt)}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Last Updated</span>
            <div class="detail-meta-value">${timeAgo(task.updatedAt || task.createdAt)}</div>
          </div>
        </div>

        ${(task.tags && task.tags.length) ? `
          <div class="detail-tags-section">
            <span class="detail-meta-label">Tags</span>
            <div class="detail-tags-list">
              ${task.tags.map(tag => `<span class="tag-pill ${getTagClass(tag)}">${tag}</span>`).join('')}
            </div>
          </div>
        ` : ''}

        ${task.autoQa ? `<div class="detail-desc-section" id="qaChecklist" data-task="${task.id}">${renderQaChecklist(task)}</div>` : ''}

        <div class="detail-desc-section">
          <span class="detail-meta-label">Description</span>
          <div class="detail-desc-content">${formatFullDescription(task.description) || '<span class="no-desc">No description provided.</span>'}</div>
        </div>

        <div class="detail-desc-section">
          <span class="detail-meta-label">Work Done</span>
          <div class="detail-desc-content">${formatFullDescription(task.workDone) || '<span class="no-desc">No work logged yet.</span>'}</div>
        </div>
      </div>
    `;
    if (task.autoQa && task.status !== 'Done' && !(qaComposer && qaComposer.busy)) qaRefreshFromJira(task.id);
  } else if (type === 'project') {
    const project = state.projects.find(p => p.id === id);
    if (!project) return;

    titleEl.textContent = 'Project Details';
    const isApp = project.projectType === 'app';
    const assignedDevs = (state.developers || []).filter(d => (d.projectIds || []).some(pid => String(pid) === String(project.id)));
    const devsHtml = assignedDevs.length > 0
      ? assignedDevs.map(d => {
        const initials = d.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase() || 'DV';
        const avatarBg = getAvatarGradient(d.name);
        return `<span class="project-dev-badge"><span class="project-dev-badge-avatar" style="background:${avatarBg}">${initials}</span><span class="project-dev-badge-name">${escapeHtml(d.name)}</span></span>`;
      }).join('')
      : '<span class="project-dev-badge-empty">No developers assigned</span>';

    bodyEl.innerHTML = `
      <div class="detail-container">
        <div class="detail-header-section">
          <span class="detail-badge project-type ${project.projectType || 'web'}">${isApp ? 'Application' : 'Web Software'}</span>
        </div>
        <h3 class="detail-title">${project.name}</h3>

        <div class="detail-meta-grid">
          ${isApp ? `
            <div class="detail-meta-item">
              <span class="detail-meta-label">Android Version</span>
              <div class="detail-meta-value">Prev: <strong>${project.androidPreviousVersion || '–'}</strong> · Up: <strong style="color:var(--accent);">${project.androidUpcomingVersion || '–'}</strong></div>
            </div>
            <div class="detail-meta-item">
              <span class="detail-meta-label">iOS Version</span>
              <div class="detail-meta-value">Prev: <strong>${project.iosPreviousVersion || '–'}</strong> · Up: <strong style="color:var(--accent);">${project.iosUpcomingVersion || '–'}</strong></div>
            </div>
          ` : `
            <div class="detail-meta-item">
              <span class="detail-meta-label">Previous Release</span>
              <div class="detail-meta-value">${project.previousVersion || '–'}</div>
            </div>
            <div class="detail-meta-item">
              <span class="detail-meta-label">Upcoming Release</span>
              <div class="detail-meta-value" style="color:var(--accent); font-weight:600;">${project.upcomingVersion || '–'}</div>
            </div>
          `}
          <div class="detail-meta-item">
            <span class="detail-meta-label">Client</span>
            <div class="detail-meta-value">${escapeHtml(project.clientName) || '–'}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Assigned Team</span>
            <div class="detail-meta-value">${escapeHtml(project.assignedTeam) || '–'}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Created</span>
            <div class="detail-meta-value">${fmtDate(project.createdAt)}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Last Updated</span>
            <div class="detail-meta-value">${timeAgo(project.updatedAt || project.createdAt)}</div>
          </div>
        </div>

        <div class="detail-statuses-section">
          <span class="detail-meta-label">Statuses</span>
          <div class="detail-statuses-list" style="margin-top:6px; display:flex; flex-wrap:wrap; gap:6px;">
            ${(project.statuses || []).map(s => statusPill(s)).join('')}
          </div>
        </div>

        <div class="detail-statuses-section" style="margin-top:12px;">
          <span class="detail-meta-label">Assigned Developers</span>
          <div class="project-assigned-devs-list" style="margin-top:6px;">
            ${devsHtml}
          </div>
        </div>

        <div class="detail-desc-section">
          <span class="detail-meta-label">Description</span>
          <div class="detail-desc-content">${formatFullDescription(project.description) || '<span class="no-desc">No description provided.</span>'}</div>
        </div>
      </div>
    `;
  } else if (type === 'test') {
    const insight = state.tests.find(t => t.id === id);
    if (!insight) return;

    titleEl.textContent = 'Insight Details';
    const proj = insight.projectId ? state.projects.find(p => p.id === insight.projectId) : null;
    const projectName = proj ? proj.name : '—';
    const devName = getDevName(insight.developer);

    bodyEl.innerHTML = `
      <div class="detail-container">
        <div class="detail-header-section" style="gap:6px;">
          <span class="detail-badge ${TEST_TYPE_CLASS[insight.type] || ''}">${insight.type}</span>
          <span class="detail-badge ${TEST_STATUS_CLASS[insight.status] || ''}">${insight.status}</span>
          <span class="detail-badge ${insight.assignedStatus === 'Assigned' ? 'test-assigned-assigned' : 'test-assigned-yet'}">${insight.assignedStatus || 'Yet to be assigned'}</span>
        </div>
        <h3 class="detail-title">${insight.title}</h3>

        <div class="detail-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Project</span>
            <div class="detail-meta-value">${projectName}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Developer</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              <span>${devName}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Created</span>
            <div class="detail-meta-value">${fmtDate(insight.createdAt)}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Last Updated</span>
            <div class="detail-meta-value">${timeAgo(insight.updatedAt || insight.createdAt)}</div>
          </div>
        </div>

        <div class="detail-desc-section">
          <span class="detail-meta-label">Description</span>
          <div class="detail-desc-content">${formatFullDescription(insight.description) || '<span class="no-desc">No description provided.</span>'}</div>
        </div>
      </div>
    `;
  } else if (type === 'release') {
    const release = state.releases.find(r => r.id === id);
    if (!release) return;

    titleEl.textContent = 'Release Details';
    const statusClass = (release.status || 'Draft').toLowerCase().replace(/\s+/g, '');

    const relProjectIds = release.projectIds || (release.projectId ? [release.projectId] : []);
    const relProjects = relProjectIds.map(pid => state.projects.find(x => x.id === pid)).filter(Boolean);
    const relProjNames = relProjects.map(p => p.name);
    const relVersions = release.versions || (release.version ? [release.version] : []);

    const devsList = (release.developerIds || []).map(devId => {
      const dev = state.developers.find(d => d.id === devId);
      if (!dev) return null;
      const initials = (dev.name || '').split(' ').map(n => n[0]).filter(Boolean).join('').substring(0, 2).toUpperCase() || 'DV';
      const avatarBg = typeof getAvatarGradient === 'function' ? getAvatarGradient(dev.name) : 'var(--accent)';
      return `<span class="project-dev-badge"><span class="project-dev-badge-avatar" style="background:${avatarBg}">${initials}</span><span class="project-dev-badge-name">${escapeHtml(dev.name)}</span></span>`;
    }).filter(Boolean).join('');

    // Resolve Jira issue info & browse URL for a ticket key
    const findJiraMeta = (key) => {
      const upper = String(key || '').toUpperCase();
      if (state.jiraSync && upper) {
        for (const rec of state.jiraSync) {
          const iss = (rec.issues || []).find(i => i.key && i.key.toUpperCase() === upper);
          if (iss) return iss;
        }
      }
      const linkedProj = relProjects.find(p => p.jira && p.jira.site);
      if (linkedProj && upper) return { key: upper, url: `${linkedProj.jira.site.replace(/\/+$/, '')}/browse/${upper}` };
      return null;
    };

    // Render work items as interactive ticket pills when it is a list of tickets, else clean text with clickable keys
    const renderWorkItemsContent = (rawStr) => {
      const raw = String(rawStr || '').trim();
      if (!raw) return { html: '<span class="no-desc">No work items linked</span>', count: 0 };

      const segments = raw.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean);
      const parsedTokens = [];
      let lastPrefix = '';
      let isPureTicketList = segments.length > 0;

      for (const seg of segments) {
        const km = seg.match(/^([A-Z][A-Z0-9_]+)\s*-\s*(\d+)$/i);
        if (km) {
          lastPrefix = km[1].toUpperCase();
          parsedTokens.push({ label: `${lastPrefix}-${km[2]}`, key: `${lastPrefix}-${km[2]}` });
        } else if (lastPrefix && /^\d+$/.test(seg)) {
          const full = `${lastPrefix}-${seg}`;
          parsedTokens.push({ label: full, key: full });
        } else if (/^https?:\/\//i.test(seg) || seg.length <= 28) {
          const innerKey = seg.match(/\b([A-Z][A-Z0-9_]+-\d+)\b/i);
          if (innerKey) lastPrefix = innerKey[1].split('-')[0].toUpperCase();
          else lastPrefix = '';
          parsedTokens.push({ label: seg, key: innerKey ? innerKey[1].toUpperCase() : '', url: /^https?:\/\//i.test(seg) ? seg : '' });
        } else {
          isPureTicketList = false;
          break;
        }
      }

      if (isPureTicketList && parsedTokens.length) {
        const chips = parsedTokens.map(tk => {
          const iss = tk.key ? findJiraMeta(tk.key) : null;
          const href = tk.url || (iss && iss.url) || '';
          const tip = iss && iss.summary ? `${tk.label}: ${iss.summary}${iss.status ? ` (${iss.status})` : ''}` : tk.label;
          if (href) {
            return `<a class="rdm-ticket-chip link" href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(tip)}">
              <span>${escapeHtml(tk.label)}</span>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/></svg>
            </a>`;
          }
          return `<span class="rdm-ticket-chip" title="${escapeHtml(tip)}">${escapeHtml(tk.label)}</span>`;
        }).join('');
        return { html: `<div class="rdm-tickets-wrap">${chips}</div>`, count: parsedTokens.length };
      }

      // Mixed/prose workItems: escape and highlight embedded Jira keys
      const escaped = escapeHtml(raw).replace(/\b([A-Z][A-Z0-9_]+-\d+)\b/g, (m) => {
        const iss = findJiraMeta(m);
        if (iss && iss.url) {
          const tip = iss.summary ? `${m}: ${iss.summary}` : m;
          return `<a class="rdm-inline-key" href="${escapeHtml(iss.url)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(tip)}">${m}</a>`;
        }
        return `<span class="rdm-inline-key">${m}</span>`;
      });
      return { html: `<div class="rdm-work-prose">${escaped}</div>`, count: 0 };
    };

    const formatInlineMd = (txt) => {
      let s = escapeHtml(txt);
      s = s.replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);
      s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
      s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
      return s;
    };

    const formatReleaseNotesHtml = (notes) => {
      const lines = String(notes || '').replace(/\r\n/g, '\n').split('\n');
      const out = [];
      for (const rawLine of lines) {
        const line = rawLine.trimEnd();
        const trimmed = line.trim();
        if (!trimmed) {
          out.push('<div class="rdm-notes-gap"></div>');
          continue;
        }
        if (/^[-=]{3,}$/.test(trimmed)) {
          out.push('<hr class="rdm-notes-hr" />');
          continue;
        }
        const headingMatch = trimmed.match(/^#{1,6}\s+(.*)$/);
        if (headingMatch) {
          out.push(`<div class="rdm-notes-h">${formatInlineMd(headingMatch[1])}</div>`);
          continue;
        }
        const indent = (line.match(/^(\s*)/) || ['', ''])[1].length;
        const bulletMatch = trimmed.match(/^(?:[*•]|-(?!-))\s+(.*)$/);
        if (bulletMatch) {
          const sub = indent >= 2 ? ' sub' : '';
          out.push(`<div class="rdm-notes-li${sub}"><span class="rdm-notes-dot">•</span><span>${formatInlineMd(bulletMatch[1])}</span></div>`);
          continue;
        }
        const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        if (numMatch) {
          out.push(`<div class="rdm-notes-num"><span class="rdm-notes-idx">${escapeHtml(numMatch[1])}</span><span>${formatInlineMd(numMatch[2])}</span></div>`);
          continue;
        }
        if (/^Subject:\s*/i.test(trimmed)) {
          out.push(`<div class="rdm-notes-subject">${formatInlineMd(trimmed)}</div>`);
          continue;
        }
        out.push(`<p class="rdm-notes-p">${formatInlineMd(trimmed)}</p>`);
      }
      return out.join('');
    };

    const linkedRps = (state.releasePoints || []).filter(rp =>
      (typeof releasesForPoint === 'function' ? releasesForPoint(rp, state.releases).some(r => r.id === release.id) : rp.releaseId === release.id)
    );
    const rpSectionHtml = linkedRps.length ? `
      <div class="rdm-section">
        <div class="rdm-section-head">
          <span class="detail-meta-label">Linked Release Points <span class="rdm-count">${linkedRps.length}</span></span>
        </div>
        <div class="rdm-rp-list">
          ${linkedRps.map(rp => {
            const items = rp.checklistItems || [];
            const done = items.filter(i => i.done).length;
            const total = items.length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            const isDone = !!rp.isCompleted || (total > 0 && done === total);
            return `
              <button type="button" class="rdm-rp-card ${isDone ? 'done' : ''}" data-rdm="open-rp" data-id="${escapeHtml(rp.id)}" title="Open in Release Points">
                <div class="rdm-rp-main">
                  <span class="rdm-rp-title">${escapeHtml(rp.title)}</span>
                  <span class="rdm-rp-bar"><span style="width:${pct}%"></span></span>
                </div>
                <span class="rdm-rp-stat">${done}/${total} checks</span>
                <svg class="rdm-rp-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
              </button>`;
          }).join('')}
        </div>
      </div>` : '';

    const workItemsRendered = renderWorkItemsContent(release.workItems);
    const workItemCount = workItemsRendered.count;

    bodyEl.innerHTML = `
      <div class="rdm-wrap">
        <div class="rdm-hero">
          <div class="detail-header-section" style="gap:6px;flex-wrap:wrap;">
            <span class="detail-badge release-status ${statusClass}">${escapeHtml(release.status || 'Draft')}</span>
            ${relProjNames.map(n => `<span class="detail-project-tag">${escapeHtml(n)}</span>`).join('')}
            ${relVersions.map(v => `<span class="detail-version-tag">${escapeHtml(v)}</span>`).join('')}
          </div>
          <h3 class="rdm-title">${escapeHtml(release.name)}</h3>
        </div>

        <div class="rdm-meta-grid">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Release Manager</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              <span>${escapeHtml(release.managerName || '–')}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">${release.status === 'Released' ? 'Release Date' : 'Target Date'}</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
              <span>${release.releaseDate ? fmtDate(release.releaseDate) : '–'}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Created</span>
            <div class="detail-meta-value">${fmtDate(release.createdAt)}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Last Updated</span>
            <div class="detail-meta-value">${timeAgo(release.updatedAt || release.createdAt)}</div>
          </div>
          <div class="detail-meta-item rdm-meta-full">
            <span class="detail-meta-label">Developers Involved</span>
            <div class="detail-meta-value" style="flex-wrap:wrap;gap:6px;margin-top:2px;">${devsList || '<span style="color:var(--text-muted);font-style:italic">None linked</span>'}</div>
          </div>
        </div>

        <div class="rdm-section">
          <div class="rdm-section-head">
            <span class="detail-meta-label">Work Items ${workItemCount > 1 ? `<span class="rdm-count">${workItemCount}</span>` : ''}</span>
            ${(release.workItems || '').trim() ? `<button type="button" class="btn-ghost rdm-mini-btn" data-rdm="copy-workitems" title="Copy work items list"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>Copy</button>` : ''}
          </div>
          <div class="rdm-card">${workItemsRendered.html}</div>
        </div>

        ${rpSectionHtml}

        <div class="rdm-section">
          <div class="rdm-section-head">
            <span class="detail-meta-label">Description</span>
          </div>
          <div class="rdm-card rdm-desc">${release.description ? formatFullDescription(escapeHtml(release.description)) : '<span class="no-desc">No description provided.</span>'}</div>
        </div>

        ${release.notes ? `
          <div class="rdm-section">
            <div class="rdm-section-head">
              <span class="detail-meta-label">Release Notes</span>
              <div class="rdm-notes-actions">
                <button type="button" class="btn-ghost rdm-mini-btn" data-rdm="toggle-notes-mode" title="Switch between formatted view and raw text">Raw text</button>
                <button type="button" class="btn-ghost rdm-mini-btn" data-rdm="copy-notes" title="Copy release notes for email"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>Copy Notes</button>
              </div>
            </div>
            <div class="rdm-notes-box" id="rdmNotesFormatted">${formatReleaseNotesHtml(release.notes)}</div>
            <pre class="rdm-notes-raw" id="rdmNotesRaw" style="display:none;">${escapeHtml(release.notes)}</pre>
          </div>
        ` : ''}
      </div>
    `;

    bodyEl.onclick = (e) => {
      const btn = e.target.closest('[data-rdm]');
      if (!btn || activeDetailType !== 'release' || activeDetailId !== release.id) return;
      const act = btn.dataset.rdm;
      if (act === 'copy-workitems') {
        navigator.clipboard.writeText(release.workItems || '').then(() => showToast('Work items copied to clipboard!'), () => showToast('Could not copy', 'error'));
      } else if (act === 'copy-notes') {
        if (typeof copyReleaseNotesToClipboard === 'function') copyReleaseNotesToClipboard(release.id);
        else navigator.clipboard.writeText(release.notes || '').then(() => showToast('Release notes copied to clipboard!'));
      } else if (act === 'toggle-notes-mode') {
        const fmt = document.getElementById('rdmNotesFormatted');
        const rawEl = document.getElementById('rdmNotesRaw');
        if (!fmt || !rawEl) return;
        const showRaw = rawEl.style.display === 'none';
        fmt.style.display = showRaw ? 'none' : '';
        rawEl.style.display = showRaw ? '' : 'none';
        btn.textContent = showRaw ? 'Formatted' : 'Raw text';
      } else if (act === 'open-rp') {
        const rpId = btn.dataset.id;
        closeModals();
        if (typeof openReleasePointOnPage === 'function') {
          openReleasePointOnPage(rpId);
        } else {
          if (!state.rpExpanded) state.rpExpanded = new Set();
          state.rpExpanded.add(rpId);
          setView('release-points');
        }
      }
    };
  } else if (type === 'testcase') {
    const tc = state.testCases.find(t => t.id === id);
    if (!tc) return;

    titleEl.textContent = 'Test Case Details';
    const proj = tc.projectId ? state.projects.find(p => p.id === tc.projectId) : null;
    const projectName = proj ? proj.name : '';
    const mod = tc.moduleId ? state.modules.find(m => m.id === tc.moduleId) : null;
    const moduleName = mod ? mod.name : '—';
    const statusClass = tc.status.toLowerCase();
    const priorityClass = tc.priority.toLowerCase();

    bodyEl.innerHTML = `
      <div class="detail-container">
        <div class="detail-header-section" style="gap:6px; display:flex; align-items:center;">
          <span class="detail-version-tag" style="font-family:var(--font-mono); font-weight:bold;">${tc.id}</span>
          <span class="testcase-status-pill ${statusClass}" style="border:1px solid transparent; font-size:10px; font-weight:600; padding:2px 7px; border-radius:100px; text-transform:uppercase; letter-spacing:0.3px;">${tc.status}</span>
          <span class="testcase-priority-tag ${priorityClass}" style="font-size:10px; font-weight:500; padding:2px 7px; border-radius:4px;">${tc.priority} Priority</span>
          <span class="detail-project-tag" style="background:var(--surface-2); border:1px solid var(--border); font-size:11.5px; padding:2px 8px; border-radius:4px; color:var(--text-secondary);">${projectName}</span>
        </div>

        <div style="margin-top: 12px;">
          <span class="detail-meta-label">Test Scenario</span>
          <h3 class="detail-title" style="margin-top: 4px; font-size: 16px; line-height: 1.45; font-weight:600;">${tc.scenario || tc.title || '—'}</h3>
        </div>

        ${tc.simplifiedScenario ? `
        <div style="margin-top: 8px;">
          <span class="detail-meta-label">Simplified Test Scenario</span>
          <div style="font-size: 13px; font-weight: 500; color: var(--text-secondary); margin-top: 2px;">${tc.simplifiedScenario}</div>
        </div>
        ` : ''}

        <div class="detail-meta-grid" style="grid-template-columns: repeat(2, 1fr); gap: 12px; margin-top: 16px;">
          <div class="detail-meta-item">
            <span class="detail-meta-label">Module</span>
            <div class="detail-meta-value">${moduleName}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Test Type</span>
            <div class="detail-meta-value">${tc.type || 'Manual'}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Severity</span>
            <div class="detail-meta-value">${tc.severity || 'S3 - Major'}</div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Tested By</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon" style="width:13px; height:13px;"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
              <span>${tc.assignee || 'Unassigned'}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Execution Date</span>
            <div class="detail-meta-value">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="meta-icon" style="width:13px; height:13px;"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              <span>${tc.executionDate ? fmtDate(tc.executionDate) : 'Not Executed'}</span>
            </div>
          </div>
          <div class="detail-meta-item">
            <span class="detail-meta-label">Defect ID</span>
            <div class="detail-meta-value">
              ${tc.defectId ? `
                <span class="testcase-status-pill failed" style="font-size:10px; font-weight:600; padding:2px 7px; border-radius:4px; text-transform:uppercase;">${tc.defectId}</span>
              ` : '<span style="color:var(--text-muted); font-style:italic;">None</span>'}
            </div>
          </div>
        </div>

        ${tc.description ? `
        <div class="detail-desc-section" style="margin-top: 16px;">
          <span class="detail-meta-label">Description / Preconditions</span>
          <div class="detail-desc-content" style="white-space: pre-wrap;">${formatFullDescription(tc.description)}</div>
        </div>
        ` : ''}

        <div class="detail-desc-section" style="margin-top: 16px;">
          <span class="detail-meta-label">Test Steps</span>
          <div class="detail-desc-content" style="white-space: pre-wrap; font-family: var(--font); background: var(--surface-2); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); font-size: 12.5px; color: var(--text-secondary); line-height: 1.5; margin-top:4px;">${tc.steps || 'No steps provided.'}</div>
        </div>

        <div class="detail-desc-section" style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 16px;">
          <div>
            <span class="detail-meta-label">Expected Result</span>
            <div class="detail-desc-content" style="white-space: pre-wrap; font-family: var(--font); background: var(--accent-light); padding: 10px; border-radius: var(--radius-sm); border: 1px solid rgba(45,106,79,0.15); font-size: 12.5px; color: var(--accent); line-height: 1.5; margin-top: 4px;">${tc.expected || 'No expected result.'}</div>
          </div>
          <div>
            <span class="detail-meta-label">Actual Result</span>
            <div class="detail-desc-content" style="white-space: pre-wrap; font-family: var(--font); background: var(--surface-2); padding: 10px; border-radius: var(--radius-sm); border: 1px solid var(--border); font-size: 12.5px; color: var(--text-secondary); line-height: 1.5; margin-top: 4px;">${tc.actual || '<span style="color:var(--text-muted); font-style:italic;">Not executed / No actual result.</span>'}</div>
          </div>
        </div>

        ${tc.comments ? `
        <div class="detail-desc-section" style="margin-top: 16px;">
          <span class="detail-meta-label">Comments / Run Notes</span>
          <div class="detail-desc-content" style="white-space: pre-wrap; font-size: 12.5px; color: var(--text-secondary); background: #fff8e1; border: 1px solid #ffe082; padding: 10px; border-radius: var(--radius-sm); margin-top:4px;">${tc.comments}</div>
        </div>
        ` : ''}

        <div class="detail-desc-section" style="border-top:1px solid var(--border); padding-top:12px; margin-top:16px; display:flex; justify-content:space-between; font-size:11px; color:var(--text-muted);">
          <span>Created: ${fmtDate(tc.createdAt)}</span>
          <span>Last Updated: ${timeAgo(tc.updatedAt || tc.createdAt)}</span>
        </div>
      </div>
    `;
  }

  showModal('detailModal');
};

// ─── Search ──────────────────────────────────────────────
const handleSearch = (q) => {
  state.searchQuery = q.toLowerCase();
  if (state.view !== 'projects' && state.view !== 'tasks') {
    if (q) {
      // Auto switch to a view with results
      const hasProjects = state.projects.some(p =>
        p.name.toLowerCase().includes(state.searchQuery));
      setView(hasProjects ? 'projects' : 'tasks');
      return;
    }
  }
  render();
};
