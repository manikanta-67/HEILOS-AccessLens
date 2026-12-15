import { loadWorkspace, saveWorkspace } from './local-store.js';

type Severity = 1 | 2 | 3 | 4 | 5;
type IssueStatus = 'open' | 'in-progress' | 'planned' | 'resolved';
type TaskStatus = 'not-started' | 'in-progress' | 'completed';
type Page = 'dashboard' | 'organisations' | 'buildings' | 'audits' | 'planning' | 'budget' | 'analytics' | 'reports' | 'data' | 'settings' | 'about';

interface Organisation { id: string; name: string; sector: string; location: string; notes: string; }
interface Building { id: string; organisationId: string; name: string; address: string; type: string; notes: string; }
interface Floor { id: string; buildingId: string; name: string; level: string; rooms: string; planDataUrl: string; markers: { id: string; observationId: string; x: number; y: number }[]; }
interface Observation {
  id: string; organisationId: string; buildingId: string; floorId: string; title: string; description: string;
  category: string; location: string; impact: Severity; peopleAffected: Severity; frequency: Severity; urgency: Severity;
  alternatives: Severity; effort: Severity; costBand: Severity; estimatedCost: number; observedOn: string;
  suggestion: string; assumptionNotes: string; status: IssueStatus; photoDataUrl?: string;
}
interface Task { id: string; organisationId: string; observationId: string; title: string; owner: string; dueDate: string; estimatedCost: number; status: TaskStatus; dependencies: string; completionNote: string; }
interface HistoryEntry { id: string; date: string; action: string; detail: string; }
interface Weights { impact: number; peopleAffected: number; frequency: number; urgency: number; alternativesGap: number; effortEase: number; affordability: number; }
interface AppState {
  schemaVersion: number; workspaceName: string; organisations: Organisation[]; selectedOrganisationId: string;
  buildings: Building[]; floors: Floor[]; observations: Observation[]; tasks: Task[];
  weights: Weights; budgetLimit: number; categories: string[]; history: HistoryEntry[]; demoWorkspace: boolean;
}
interface ScoreFactor { name: string; value: number; weight: number; contribution: number; }
interface PriorityResult { score: number; label: string; factors: ScoreFactor[]; explanation: string; }

const DEFAULT_WEIGHTS: Weights = { impact: 25, peopleAffected: 20, frequency: 15, urgency: 20, alternativesGap: 10, effortEase: 5, affordability: 5 };
const DEFAULT_CATEGORIES = ['Entrance accessibility', 'Ramp accessibility', 'Door accessibility', 'Lift availability', 'Accessible toilet', 'Corridor accessibility', 'Signage & wayfinding', 'Tactile guidance', 'Seating & rest areas', 'Lighting & visibility', 'Emergency information', 'Digital information'];
const pageTitles: Record<Page, string> = {
  dashboard: 'Overview', organisations: 'Organisations', buildings: 'Buildings & floors', audits: 'Audits & issues',
  planning: 'Improvement plan', budget: 'Budget planner', analytics: 'Analytics', reports: 'Reports', data: 'Data & privacy', settings: 'Settings', about: 'About AccessLens'
};
const root = document.querySelector<HTMLElement>('#page-content')!;
const pageHeading = document.querySelector<HTMLElement>('#page-heading')!;
const orgSwitcher = document.querySelector<HTMLSelectElement>('#organisation-switcher')!;
const searchInput = document.querySelector<HTMLInputElement>('#global-search')!;
const noticeRegion = document.querySelector<HTMLElement>('#app-notice')!;
const confirmDialog = document.querySelector<HTMLDialogElement>('#confirm-dialog')!;
const confirmTitle = document.querySelector<HTMLElement>('#confirm-title')!;
const confirmMessage = document.querySelector<HTMLElement>('#confirm-message')!;
let state: AppState = freshState();
let currentPage: Page = 'dashboard';
let selectedFloorId = '';
let placeMarkerMode = false;
let pendingMarkerIssueId = '';
let editingObservationId = '';
let editingTaskId = '';
let searchTerm = '';
let noticeTimer = 0;

function freshState(): AppState {
  return {
    schemaVersion: 1, workspaceName: 'AccessLens local workspace', organisations: [], selectedOrganisationId: '',
    buildings: [], floors: [], observations: [], tasks: [], weights: { ...DEFAULT_WEIGHTS }, budgetLimit: 500000,
    categories: [...DEFAULT_CATEGORIES], history: [], demoWorkspace: false
  };
}
function makeId(prefix: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `${prefix}-${uuid ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`}`;
}
function esc(value: unknown): string {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}
function money(value: number): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number.isFinite(value) ? value : 0);
}
function dateLabel(value: string): string {
  if (!value) return 'Not set';
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
function activeOrganisation(): Organisation | undefined {
  return state.organisations.find(item => item.id === state.selectedOrganisationId) ?? state.organisations[0];
}
function activeOrganisationId(): string { return activeOrganisation()?.id ?? ''; }
function belongsToActive<T extends { organisationId: string }>(item: T): boolean { return item.organisationId === activeOrganisationId(); }
function activeBuildings(): Building[] { return state.buildings.filter(item => item.organisationId === activeOrganisationId()); }
function activeObservations(): Observation[] { return state.observations.filter(belongsToActive); }
function activeTasks(): Task[] { return state.tasks.filter(belongsToActive); }
function buildingName(id: string): string { return state.buildings.find(item => item.id === id)?.name ?? 'Unknown building'; }
function floorName(id: string): string { return state.floors.find(item => item.id === id)?.name ?? 'Unknown floor'; }
function observationTitle(id: string): string { return state.observations.find(item => item.id === id)?.title ?? 'Unlinked issue'; }
function currentDate(): string { return new Date().toISOString().slice(0, 10); }

function calculatePriority(observation: Pick<Observation, 'impact' | 'peopleAffected' | 'frequency' | 'urgency' | 'alternatives' | 'effort' | 'costBand'>): PriorityResult {
  const factors: ScoreFactor[] = [
    { name: 'Accessibility impact', value: observation.impact, weight: state.weights.impact, contribution: 0 },
    { name: 'People potentially affected', value: observation.peopleAffected, weight: state.weights.peopleAffected, contribution: 0 },
    { name: 'Barrier frequency', value: observation.frequency, weight: state.weights.frequency, contribution: 0 },
    { name: 'Urgency', value: observation.urgency, weight: state.weights.urgency, contribution: 0 },
    { name: 'Lack of alternatives', value: 6 - observation.alternatives, weight: state.weights.alternativesGap, contribution: 0 },
    { name: 'Remediation feasibility', value: 6 - observation.effort, weight: state.weights.effortEase, contribution: 0 },
    { name: 'Cost accessibility', value: 6 - observation.costBand, weight: state.weights.affordability, contribution: 0 }
  ];
  const totalWeight = factors.reduce((sum, factor) => sum + Math.max(0, factor.weight), 0) || 1;
  let weightedTotal = 0;
  for (const factor of factors) {
    factor.contribution = factor.value * Math.max(0, factor.weight) / totalWeight * 20;
    weightedTotal += factor.contribution;
  }
  const score = Math.round(weightedTotal * 10) / 10;
  const label = score >= 80 ? 'Critical' : score >= 65 ? 'High' : score >= 45 ? 'Moderate' : 'Low';
  const strongest = [...factors].sort((a, b) => b.contribution - a.contribution).slice(0, 2).map(item => item.name.toLowerCase());
  return { score, label, factors, explanation: `The strongest contributors are ${strongest.join(' and ')}. The score is a weighted planning aid based on entered ratings, not a professional assessment.` };
}
function priorityPill(label: string): string {
  const cls = label === 'Critical' ? 'critical' : label === 'High' ? 'high' : label === 'Moderate' ? 'moderate' : 'low';
  return `<span class="pill pill-${cls}">${esc(label)}</span>`;
}
function statusPill(status: string): string {
  const labels: Record<string, string> = { open: 'Open', 'in-progress': 'In progress', planned: 'Planned', resolved: 'Resolved', 'not-started': 'Not started', completed: 'Completed' };
  return `<span class="pill pill-neutral">${esc(labels[status] ?? status)}</span>`;
}
function pageHeader(title: string, subtitle: string, action = ''): string {
  return `<div class="page-heading"><div><div class="eyebrow">HEILOS.TECH · ACCESSIBILITY INTELLIGENCE</div><h1>${esc(title)}</h1><p class="page-subtitle">${esc(subtitle)}</p></div>${action}</div>`;
}
function emptyState(title: string, body: string, action = ''): string {
  return `<div class="empty-state"><div class="empty-symbol" aria-hidden="true">◇</div><h3>${esc(title)}</h3><p>${esc(body)}</p>${action}</div>`;
}
function tableEmpty(message: string, columns: number): string { return `<tr><td colspan="${columns}" class="text-muted">${esc(message)}</td></tr>`; }
function logChange(action: string, detail: string): void {
  state.history.unshift({ id: makeId('log'), date: new Date().toISOString(), action, detail });
  state.history = state.history.slice(0, 250);
}
async function persist(): Promise<void> {
  try { await saveWorkspace(state); }
  catch (error) { notify(error instanceof Error ? error.message : 'Could not save locally.', true); }
}
function notify(message: string, error = false): void {
  const toast = document.createElement('div');
  toast.className = `toast${error ? ' error' : ''}`;
  toast.textContent = message;
  noticeRegion.append(toast);
  window.clearTimeout(noticeTimer);
  noticeTimer = window.setTimeout(() => toast.remove(), 4200);
}
function showConfirm(title: string, message: string): Promise<boolean> {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmDialog.showModal();
  return new Promise(resolve => {
    confirmDialog.addEventListener('close', () => resolve(confirmDialog.returnValue === 'confirm'), { once: true });
  });
}
function renderSwitcher(): void {
  orgSwitcher.innerHTML = state.organisations.length
    ? state.organisations.map(org => `<option value="${esc(org.id)}" ${org.id === activeOrganisationId() ? 'selected' : ''}>${esc(org.name)}</option>`).join('')
    : '<option value="">No organisation yet</option>';
  orgSwitcher.disabled = state.organisations.length === 0;
}
function render(): void {
  renderSwitcher();
  pageHeading.textContent = pageTitles[currentPage] ?? 'About AccessLens';
  document.querySelectorAll<HTMLButtonElement>('.nav-item').forEach(button => button.classList.toggle('is-active', button.dataset.page === currentPage));
  const views: Record<Page, () => string> = {
    dashboard: renderDashboard, organisations: renderOrganisations, buildings: renderBuildings, audits: renderAudits,
    planning: renderPlanning, budget: renderBudget, analytics: renderAnalytics, reports: renderReports,
    data: renderData, settings: renderSettings, about: renderAbout
  };
  root.innerHTML = views[currentPage]();
  root.setAttribute('aria-busy', 'false');
  filterSearchResults();
}
function renderDashboard(): string {
  const org = activeOrganisation();
  if (!org) {
    return pageHeader('Make access visible.', 'A private, offline-first workspace for recording barriers and planning practical improvements.') +
      `<div class="panel">${emptyState('Start with an organisation', 'Create a local workspace for a school, clinic, library, office or public facility. Your records remain in this browser.', '<button class="button button-primary" data-page="organisations">Create organisation</button>')}<div class="callout info">AccessLens is an assessment and planning assistant. It does not certify legal compliance, building safety or accessibility.</div><div class="section-gap"><button class="button button-secondary" data-action="load-demo">Explore a separate demo workspace</button></div></div>`;
  }
  const observations = activeObservations();
  const tasks = activeTasks();
  const critical = observations.filter(item => calculatePriority(item).label === 'Critical').length;
  const open = observations.filter(item => item.status !== 'resolved').length;
  const complete = tasks.filter(item => item.status === 'completed').length;
  const highRows = observations.filter(item => item.status !== 'resolved').sort((a, b) => calculatePriority(b).score - calculatePriority(a).score).slice(0, 5);
  const totalEstimate = tasks.reduce((sum, task) => sum + task.estimatedCost, 0);
  const budgetPercent = state.budgetLimit > 0 ? Math.min(100, totalEstimate / state.budgetLimit * 100) : 0;
  const metrics = [
    ['Recorded barriers', observations.length, `${state.buildings.filter(b => b.organisationId === org.id).length} buildings`, '◎'],
    ['Open issues', open, `${observations.length ? Math.round(open / observations.length * 100) : 0}% of recorded issues`, '◷'],
    ['Critical priority', critical, 'Based on current scoring weights', '⚑'],
    ['Completed actions', complete, `${tasks.length} improvement tasks total`, '✓']
  ];
  return pageHeader(`Good ${greeting()}, ${esc(org.name)}.`, 'A live view of the observations and improvement records in this local workspace.', '<button class="button button-primary" data-page="audits">＋ Record an issue</button>') +
    `<div class="grid metric-grid">${metrics.map((m, i) => `<div class="metric-card"><div class="metric-top"><span>${m[0]}</span><span class="metric-icon" aria-hidden="true">${m[3]}</span></div><strong class="metric-value">${m[1]}</strong><span class="metric-note">${m[2]}</span></div>`).join('')}</div>
    <div class="grid panel-grid"><section class="panel"><div class="panel-header"><div><h2>Priority attention</h2><p>Highest-scoring unresolved observations</p></div><button class="button button-quiet button-small" data-page="audits">View all</button></div>
    ${highRows.length ? `<div class="table-wrap"><table><thead><tr><th>Observation</th><th>Location</th><th>Priority</th><th>Score</th></tr></thead><tbody>${highRows.map(item => { const score = calculatePriority(item); return `<tr data-search-text="${esc(`${item.title} ${item.category} ${item.location}`.toLowerCase())}"><td><div class="td-title">${esc(item.title)}</div><div class="td-sub">${esc(item.category)}</div></td><td>${esc(buildingName(item.buildingId))}<div class="td-sub">${esc(item.location || floorName(item.floorId))}</div></td><td>${priorityPill(score.label)}</td><td class="priority-score">${score.score.toFixed(1)}</td></tr>`; }).join('')}</tbody></table></div>` : emptyState('No issues recorded yet', 'Record an observation to start building a useful priority picture.', '<button class="button button-primary" data-page="audits">Create first observation</button>')}</section>
    <section class="panel"><div class="panel-header"><div><h2>Improvement budget</h2><p>Current task estimates against the workspace limit</p></div></div><strong class="metric-value">${money(totalEstimate)}</strong><div class="progress-track"><span style="width:${budgetPercent.toFixed(1)}%"></span></div><p class="text-muted text-small">Planning limit: ${money(state.budgetLimit)} · ${budgetPercent.toFixed(0)}% allocated</p><div class="section-gap"><button class="button button-secondary" data-page="budget">Review budget plan</button></div><div class="callout info section-gap">Estimates are planning inputs, not approved quotations or confirmed expenses.</div></section></div>
    <div class="grid panel-grid section-gap"><section class="panel"><div class="panel-header"><div><h2>Barrier categories</h2><p>Distribution of currently recorded observations</p></div></div>${renderCategoryChart(observations)}</section><section class="panel"><div class="panel-header"><div><h2>Recent activity</h2><p>Local workspace change history</p></div></div>${renderRecentActivity()}</section></div>`;
}
function greeting(): string { const hour = new Date().getHours(); return hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'; }
function renderCategoryChart(observations: Observation[]): string {
  if (!observations.length) return `<p class="text-muted text-small">No category data yet. Charts will populate from your own observations.</p>`;
  const counts = new Map<string, number>();
  observations.forEach(item => counts.set(item.category, (counts.get(item.category) ?? 0) + 1));
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...rows.map(item => item[1]));
  return `<div class="chart-list">${rows.slice(0, 7).map(([name, count]) => `<div class="chart-row"><span>${esc(name)}</span><div class="chart-track"><div class="chart-fill" style="width:${count / max * 100}%"></div></div><strong>${count}</strong></div>`).join('')}</div>`;
}
function renderRecentActivity(): string {
  if (!state.history.length) return '<p class="text-muted text-small">Workspace activity will appear here when records are created or updated.</p>';
  return `<div class="list-stack">${state.history.slice(0, 5).map(item => `<div class="settings-row"><div><strong class="text-small">${esc(item.action)}</strong><div class="text-muted text-small">${esc(item.detail)}</div></div><span class="text-muted text-small">${new Date(item.date).toLocaleDateString('en-IN')}</span></div>`).join('')}</div>`;
}
function renderOrganisations(): string {
  const action = '<button class="button button-primary" data-action="toggle-form" data-form="organisation-form">＋ New organisation</button>';
  return pageHeader('Organisation directory', 'Keep audit work grouped by the organisation responsible for each facility.', action) +
    `<section id="organisation-form" class="inline-form" hidden><h3>Create an organisation</h3><form data-form-type="organisation"><input type="hidden" name="id" value=""><div class="form-grid"><div class="field"><label for="org-name">Organisation name *</label><input id="org-name" name="name" required maxlength="100" placeholder="e.g. Central Public Library"></div><div class="field"><label for="org-sector">Sector</label><select id="org-sector" name="sector"><option>Education</option><option>Healthcare</option><option>Public services</option><option>Community</option><option>Office</option><option>Other</option></select></div><div class="field full"><label for="org-location">Location</label><input id="org-location" name="location" maxlength="160" placeholder="City or campus"></div><div class="field full"><label for="org-notes">Notes</label><textarea id="org-notes" name="notes" maxlength="1000"></textarea></div></div><div class="form-actions"><button class="button button-primary">Save organisation</button><button class="button button-quiet" type="button" data-action="toggle-form" data-form="organisation-form">Cancel</button></div></form></section>
    <section class="panel"><div class="panel-header"><div><h2>Organisations</h2><p>${state.organisations.length} local workspace record(s)</p></div></div>${state.organisations.length ? `<div class="table-wrap"><table><thead><tr><th>Organisation</th><th>Sector</th><th>Location</th><th>Buildings</th><th>Actions</th></tr></thead><tbody>${state.organisations.map(org => `<tr data-search-text="${esc(`${org.name} ${org.sector} ${org.location}`.toLowerCase())}"><td><div class="td-title">${esc(org.name)}</div><div class="td-sub">${org.id === activeOrganisationId() ? 'Current workspace' : 'Organisation'}</div></td><td>${esc(org.sector)}</td><td>${esc(org.location || '—')}</td><td>${state.buildings.filter(b => b.organisationId === org.id).length}</td><td><button class="button button-quiet button-small" data-action="select-org" data-id="${esc(org.id)}">Open</button> <button class="button button-quiet button-small" data-action="edit-org" data-id="${esc(org.id)}">Edit</button> <button class="button button-quiet button-small" data-action="delete-org" data-id="${esc(org.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : emptyState('No organisations yet', 'Create an organisation to group buildings, observations and improvement plans.', '<button class="button button-primary" data-action="toggle-form" data-form="organisation-form">Create organisation</button>')}</section>`;
}
function renderBuildings(): string {
  const buildings = activeBuildings();
  const floors = state.floors.filter(item => buildings.some(building => building.id === item.buildingId));
  const selectedFloor = floors.find(item => item.id === selectedFloorId) ?? floors[0];
  if (selectedFloor) selectedFloorId = selectedFloor.id;
  const buildingForm = `<section id="building-form" class="inline-form" hidden><h3>Add a building</h3><form data-form-type="building"><input type="hidden" name="id" value=""><div class="form-grid"><div class="field"><label for="building-name">Building name *</label><input id="building-name" name="name" required maxlength="100"></div><div class="field"><label for="building-type">Facility type</label><select id="building-type" name="type"><option>Educational institution</option><option>Hospital / clinic</option><option>Library</option><option>Office</option><option>Community facility</option><option>Public building</option><option>Other</option></select></div><div class="field full"><label for="building-address">Address / site</label><input id="building-address" name="address" maxlength="200"></div><div class="field full"><label for="building-notes">Notes</label><textarea id="building-notes" name="notes" maxlength="1000"></textarea></div></div><div class="form-actions"><button class="button button-primary">Save building</button><button class="button button-quiet" type="button" data-action="toggle-form" data-form="building-form">Cancel</button></div></form></section>`;
  const floorForm = `<section id="floor-form" class="inline-form" hidden><h3>Add a floor or zone</h3><form data-form-type="floor"><input type="hidden" name="id" value=""><div class="form-grid"><div class="field"><label for="floor-building">Building *</label><select id="floor-building" name="buildingId" required>${buildings.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('')}</select></div><div class="field"><label for="floor-name">Floor / zone name *</label><input id="floor-name" name="name" required maxlength="80" placeholder="Ground floor"></div><div class="field"><label for="floor-level">Level reference</label><input id="floor-level" name="level" maxlength="30" placeholder="G, 1, B1"></div><div class="field"><label for="floor-rooms">Rooms / zones</label><input id="floor-rooms" name="rooms" maxlength="300" placeholder="Reception, corridor, room 101"></div></div><div class="form-actions"><button class="button button-primary">Save floor</button><button class="button button-quiet" type="button" data-action="toggle-form" data-form="floor-form">Cancel</button></div></form></section>`;
  const action = `<div class="toolbar-group"><button class="button button-secondary" data-action="toggle-form" data-form="floor-form" ${buildings.length ? '' : 'disabled'}>＋ Add floor</button><button class="button button-primary" data-action="toggle-form" data-form="building-form">＋ Add building</button></div>`;
  const floorPanel = selectedFloor ? `<div class="panel"><div class="panel-header"><div><h2>${esc(buildingName(selectedFloor.buildingId))} · ${esc(selectedFloor.name)}</h2><p>${esc(selectedFloor.level || 'Level not specified')} · ${esc(selectedFloor.rooms || 'No room list supplied')}</p></div><div class="toolbar-group"><button class="button button-quiet button-small" data-action="edit-floor" data-id="${esc(selectedFloor.id)}">Edit floor</button><button class="button button-quiet button-small" data-action="delete-floor" data-id="${esc(selectedFloor.id)}">Delete floor</button></div></div>
    <div class="field"><label for="floor-plan-upload">Import a local floor-plan image (PNG, JPEG or WebP, up to 3 MB)</label><input id="floor-plan-upload" type="file" accept="image/png,image/jpeg,image/webp" data-floor-id="${esc(selectedFloor.id)}"></div>
    <div class="toolbar"><div class="toolbar-group"><label class="text-small" for="marker-issue">Issue to mark</label><select class="toolbar-select" id="marker-issue"><option value="">Choose an issue on this floor</option>${activeObservations().filter(item => item.floorId === selectedFloor.id).map(item => `<option value="${esc(item.id)}">${esc(item.title)}</option>`).join('')}</select><button class="button button-secondary button-small" data-action="place-marker" data-floor-id="${esc(selectedFloor.id)}">Place marker</button></div><span class="text-muted text-small">${selectedFloor.markers.length} marker(s)</span></div>
    <div class="floor-plan" data-floor-image="${esc(selectedFloor.id)}">${selectedFloor.planDataUrl ? `<img src="${selectedFloor.planDataUrl}" alt="User-supplied floor plan for ${esc(selectedFloor.name)}">${selectedFloor.markers.map((marker, index) => `<span class="plan-marker" style="left:${marker.x}%;top:${marker.y}%" title="${esc(observationTitle(marker.observationId))}">${index + 1}</span>`).join('')}` : `<div class="plan-placeholder">No floor-plan image has been added.<br>Import an image above to place local issue markers.</div>`}</div>
    ${placeMarkerMode ? '<p class="callout info section-gap">Marker placement is active. Select a recorded issue, then click the floor-plan image to place its marker.</p>' : ''}</div>` : emptyState('No floor selected', 'Create a building and at least one floor to begin organising observations.');
  return pageHeader('Buildings & floor plans', 'Organise sites, floors, rooms and locally stored floor-plan markers.', action) + buildingForm + floorForm +
    `<div class="split-layout"><section class="panel"><div class="panel-header"><div><h2>Buildings</h2><p>${buildings.length} in this organisation</p></div></div>${buildings.length ? `<div class="list-stack">${buildings.map(building => `<div class="selectable-row"><div class="td-title">${esc(building.name)}</div><div class="td-sub">${esc(building.type)} · ${state.floors.filter(f => f.buildingId === building.id).length} floors</div><div class="toolbar-group section-gap"><button class="button button-quiet button-small" data-action="add-floor-for" data-id="${esc(building.id)}">＋ Floor</button><button class="button button-quiet button-small" data-action="edit-building" data-id="${esc(building.id)}">Edit</button><button class="button button-quiet button-small" data-action="delete-building" data-id="${esc(building.id)}">Delete</button></div></div>`).join('')}</div>` : emptyState('No buildings yet', 'Add a site to organise its floors and audit records.', '<button class="button button-primary" data-action="toggle-form" data-form="building-form">Add building</button>')}</section><div class="grid">${floorPanel}</div></div>
    ${floors.length ? `<section class="panel section-gap"><div class="panel-header"><div><h2>Floor directory</h2><p>Select a floor to inspect its image and markers</p></div><select class="toolbar-select" id="floor-switcher">${floors.map(floor => `<option value="${esc(floor.id)}" ${floor.id === selectedFloorId ? 'selected' : ''}>${esc(buildingName(floor.buildingId))} · ${esc(floor.name)}</option>`).join('')}</select></div><div class="text-muted text-small">Floor records are stored locally with the project data. Uploaded images are embedded in the local workspace backup.</div></section>` : ''}`;
}
function observationForm(edit?: Observation): string {
  const floors = state.floors.filter(floor => activeBuildings().some(building => building.id === floor.buildingId));
  const value = (key: keyof Observation): string => esc(edit?.[key] ?? '');
  const chosenFloor = edit?.floorId ?? floors[0]?.id ?? '';
  const issueStatus = edit?.status ?? 'open';
  return `<section id="observation-form" class="inline-form" ${edit ? '' : 'hidden'}><h3>${edit ? 'Edit accessibility observation' : 'Record an accessibility observation'}</h3>${floors.length ? `<form data-form-type="observation"><input type="hidden" name="id" value="${edit ? esc(edit.id) : ''}"><div class="form-grid"><div class="field full"><label for="issue-title">Issue title *</label><input id="issue-title" name="title" required maxlength="120" value="${value('title')}" placeholder="e.g. Main entrance has a step without an alternative"></div><div class="field"><label for="issue-floor">Building / floor *</label><select id="issue-floor" name="floorId" required>${floors.map(floor => `<option value="${esc(floor.id)}" ${floor.id === chosenFloor ? 'selected' : ''}>${esc(buildingName(floor.buildingId))} · ${esc(floor.name)}</option>`).join('')}</select></div><div class="field"><label for="issue-category">Category *</label><select id="issue-category" name="category">${state.categories.map(item => `<option ${item === edit?.category ? 'selected' : ''}>${esc(item)}</option>`).join('')}</select></div><div class="field"><label for="issue-location">Specific location</label><input id="issue-location" name="location" maxlength="100" value="${value('location')}" placeholder="North entrance, reception desk"></div><div class="field"><label for="issue-date">Observed on *</label><input id="issue-date" name="observedOn" type="date" required value="${edit ? esc(edit.observedOn) : currentDate()}"></div><div class="field full"><label for="issue-description">Observed facts *</label><textarea id="issue-description" name="description" required maxlength="3000" placeholder="Describe what was directly observed. Avoid guessing about causes.">${value('description')}</textarea></div>
    ${ratingField('impact', 'Accessibility impact', '1 = minor inconvenience · 5 = blocks an essential activity', edit?.impact ?? 3)}
    ${ratingField('peopleAffected', 'People potentially affected', '1 = few · 5 = many; use a reasoned estimate', edit?.peopleAffected ?? 3)}
    ${ratingField('frequency', 'How often does the barrier occur?', '1 = rare · 5 = constant', edit?.frequency ?? 3)}
    ${ratingField('urgency', 'Urgency', '1 = low · 5 = immediate attention needed', edit?.urgency ?? 3)}
    ${ratingField('alternatives', 'Availability of alternatives', '1 = none · 5 = readily usable alternatives', edit?.alternatives ?? 3)}
    ${ratingField('effort', 'Estimated remediation effort', '1 = low effort · 5 = high effort', edit?.effort ?? 3)}
    ${ratingField('costBand', 'Relative cost band', '1 = low cost · 5 = very high cost; separate from the amount below', edit?.costBand ?? 3)}
    <div class="field"><label for="issue-cost">Estimated improvement cost (INR)</label><input id="issue-cost" name="estimatedCost" type="number" min="0" step="1" value="${edit?.estimatedCost ?? 0}"></div><div class="field"><label for="issue-status">Status</label><select id="issue-status" name="status">${[['open','Open'],['in-progress','In progress'],['planned','Planned'],['resolved','Resolved']].map(([v,l]) => `<option value="${v}" ${issueStatus === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div class="field full"><label for="issue-suggestion">Suggested improvement</label><textarea id="issue-suggestion" name="suggestion" maxlength="2000">${value('suggestion')}</textarea></div><div class="field full"><label for="issue-assumptions">Assumptions / unknowns</label><textarea id="issue-assumptions" name="assumptionNotes" maxlength="1500">${value('assumptionNotes')}</textarea></div><div class="field full"><label for="issue-photo">${edit?.photoDataUrl ? 'Replace local photograph (optional, up to 2 MB)' : 'Optional local photograph (up to 2 MB)'}</label><input id="issue-photo" name="photo" type="file" accept="image/png,image/jpeg,image/webp"><small>${edit?.photoDataUrl ? 'An existing photograph is retained unless a replacement is uploaded. ' : ''}Image data stays in this browser and is included in an exported project file.</small></div></div><div class="form-actions"><button class="button button-primary">${edit ? 'Update observation' : 'Save observation'}</button><button class="button button-quiet" type="button" data-action="cancel-edit-observation">Cancel</button></div></form>` : emptyState('Add a building and floor first', 'Every observation must be linked to a location so it can be reviewed in context.')}</section>`;
}
function ratingField(name: string, label: string, hint: string, selected: number = 3): string {
  return `<div class="field"><label for="issue-${name}">${esc(label)} *</label><select id="issue-${name}" name="${name}" required>${[1,2,3,4,5].map(value => `<option value="${value}" ${selected === value ? 'selected' : ''}>${value} · ${['Lowest','Low','Moderate','High','Highest'][value-1]}</option>`).join('')}</select><small>${esc(hint)}</small></div>`;
}
function renderAudits(): string {
  const observations = activeObservations();
  const editing = state.observations.find(item => item.id === editingObservationId);
  const action = '<button class="button button-primary" data-action="toggle-form" data-form="observation-form">＋ New observation</button>';
  return pageHeader('Accessibility audit register', 'Capture observable barriers, keep assumptions explicit and inspect explainable priorities.', action) + observationForm(editing) +
    `<section class="panel"><div class="toolbar"><div class="toolbar-group"><select id="issue-status-filter" class="toolbar-select"><option value="">All statuses</option><option value="open">Open</option><option value="in-progress">In progress</option><option value="planned">Planned</option><option value="resolved">Resolved</option></select><select id="issue-priority-filter" class="toolbar-select"><option value="">All priorities</option><option>Critical</option><option>High</option><option>Moderate</option><option>Low</option></select><select id="issue-category-filter" class="toolbar-select"><option value="">All categories</option>${state.categories.map(category => `<option>${esc(category)}</option>`).join('')}</select></div><span class="text-muted text-small">${observations.length} observation(s)</span></div>
    ${observations.length ? `<div class="table-wrap"><table><thead><tr><th>Observation</th><th>Location</th><th>Priority</th><th>Score</th><th>Status</th><th>Details</th></tr></thead><tbody>${observations.map(item => { const score = calculatePriority(item); return `<tr data-search-text="${esc(`${item.title} ${item.description} ${item.category} ${item.location}`.toLowerCase())}" data-issue-status="${item.status}" data-issue-priority="${score.label}" data-issue-category="${esc(item.category)}"><td><div class="td-title">${esc(item.title)}</div><div class="td-sub">${esc(item.category)} · ${dateLabel(item.observedOn)}</div></td><td>${esc(buildingName(item.buildingId))}<div class="td-sub">${esc(floorName(item.floorId))} · ${esc(item.location || 'Location not specified')}</div></td><td>${priorityPill(score.label)}</td><td class="priority-score">${score.score.toFixed(1)}</td><td><select class="toolbar-select" style="min-width:112px" data-issue-status-change="${esc(item.id)}" aria-label="Update status for ${esc(item.title)}"><option value="open" ${item.status === 'open' ? 'selected' : ''}>Open</option><option value="in-progress" ${item.status === 'in-progress' ? 'selected' : ''}>In progress</option><option value="planned" ${item.status === 'planned' ? 'selected' : ''}>Planned</option><option value="resolved" ${item.status === 'resolved' ? 'selected' : ''}>Resolved</option></select></td><td><button class="button button-quiet button-small" data-action="issue-detail" data-id="${esc(item.id)}">Explain</button> <button class="button button-quiet button-small" data-action="edit-issue" data-id="${esc(item.id)}">Edit</button> <button class="button button-quiet button-small" data-action="delete-issue" data-id="${esc(item.id)}">Delete</button></td></tr>`; }).join('')}</tbody></table></div>` : emptyState('No observations yet', 'Record an issue from a building and floor. AccessLens will calculate a planning priority using your selected ratings.', '<button class="button button-primary" data-action="toggle-form" data-form="observation-form">Record an observation</button>')}
    <div id="issue-detail-panel" class="section-gap" hidden></div></section>`;
}
function renderIssueDetail(id: string): void {
  const item = state.observations.find(obs => obs.id === id);
  const target = document.querySelector<HTMLElement>('#issue-detail-panel');
  if (!item || !target) return;
  const result = calculatePriority(item);
  target.hidden = false;
  target.innerHTML = `<div class="panel"><div class="panel-header"><div><h2>${esc(item.title)}</h2><p>${esc(item.category)} · ${esc(buildingName(item.buildingId))} · ${esc(floorName(item.floorId))}</p></div>${priorityPill(result.label)}</div><div class="budget-summary"><div class="budget-mini"><span>Priority score</span><strong>${result.score.toFixed(1)} / 100</strong></div><div class="budget-mini"><span>Estimated cost</span><strong>${money(item.estimatedCost)}</strong></div><div class="budget-mini"><span>Observed</span><strong>${dateLabel(item.observedOn)}</strong></div></div><p class="text-small">${esc(result.explanation)}</p><h3>Scoring contributors</h3><div class="factor-list">${result.factors.map(factor => `<div class="factor-row"><span>${esc(factor.name)}</span><div class="factor-track"><span style="width:${Math.min(100, factor.value / 5 * 100)}%"></span></div><strong>${factor.value.toFixed(0)}/5</strong></div>`).join('')}</div><div class="callout info section-gap">${esc(result.explanation)} Priority labels are planning signals only. Validate observations and actions with people who use the facility and appropriately qualified professionals.</div><div class="report-section"><h3>Observed facts</h3><p class="text-small">${esc(item.description)}</p><h3>Suggested improvement</h3><p class="text-small">${esc(item.suggestion || 'No suggestion recorded.')}</p><h3>Assumptions / unknowns</h3><p class="text-small">${esc(item.assumptionNotes || 'No assumptions recorded.')}</p>${item.photoDataUrl ? `<img alt="User-supplied observation photograph" src="${item.photoDataUrl}" style="max-width:100%;max-height:260px;border-radius:9px">` : ''}</div></div>`;
}
function renderPlanning(edit?: Task): string {
  edit = edit ?? state.tasks.find(item => item.id === editingTaskId);
  const tasks = activeTasks();
  const issues = activeObservations();
  const form = `<section id="task-form" class="inline-form" ${edit ? '' : 'hidden'}><h3>${edit ? 'Edit improvement action' : 'Create an improvement action'}</h3>${issues.length ? `<form data-form-type="task"><input type="hidden" name="id" value="${edit ? esc(edit.id) : ''}"><div class="form-grid"><div class="field full"><label for="task-title">Action title *</label><input id="task-title" name="title" required maxlength="140" value="${edit ? esc(edit.title) : ''}" placeholder="Provide a step-free alternative at the entrance"></div><div class="field"><label for="task-issue">Linked observation *</label><select id="task-issue" name="observationId" required>${issues.map(issue => `<option value="${esc(issue.id)}" ${issue.id === edit?.observationId ? 'selected' : ''}>${esc(issue.title)}</option>`).join('')}</select></div><div class="field"><label for="task-owner">Responsible team / department</label><input id="task-owner" name="owner" maxlength="100" value="${edit ? esc(edit.owner) : ''}" placeholder="Facilities team"></div><div class="field"><label for="task-due">Target date</label><input id="task-due" name="dueDate" type="date" value="${edit ? esc(edit.dueDate) : ''}"></div><div class="field"><label for="task-cost">Estimated cost (INR)</label><input id="task-cost" name="estimatedCost" type="number" min="0" step="1" value="${edit?.estimatedCost ?? 0}"></div><div class="field"><label for="task-status">Progress</label><select id="task-status" name="status">${[['not-started','Not started'],['in-progress','In progress'],['completed','Completed']].map(([v,l]) => `<option value="${v}" ${edit?.status === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label for="task-dependencies">Dependencies</label><input id="task-dependencies" name="dependencies" maxlength="250" value="${edit ? esc(edit.dependencies) : ''}" placeholder="Approval, procurement, survey"></div></div><div class="form-actions"><button class="button button-primary">${edit ? 'Update action' : 'Save action'}</button><button class="button button-quiet" type="button" data-action="cancel-edit-task">Cancel</button></div></form>` : emptyState('Record an observation first', 'Every improvement action must link to an issue so its purpose can be tracked.')}</section>`;
  return pageHeader('Improvement plan', 'Turn observations into assigned actions with dates, costs, dependencies and completion notes.', '<button class="button button-primary" data-action="toggle-form" data-form="task-form">＋ Add action</button>') + form +
    `<section class="panel"><div class="panel-header"><div><h2>Action register</h2><p>${tasks.length} action(s) · ${tasks.filter(t => t.status === 'completed').length} completed</p></div></div>${tasks.length ? `<div class="table-wrap"><table><thead><tr><th>Action</th><th>Linked observation</th><th>Owner / target</th><th>Estimate</th><th>Status</th><th>Update</th></tr></thead><tbody>${tasks.map(task => `<tr data-search-text="${esc(`${task.title} ${task.owner} ${observationTitle(task.observationId)}`.toLowerCase())}"><td><div class="td-title">${esc(task.title)}</div><div class="td-sub">${esc(task.dependencies || 'No dependencies recorded')}</div></td><td>${esc(observationTitle(task.observationId))}</td><td>${esc(task.owner || 'Unassigned')}<div class="td-sub">${dateLabel(task.dueDate)}</div></td><td>${money(task.estimatedCost)}</td><td>${statusPill(task.status)}</td><td><select class="toolbar-select" data-task-status="${esc(task.id)}" aria-label="Update progress for ${esc(task.title)}"><option value="not-started" ${task.status === 'not-started' ? 'selected' : ''}>Not started</option><option value="in-progress" ${task.status === 'in-progress' ? 'selected' : ''}>In progress</option><option value="completed" ${task.status === 'completed' ? 'selected' : ''}>Completed</option></select><button class="button button-quiet button-small" data-action="edit-task" data-id="${esc(task.id)}">Edit</button><button class="button button-quiet button-small" data-action="delete-task" data-id="${esc(task.id)}">Delete</button></td></tr>`).join('')}</tbody></table></div>` : emptyState('No improvement actions yet', 'Create an action linked to a recorded issue to begin tracking progress.', '<button class="button button-primary" data-action="toggle-form" data-form="task-form">Add an action</button>')}</section>`;
}
function renderBudget(): string {
  const tasks = activeTasks();
  const planned = tasks.filter(task => task.status !== 'completed');
  const allocated = tasks.reduce((sum, task) => sum + task.estimatedCost, 0);
  const remaining = state.budgetLimit - allocated;
  const candidates = [...planned].sort((a, b) => {
    const ia = state.observations.find(item => item.id === a.observationId);
    const ib = state.observations.find(item => item.id === b.observationId);
    const sa = ia ? calculatePriority(ia).score : 0;
    const sb = ib ? calculatePriority(ib).score : 0;
    const ra = sa / Math.max(a.estimatedCost, 1);
    const rb = sb / Math.max(b.estimatedCost, 1);
    return rb - ra;
  });
  let left = Math.max(0, state.budgetLimit - tasks.filter(task => task.status === 'completed').reduce((s, t) => s + t.estimatedCost, 0));
  const shortlist: Task[] = [];
  for (const task of candidates) { if (task.estimatedCost <= left) { shortlist.push(task); left -= task.estimatedCost; } }
  const selectedTotal = shortlist.reduce((s, t) => s + t.estimatedCost, 0);
  return pageHeader('Budget-aware improvement planning', 'Compare recorded estimates against a planning limit. The shortlist uses a transparent priority-per-cost heuristic.', '<button class="button button-secondary" data-page="planning">Manage actions</button>') +
    `<section class="panel"><div class="panel-header"><div><h2>Budget settings</h2><p>Set a planning ceiling in Indian rupees</p></div></div><form data-form-type="budget" class="toolbar"><div class="field"><label for="budget-limit">Planning budget (INR)</label><input id="budget-limit" name="budgetLimit" type="number" min="0" step="1000" value="${state.budgetLimit}" required></div><button class="button button-primary" style="align-self:end">Update limit</button></form><div class="budget-summary"><div class="budget-mini"><span>Total task estimates</span><strong>${money(allocated)}</strong></div><div class="budget-mini"><span>Remaining vs limit</span><strong>${money(remaining)}</strong></div><div class="budget-mini"><span>Heuristic shortlist</span><strong>${money(selectedTotal)}</strong></div></div><div class="progress-track"><span style="width:${state.budgetLimit > 0 ? Math.min(100, allocated / state.budgetLimit * 100) : 0}%"></span></div><p class="text-muted text-small section-gap">${tasks.filter(t => t.status === 'completed').length} completed action(s) · ${planned.length} outstanding action(s).</p></section>
    <section class="panel section-gap"><div class="panel-header"><div><h2>Suggested shortlist within the limit</h2><p>Greedy ordering by priority score divided by estimated cost; this is not a globally optimal solution.</p></div></div>${shortlist.length ? `<div class="table-wrap"><table><thead><tr><th>Suggested action</th><th>Priority</th><th>Estimate</th><th>Reason</th></tr></thead><tbody>${shortlist.map(task => { const issue = state.observations.find(i => i.id === task.observationId); const score = issue ? calculatePriority(issue) : null; return `<tr><td><div class="td-title">${esc(task.title)}</div><div class="td-sub">${esc(observationTitle(task.observationId))}</div></td><td>${score ? priorityPill(score.label) : '—'}</td><td>${money(task.estimatedCost)}</td><td class="text-muted">${score ? `Score ${score.score.toFixed(1)} / cost` : 'Unlinked observation'}</td></tr>`; }).join('')}</tbody></table></div>` : emptyState('No eligible actions for the shortlist', 'Add improvement actions with costs at or below the available planning limit.')}</section>
    <div class="callout warning section-gap">This is a decision-support heuristic. It does not replace consultation, mandatory safety work, procurement rules or professional judgement. A high-cost essential improvement should not be ignored because of a lower cost-efficiency ratio.</div>`;
}
function renderAnalytics(): string {
  const observations = activeObservations();
  const tasks = activeTasks();
  const resolved = observations.filter(item => item.status === 'resolved').length;
  const completed = tasks.filter(item => item.status === 'completed').length;
  const estimated = tasks.reduce((sum, task) => sum + task.estimatedCost, 0);
  const priorities = ['Critical', 'High', 'Moderate', 'Low'].map(label => ({ label, count: observations.filter(item => calculatePriority(item).label === label).length }));
  const categoryRows = renderCategoryChart(observations);
  const buildingRows = activeBuildings().map(building => ({ name: building.name, count: observations.filter(item => item.buildingId === building.id).length })).filter(item => item.count > 0).sort((a, b) => b.count - a.count);
  return pageHeader('Evidence-led analytics', 'All metrics are calculated from records in the currently selected local organisation. No sample numbers are mixed in.', '<button class="button button-secondary" data-page="reports">Open report centre</button>') +
    `<div class="grid metric-grid"><div class="metric-card"><div class="metric-top">Total observations</div><strong class="metric-value">${observations.length}</strong><span class="metric-note">Recorded in this organisation</span></div><div class="metric-card"><div class="metric-top">Resolved observations</div><strong class="metric-value">${resolved}</strong><span class="metric-note">${observations.length ? Math.round(resolved / observations.length * 100) : 0}% of records</span></div><div class="metric-card"><div class="metric-top">Actions completed</div><strong class="metric-value">${completed}</strong><span class="metric-note">${tasks.length} actions created</span></div><div class="metric-card"><div class="metric-top">Task estimates</div><strong class="metric-value" style="font-size:22px">${money(estimated)}</strong><span class="metric-note">Not confirmed expenses</span></div></div>
    <div class="grid panel-grid"><section class="panel"><div class="panel-header"><div><h2>Priority distribution</h2><p>Current deterministic scoring configuration</p></div></div>${observations.length ? `<div class="chart-list">${priorities.map(item => `<div class="chart-row"><span>${item.label}</span><div class="chart-track"><div class="chart-fill" style="width:${item.count / observations.length * 100}%"></div></div><strong>${item.count}</strong></div>`).join('')}</div>` : '<p class="text-muted text-small">No data to chart.</p>'}<p class="text-muted text-small section-gap">Text summary: ${priorities.map(item => `${item.label}: ${item.count}`).join(' · ')}</p></section>
    <section class="panel"><div class="panel-header"><div><h2>Category distribution</h2><p>Number of observations by category</p></div></div>${categoryRows}<p class="text-muted text-small section-gap">Charts are paired with text labels and numeric values.</p></section></div>
    <section class="panel section-gap"><div class="panel-header"><div><h2>Building comparison</h2><p>Recorded observations per building</p></div></div>${buildingRows.length ? `<div class="chart-list">${buildingRows.map(item => `<div class="chart-row"><span>${esc(item.name)}</span><div class="chart-track"><div class="chart-fill" style="width:${item.count / Math.max(...buildingRows.map(x => x.count)) * 100}%"></div></div><strong>${item.count}</strong></div>`).join('')}</div>` : '<p class="text-muted text-small">No buildings with recorded observations.</p>'}</section>
    <div class="callout info section-gap">Historical trend charts require dated repeated audit snapshots. AccessLens stores observation dates and change history, but does not fabricate historical measurements when only a current state is available.</div>`;
}
function reportMarkup(): string {
  const org = activeOrganisation();
  const observations = activeObservations();
  const tasks = activeTasks();
  return `<div class="report-preview"><div class="eyebrow">HEILOS.TECH · ACCESSLENS REPORT</div><h2>Accessibility assessment &amp; improvement summary</h2><p class="text-muted text-small">Organisation: ${esc(org?.name ?? 'No organisation selected')} · Generated: ${new Date().toLocaleString('en-IN')}</p><div class="report-section"><h3>Executive summary</h3><p class="text-small">This report summarises user-recorded accessibility observations and proposed improvement actions. It is a planning document, not a statutory assessment, professional opinion or accessibility certification.</p><p class="text-small"><strong>${observations.length}</strong> observations · <strong>${observations.filter(i => i.status !== 'resolved').length}</strong> unresolved · <strong>${tasks.length}</strong> improvement actions · <strong>${tasks.filter(t => t.status === 'completed').length}</strong> completed.</p></div><div class="report-section"><h3>Recorded observations</h3>${observations.length ? `<div class="table-wrap"><table><thead><tr><th>Issue</th><th>Location</th><th>Priority</th><th>Status</th><th>Estimate</th></tr></thead><tbody>${observations.map(item => { const priority = calculatePriority(item); return `<tr><td>${esc(item.title)}<div class="td-sub">${esc(item.category)}</div></td><td>${esc(buildingName(item.buildingId))} · ${esc(floorName(item.floorId))}</td><td>${esc(priority.label)} (${priority.score.toFixed(1)})</td><td>${esc(item.status)}</td><td>${money(item.estimatedCost)}</td></tr>`; }).join('')}</tbody></table></div>` : '<p class="text-small">No observations have been recorded.</p>'}</div><div class="report-section"><h3>Improvement actions</h3>${tasks.length ? `<div class="table-wrap"><table><thead><tr><th>Action</th><th>Owner</th><th>Target</th><th>Status</th><th>Estimate</th></tr></thead><tbody>${tasks.map(task => `<tr><td>${esc(task.title)}</td><td>${esc(task.owner || 'Unassigned')}</td><td>${dateLabel(task.dueDate)}</td><td>${esc(task.status)}</td><td>${money(task.estimatedCost)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="text-small">No improvement actions have been recorded.</p>'}</div><div class="report-section"><h3>Method and limitations</h3><p class="text-small">Priority scores are generated from user-entered 1–5 ratings and configurable weights. Inputs can contain estimates or assumptions. The score does not measure legal compliance, guarantee safety or substitute for engagement with people with disabilities, qualified access consultants, architects or relevant authorities.</p><p class="text-small">Digital-interface checks and physical-environment observations are different evidence types. This report focuses on the records entered in the selected organisation.</p></div></div>`;
}
function renderReports(): string {
  return pageHeader('Report centre', 'Generate a local, printable summary from the currently selected organisation.', '<div class="toolbar-group"><button class="button button-secondary" data-action="export-csv">Export observations CSV</button><button class="button button-primary" data-action="print-report">Print / Save PDF</button></div>') +
    `<div class="callout info">PDF output uses your browser’s local print dialog. Choose “Save as PDF”; no server or external conversion service is used.</div><div class="section-gap">${reportMarkup()}</div>`;
}
function renderData(): string {
  const summary = [
    ['Organisations', state.organisations.length], ['Buildings', state.buildings.length], ['Floors', state.floors.length],
    ['Observations', state.observations.length], ['Improvement actions', state.tasks.length], ['Change log entries', state.history.length]
  ];
  return pageHeader('Local data & privacy', 'Your workspace is stored by this browser on this device. Export a project file to move or back it up.', '<button class="button button-primary" data-action="export-json">↓ Export project JSON</button>') +
    `<div class="grid panel-grid"><section class="panel"><div class="panel-header"><div><h2>Workspace contents</h2><p>Current browser-local record count</p></div></div><div class="list-stack">${summary.map(([label, count]) => `<div class="settings-row"><span>${label}</span><strong>${count}</strong></div>`).join('')}</div><div class="callout info section-gap">Storage: IndexedDB in this browser, with localStorage fallback. The application makes no network requests for project data. Browser storage can be cleared by browser settings; keep a downloaded backup.</div></section>
    <section class="panel"><div class="panel-header"><div><h2>Import &amp; restore</h2><p>Restore an AccessLens JSON export</p></div></div><div class="field"><label for="import-file">Choose project JSON file</label><input id="import-file" type="file" accept="application/json,.json"><small>Import replaces the currently open workspace after basic schema and integrity checks.</small></div><div class="form-actions"><button class="button button-secondary" data-action="import-project">Validate and import</button><button class="button button-secondary" data-action="load-demo">Load separate demo workspace</button></div><div class="callout warning section-gap">Importing replaces current records. Export a backup before importing another project.</div></section></div>
    <section class="panel section-gap"><div class="panel-header"><div><h2>Privacy controls</h2><p>Clear the local workspace when it is no longer needed</p></div></div><p class="text-small text-muted">AccessLens does not send project content to a cloud service. It does not encrypt browser storage. Device-level access and browser profile security remain your responsibility.</p><button class="button button-danger" data-action="clear-workspace">Delete all local workspace data</button></section>`;
}
function renderSettings(): string {
  const weights = state.weights;
  return pageHeader('Workspace settings', 'Adjust the transparent priority model and audit categories used by this organisation.') +
    `<div class="grid panel-grid"><section class="panel"><div class="panel-header"><div><h2>Priority weights</h2><p>Higher weights contribute more to the 0–100 planning score</p></div></div><form data-form-type="weights"><div class="settings-row"><label for="weight-impact">Accessibility impact</label><input id="weight-impact" name="impact" type="number" min="0" max="100" value="${weights.impact}"></div><div class="settings-row"><label for="weight-peopleAffected">People potentially affected</label><input id="weight-peopleAffected" name="peopleAffected" type="number" min="0" max="100" value="${weights.peopleAffected}"></div><div class="settings-row"><label for="weight-frequency">Barrier frequency</label><input id="weight-frequency" name="frequency" type="number" min="0" max="100" value="${weights.frequency}"></div><div class="settings-row"><label for="weight-urgency">Urgency</label><input id="weight-urgency" name="urgency" type="number" min="0" max="100" value="${weights.urgency}"></div><div class="settings-row"><label for="weight-alternativesGap">Lack of alternatives</label><input id="weight-alternativesGap" name="alternativesGap" type="number" min="0" max="100" value="${weights.alternativesGap}"></div><div class="settings-row"><label for="weight-effortEase">Remediation feasibility</label><input id="weight-effortEase" name="effortEase" type="number" min="0" max="100" value="${weights.effortEase}"></div><div class="settings-row"><label for="weight-affordability">Relative cost band</label><input id="weight-affordability" name="affordability" type="number" min="0" max="100" value="${weights.affordability}"></div><p class="text-muted text-small">Weights are normalised automatically. All weights may not be zero.</p><div class="form-actions"><button class="button button-primary">Save scoring weights</button><button class="button button-quiet" type="button" data-action="reset-weights">Reset defaults</button></div></form></section>
    <section class="panel"><div class="panel-header"><div><h2>Audit categories</h2><p>Custom categories are available in new observations</p></div></div><div class="field"><label for="new-category">Add category</label><input id="new-category" maxlength="80" placeholder="e.g. Service counter accessibility"></div><div class="form-actions"><button class="button button-secondary" data-action="add-category">Add category</button></div><div class="list-stack section-gap">${state.categories.map(category => `<div class="settings-row"><span class="text-small">${esc(category)}</span>${DEFAULT_CATEGORIES.includes(category) ? '<span class="text-muted text-small">Built-in</span>' : `<button class="button button-quiet button-small" data-action="remove-category" data-category="${esc(category)}">Remove</button>`}</div>`).join('')}</div></section></div>
    <section class="panel section-gap"><h2>Display preferences</h2><div class="settings-row"><div><label for="theme-setting">Colour theme</label><div class="text-muted text-small">Choose light or dark interface colours</div></div><select id="theme-setting" class="toolbar-select"><option value="light" ${document.documentElement.dataset.theme === 'light' ? 'selected' : ''}>Light</option><option value="dark" ${document.documentElement.dataset.theme === 'dark' ? 'selected' : ''}>Dark</option></select></div></section>`;
}
function renderAbout(): string {
  return pageHeader('About AccessLens', 'An open-source accessibility assessment and improvement-planning workspace from HEILOS.TECH.') +
    `<section class="panel"><div class="eyebrow">MAKING ACCESSIBILITY MEASURABLE</div><h2>Make the next improvement easier to see.</h2><p class="text-muted">AccessLens helps organisations structure observations, explain planning priorities, assign improvement work and prepare reports without sending project information to an external service.</p><div class="grid panel-grid section-gap"><div><h3>What it is</h3><p class="text-small">A local-first recordkeeping, analysis and planning assistant. Deterministic priority scores are calculated from user-entered ratings and configurable weights.</p></div><div><h3>What it is not</h3><p class="text-small">It is not an accessibility certification, a legal compliance checker, a structural safety inspection or a replacement for participatory audits and qualified professional judgement.</p></div></div><div class="report-section"><h3>Reference frameworks</h3><p class="text-small">Digital interface development uses WCAG 2.2 as a development reference. Physical-environment audit templates are informed by India’s Harmonised Guidelines and Standards for Universal Accessibility (2021). The applicable legal and technical requirements depend on site, jurisdiction, building type and current rules.</p><p class="text-small">See <a href="https://www.w3.org/TR/WCAG22/" target="_blank" rel="noopener noreferrer">W3C WCAG 2.2</a> and <a href="https://depwd.gov.in/en/document/harmonised-guidelines-and-space-standard-for-universal-accessibility-in-india-2021/" target="_blank" rel="noopener noreferrer">India’s Harmonised Guidelines (2021)</a>. External links open only when a user chooses them.</p></div><div class="callout warning section-gap">No automated result in AccessLens proves that a building is legally compliant, accessible to every person or safe for all users. Verify findings with people with disabilities and appropriately qualified professionals.</div><p class="text-muted text-small section-gap">HEILOS.TECH · AccessLens 0.1.0 · MIT License</p></section>`;
}
function filterSearchResults(): void {
  const query = searchTerm.trim().toLowerCase();
  const status = root.querySelector<HTMLSelectElement>('#issue-status-filter')?.value ?? '';
  const priority = root.querySelector<HTMLSelectElement>('#issue-priority-filter')?.value ?? '';
  const category = root.querySelector<HTMLSelectElement>('#issue-category-filter')?.value ?? '';
  root.querySelectorAll<HTMLElement>('[data-search-text]').forEach(element => {
    const textMatch = !query || (element.dataset.searchText ?? '').includes(query);
    const statusMatch = !status || element.dataset.issueStatus === status;
    const priorityMatch = !priority || element.dataset.issuePriority === priority;
    const categoryMatch = !category || element.dataset.issueCategory === category;
    element.hidden = !(textMatch && statusMatch && priorityMatch && categoryMatch);
  });
}
function csvEscape(value: unknown): string { return `"${String(value ?? '').replace(/"/g, '""')}"`; }
function observationsCsv(): string {
  const columns = ['id', 'title', 'category', 'building', 'floor', 'location', 'description', 'impact', 'peopleAffected', 'frequency', 'urgency', 'alternatives', 'effort', 'costBand', 'estimatedCostINR', 'priorityScore', 'priorityLabel', 'status', 'observedOn', 'suggestion', 'assumptionNotes'];
  const rows = activeObservations().map(item => {
    const priority = calculatePriority(item);
    return [item.id, item.title, item.category, buildingName(item.buildingId), floorName(item.floorId), item.location, item.description, item.impact, item.peopleAffected, item.frequency, item.urgency, item.alternatives, item.effort, item.costBand, item.estimatedCost, priority.score, priority.label, item.status, item.observedOn, item.suggestion, item.assumptionNotes];
  });
  return [columns, ...rows].map(row => row.map(csvEscape).join(',')).join('\r\n');
}
function downloadFile(filename: string, content: BlobPart, type: string): void {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url; anchor.download = filename; anchor.style.display = 'none';
  document.body.append(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}
function validateImport(value: unknown): value is AppState {
  if (!value || typeof value !== 'object') return false;
  const v = value as Partial<AppState>;
  const arrays: (keyof AppState)[] = ['organisations', 'buildings', 'floors', 'observations', 'tasks', 'categories', 'history'];
  return v.schemaVersion === 1 && arrays.every(key => Array.isArray(v[key])) && Boolean(v.weights && typeof v.weights === 'object') && typeof v.budgetLimit === 'number';
}
function sampleWorkspace(): AppState {
  const demo = freshState();
  const orgId = 'demo-org-01';
  demo.workspaceName = 'AccessLens demonstration workspace';
  demo.selectedOrganisationId = orgId;
  demo.demoWorkspace = true;
  demo.organisations = [{ id: orgId, name: 'Riverside Community Learning Centre', sector: 'Education', location: 'Demonstration location', notes: 'Synthetic demo records for exploring the application.' }];
  demo.buildings = [
    { id: 'demo-building-01', organisationId: orgId, name: 'Main Learning Block', address: 'Demo campus', type: 'Educational institution', notes: '' },
    { id: 'demo-building-02', organisationId: orgId, name: 'Community Services Wing', address: 'Demo campus', type: 'Community facility', notes: '' }
  ];
  demo.floors = [
    { id: 'demo-floor-01', buildingId: 'demo-building-01', name: 'Ground floor', level: 'G', rooms: 'Main entrance, reception, library', planDataUrl: '', markers: [] },
    { id: 'demo-floor-02', buildingId: 'demo-building-02', name: 'Ground floor', level: 'G', rooms: 'Service desk, meeting room', planDataUrl: '', markers: [] }
  ];
  const common = { organisationId: orgId, impact: 4 as Severity, peopleAffected: 4 as Severity, frequency: 4 as Severity, urgency: 4 as Severity, alternatives: 2 as Severity, effort: 2 as Severity, costBand: 3 as Severity, observedOn: '2026-11-20', status: 'open' as IssueStatus, assumptionNotes: 'Demo estimate only; validate with people using the facility.' };
  demo.observations = [
    { ...common, id: 'demo-issue-01', buildingId: 'demo-building-01', floorId: 'demo-floor-01', title: 'Entrance step has no recorded step-free alternative', description: 'A raised threshold is present at the primary entrance. The audit record does not yet include a measured height or verified alternative route.', category: 'Entrance accessibility', location: 'Main entrance', suggestion: 'Review a compliant step-free route with an access professional and people who use the entrance.', estimatedCost: 85000 },
    { ...common, id: 'demo-issue-02', buildingId: 'demo-building-01', floorId: 'demo-floor-01', title: 'Wayfinding signs lack tactile and high-contrast cues', description: 'Some direction signs use small text and low contrast. Tactile or other non-visual wayfinding provisions have not been recorded.', category: 'Signage & wayfinding', location: 'Reception corridor', impact: 3, peopleAffected: 3, frequency: 5, urgency: 3, alternatives: 3, effort: 2, costBand: 2, estimatedCost: 24000, suggestion: 'Co-design a multi-format wayfinding approach and verify sign placement and legibility.' },
    { ...common, id: 'demo-issue-03', buildingId: 'demo-building-02', floorId: 'demo-floor-02', title: 'Service counter approach needs review', description: 'The current desk layout may limit approach and communication options for some visitors. Measurements and user feedback are not yet captured.', category: 'Corridor accessibility', location: 'Community service desk', impact: 3, peopleAffected: 2, frequency: 3, urgency: 2, alternatives: 3, effort: 3, costBand: 3, estimatedCost: 46000, suggestion: 'Review counter approach, clear space, communication options and seated service provision.' }
  ];
  demo.tasks = [
    { id: 'demo-task-01', organisationId: orgId, observationId: 'demo-issue-01', title: 'Commission an entrance access review', owner: 'Facilities team', dueDate: '2027-01-30', estimatedCost: 15000, status: 'in-progress', dependencies: 'Site measurements and stakeholder consultation', completionNote: '' },
    { id: 'demo-task-02', organisationId: orgId, observationId: 'demo-issue-02', title: 'Prepare accessible wayfinding proposal', owner: 'Operations team', dueDate: '2027-02-15', estimatedCost: 12000, status: 'not-started', dependencies: 'User feedback session', completionNote: '' }
  ];
  demo.history = [{ id: 'demo-log-1', date: new Date().toISOString(), action: 'Demo workspace loaded', detail: 'Synthetic examples are clearly labelled and can be deleted.' }];
  return demo;
}
async function readFileAsDataUrl(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('Image could not be read.'));
    reader.onerror = () => reject(new Error('Image could not be read.'));
    reader.readAsDataURL(file);
  });
}
function formData(form: HTMLFormElement): FormData { return new FormData(form); }
function stringValue(data: FormData, key: string): string { return String(data.get(key) ?? '').trim(); }
function numericValue(data: FormData, key: string, fallback = 0): number {
  const value = Number(data.get(key)); return Number.isFinite(value) ? value : fallback;
}
function validRating(value: number): Severity { return Math.max(1, Math.min(5, Math.round(value))) as Severity; }

root.addEventListener('click', async event => {
  const target = event.target as HTMLElement;
  const nav = target.closest<HTMLElement>('[data-page]');
  if (nav?.dataset.page) { currentPage = nav.dataset.page as Page; placeMarkerMode = false; render(); return; }
  const button = target.closest<HTMLButtonElement>('[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'toggle-form') {
    const panel = document.getElementById(button.dataset.form ?? '');
    if (panel) { panel.hidden = !panel.hidden; if (!panel.hidden) { const form = panel.querySelector<HTMLFormElement>('form'); const hidden = form?.elements.namedItem('id') as HTMLInputElement | null; if (hidden && !hidden.value) panel.querySelector('h3')!.textContent = panel.id === 'organisation-form' ? 'Create an organisation' : panel.id === 'building-form' ? 'Add a building' : panel.id === 'floor-form' ? 'Add a floor or zone' : panel.id === 'task-form' ? 'Create an improvement action' : 'Record an accessibility observation'; } panel.querySelector<HTMLElement>('input:not([type=hidden]),select,textarea')?.focus(); }
  } else if (action === 'load-demo') {
    if (state.organisations.length && !await showConfirm('Load demo workspace?', 'This replaces the currently open local workspace. Export a backup first if you need those records.')) return;
    state = sampleWorkspace(); selectedFloorId = ''; currentPage = 'dashboard'; await persist(); render(); notify('Demo workspace loaded. These records are synthetic examples.');
  } else if (action === 'edit-org') {
    const item = state.organisations.find(value => value.id === button.dataset.id);
    const section = document.querySelector<HTMLElement>('#organisation-form');
    const form = section?.querySelector<HTMLFormElement>('form');
    if (item && section && form) {
      section.hidden = false; section.querySelector('h3')!.textContent = 'Edit organisation';
      (form.elements.namedItem('id') as HTMLInputElement).value = item.id;
      (form.elements.namedItem('name') as HTMLInputElement).value = item.name;
      (form.elements.namedItem('sector') as HTMLSelectElement).value = item.sector;
      (form.elements.namedItem('location') as HTMLInputElement).value = item.location;
      (form.elements.namedItem('notes') as HTMLTextAreaElement).value = item.notes;
      form.querySelector<HTMLInputElement>('#org-name')?.focus();
    }
  } else if (action === 'edit-building') {
    const item = state.buildings.find(value => value.id === button.dataset.id);
    const section = document.querySelector<HTMLElement>('#building-form'); const form = section?.querySelector<HTMLFormElement>('form');
    if (item && section && form) {
      section.hidden = false; section.querySelector('h3')!.textContent = 'Edit building';
      (form.elements.namedItem('id') as HTMLInputElement).value = item.id;
      (form.elements.namedItem('name') as HTMLInputElement).value = item.name;
      (form.elements.namedItem('type') as HTMLSelectElement).value = item.type;
      (form.elements.namedItem('address') as HTMLInputElement).value = item.address;
      (form.elements.namedItem('notes') as HTMLTextAreaElement).value = item.notes;
      form.querySelector<HTMLInputElement>('#building-name')?.focus();
    }
  } else if (action === 'edit-floor') {
    const item = state.floors.find(value => value.id === button.dataset.id);
    const section = document.querySelector<HTMLElement>('#floor-form'); const form = section?.querySelector<HTMLFormElement>('form');
    if (item && section && form) {
      section.hidden = false; section.querySelector('h3')!.textContent = 'Edit floor or zone';
      (form.elements.namedItem('id') as HTMLInputElement).value = item.id;
      (form.elements.namedItem('buildingId') as HTMLSelectElement).value = item.buildingId;
      (form.elements.namedItem('name') as HTMLInputElement).value = item.name;
      (form.elements.namedItem('level') as HTMLInputElement).value = item.level;
      (form.elements.namedItem('rooms') as HTMLInputElement).value = item.rooms;
      form.querySelector<HTMLInputElement>('#floor-name')?.focus();
    }
  } else if (action === 'edit-issue') {
    editingObservationId = button.dataset.id ?? ''; currentPage = 'audits'; render();
    document.querySelector<HTMLInputElement>('#issue-title')?.focus();
  } else if (action === 'cancel-edit-observation') {
    editingObservationId = ''; render();
  } else if (action === 'edit-task') {
    editingTaskId = button.dataset.id ?? ''; currentPage = 'planning'; render();
    document.querySelector<HTMLInputElement>('#task-title')?.focus();
  } else if (action === 'cancel-edit-task') {
    editingTaskId = ''; render();
  } else if (action === 'select-org') {
    state.selectedOrganisationId = button.dataset.id ?? ''; selectedFloorId = ''; currentPage = 'dashboard'; logChange('Organisation opened', activeOrganisation()?.name ?? ''); await persist(); render();
  } else if (action === 'delete-org') {
    const id = button.dataset.id ?? '';
    const organisation = state.organisations.find(item => item.id === id);
    if (!organisation || !await showConfirm('Delete organisation?', `This permanently removes ${organisation.name} and its buildings, floors, observations and tasks from this local workspace.`)) return;
    const buildingIds = state.buildings.filter(item => item.organisationId === id).map(item => item.id);
    const floorIds = state.floors.filter(item => buildingIds.includes(item.buildingId)).map(item => item.id);
    const issueIds = state.observations.filter(item => item.organisationId === id).map(item => item.id);
    state.organisations = state.organisations.filter(item => item.id !== id);
    state.buildings = state.buildings.filter(item => item.organisationId !== id);
    state.floors = state.floors.filter(item => !floorIds.includes(item.id));
    state.observations = state.observations.filter(item => item.organisationId !== id);
    state.tasks = state.tasks.filter(item => item.organisationId !== id && !issueIds.includes(item.observationId));
    if (state.selectedOrganisationId === id) state.selectedOrganisationId = state.organisations[0]?.id ?? '';
    logChange('Organisation deleted', organisation.name); await persist(); render(); notify('Organisation and linked records deleted.');
  } else if (action === 'delete-floor') {
    const id = button.dataset.id ?? '';
    if (!await showConfirm('Delete floor?', 'This also deletes observations recorded on this floor and their linked improvement tasks.')) return;
    const issueIds = state.observations.filter(item => item.floorId === id).map(item => item.id);
    state.floors = state.floors.filter(item => item.id !== id);
    state.observations = state.observations.filter(item => item.floorId !== id);
    state.tasks = state.tasks.filter(item => !issueIds.includes(item.observationId)); selectedFloorId = '';
    logChange('Floor deleted', id); await persist(); render(); notify('Floor and linked records deleted.');
  } else if (action === 'delete-building') {
    const id = button.dataset.id ?? '';
    const building = state.buildings.find(item => item.id === id);
    if (!building || !await showConfirm('Delete building?', `This deletes ${building.name}, its floors, linked observations and improvement tasks.`)) return;
    const floorIds = state.floors.filter(item => item.buildingId === id).map(item => item.id);
    const issueIds = state.observations.filter(item => item.buildingId === id).map(item => item.id);
    state.buildings = state.buildings.filter(item => item.id !== id); state.floors = state.floors.filter(item => !floorIds.includes(item.id));
    state.observations = state.observations.filter(item => item.buildingId !== id); state.tasks = state.tasks.filter(item => !issueIds.includes(item.observationId));
    logChange('Building deleted', building.name); await persist(); render(); notify('Building and linked records deleted.');
  } else if (action === 'add-floor-for') {
    const form = document.querySelector<HTMLElement>('#floor-form');
    if (form) { form.hidden = false; const select = form.querySelector<HTMLSelectElement>('#floor-building'); if (select) select.value = button.dataset.id ?? ''; form.querySelector<HTMLInputElement>('#floor-name')?.focus(); }
  } else if (action === 'delete-issue') {
    const id = button.dataset.id ?? '';
    const issue = state.observations.find(item => item.id === id);
    if (!issue || !await showConfirm('Delete observation?', 'Linked improvement actions and floor markers for this issue will also be removed.')) return;
    state.observations = state.observations.filter(item => item.id !== id); state.tasks = state.tasks.filter(item => item.observationId !== id);
    state.floors.forEach(floor => floor.markers = floor.markers.filter(marker => marker.observationId !== id));
    logChange('Observation deleted', issue.title); await persist(); render(); notify('Observation and linked records deleted.');
  } else if (action === 'delete-task') {
    const id = button.dataset.id ?? '';
    if (!await showConfirm('Delete improvement action?', 'This removes the action record from the local plan.')) return;
    const task = state.tasks.find(item => item.id === id); state.tasks = state.tasks.filter(item => item.id !== id);
    logChange('Improvement action deleted', task?.title ?? id); await persist(); render(); notify('Improvement action deleted.');
  } else if (action === 'issue-detail') {
    renderIssueDetail(button.dataset.id ?? '');
  } else if (action === 'place-marker') {
    const issueSelect = document.querySelector<HTMLSelectElement>('#marker-issue');
    if (!issueSelect?.value) { notify('Choose an issue on this floor first.', true); return; }
    pendingMarkerIssueId = issueSelect.value; placeMarkerMode = true; render();
  } else if (action === 'export-json') {
    downloadFile('accesslens-project-backup.json', JSON.stringify(state, null, 2), 'application/json'); notify('Project JSON backup prepared in this browser.');
  } else if (action === 'export-csv') {
    downloadFile('accesslens-observations.csv', observationsCsv(), 'text/csv;charset=utf-8'); notify('Observation CSV exported.');
  } else if (action === 'print-report') {
    window.print();
  } else if (action === 'import-project') {
    const input = document.querySelector<HTMLInputElement>('#import-file'); const file = input?.files?.[0];
    if (!file) { notify('Choose a project JSON file first.', true); return; }
    if (!await showConfirm('Replace current workspace?', 'Importing replaces the current local records. Export a backup first if needed.')) return;
    try {
      const imported: unknown = JSON.parse(await file.text());
      if (!validateImport(imported)) throw new Error('This file is not a supported AccessLens v1 project export.');
      const ids = new Set<string>();
      for (const item of [...imported.organisations, ...imported.buildings, ...imported.floors, ...imported.observations, ...imported.tasks]) {
        if (!item || typeof item.id !== 'string' || ids.has(item.id)) throw new Error('Import contains missing or duplicate record IDs.');
        ids.add(item.id);
      }
      state = imported; placeMarkerMode = false; selectedFloorId = ''; logChange('Project imported', file.name); await persist(); currentPage = 'dashboard'; render(); notify('Project imported and saved locally.');
    } catch (error) { notify(error instanceof Error ? error.message : 'Import failed.', true); }
  } else if (action === 'clear-workspace') {
    if (!await showConfirm('Delete all local data?', 'This permanently removes all organisations, buildings, floors, observations, photos and improvement actions from this browser. Download a backup first if you may need it.')) return;
    state = freshState(); selectedFloorId = ''; placeMarkerMode = false; await persist(); render(); notify('Local workspace cleared.');
  } else if (action === 'reset-weights') {
    state.weights = { ...DEFAULT_WEIGHTS }; logChange('Scoring weights reset', 'Default priority weights restored'); await persist(); render(); notify('Default scoring weights restored.');
  } else if (action === 'add-category') {
    const input = document.querySelector<HTMLInputElement>('#new-category'); const value = input?.value.trim();
    if (!value) { notify('Enter a category name.', true); return; }
    if (state.categories.some(item => item.toLowerCase() === value.toLowerCase())) { notify('That category already exists.', true); return; }
    state.categories.push(value); logChange('Audit category added', value); await persist(); render(); notify('Audit category added.');
  } else if (action === 'remove-category') {
    const category = button.dataset.category ?? '';
    if (state.observations.some(item => item.category === category)) { notify('This category is used by an observation and cannot be removed.', true); return; }
    state.categories = state.categories.filter(item => item !== category); await persist(); render(); notify('Category removed.');
  }
});

root.addEventListener('submit', async event => {
  const form = event.target as HTMLFormElement;
  const formType = form.dataset.formType;
  if (!formType) return;
  event.preventDefault();
  const data = formData(form);
  if (formType === 'organisation') {
    const name = stringValue(data, 'name'); if (!name) return notify('Organisation name is required.', true);
    const editId = stringValue(data, 'id');
    if (editId) {
      const item = state.organisations.find(value => value.id === editId);
      if (!item) return notify('Organisation no longer exists.', true);
      Object.assign(item, { name, sector: stringValue(data, 'sector'), location: stringValue(data, 'location'), notes: stringValue(data, 'notes') });
      logChange('Organisation updated', item.name);
    } else {
      const item: Organisation = { id: makeId('org'), name, sector: stringValue(data, 'sector'), location: stringValue(data, 'location'), notes: stringValue(data, 'notes') };
      state.organisations.push(item); state.selectedOrganisationId = item.id; logChange('Organisation created', item.name);
    }
  } else if (formType === 'building') {
    if (!activeOrganisationId()) return notify('Create or select an organisation first.', true);
    const editId = stringValue(data, 'id');
    if (editId) {
      const item = state.buildings.find(value => value.id === editId);
      if (!item) return notify('Building no longer exists.', true);
      Object.assign(item, { name: stringValue(data, 'name'), address: stringValue(data, 'address'), type: stringValue(data, 'type'), notes: stringValue(data, 'notes') });
      if (!item.name) return notify('Building name is required.', true);
      logChange('Building updated', item.name);
    } else {
      const item: Building = { id: makeId('building'), organisationId: activeOrganisationId(), name: stringValue(data, 'name'), address: stringValue(data, 'address'), type: stringValue(data, 'type'), notes: stringValue(data, 'notes') };
      if (!item.name) return notify('Building name is required.', true);
      state.buildings.push(item); logChange('Building created', item.name);
    }
  } else if (formType === 'floor') {
    const buildingId = stringValue(data, 'buildingId');
    if (!state.buildings.some(item => item.id === buildingId)) return notify('Select a valid building.', true);
    const editId = stringValue(data, 'id');
    if (editId) {
      const item = state.floors.find(value => value.id === editId);
      if (!item) return notify('Floor no longer exists.', true);
      Object.assign(item, { buildingId, name: stringValue(data, 'name'), level: stringValue(data, 'level'), rooms: stringValue(data, 'rooms') });
      if (!item.name) return notify('Floor name is required.', true);
      selectedFloorId = item.id; logChange('Floor updated', `${buildingName(buildingId)} · ${item.name}`);
    } else {
      const item: Floor = { id: makeId('floor'), buildingId, name: stringValue(data, 'name'), level: stringValue(data, 'level'), rooms: stringValue(data, 'rooms'), planDataUrl: '', markers: [] };
      if (!item.name) return notify('Floor name is required.', true);
      state.floors.push(item); selectedFloorId = item.id; logChange('Floor created', `${buildingName(buildingId)} · ${item.name}`);
    }
  } else if (formType === 'observation') {
    const floorId = stringValue(data, 'floorId'); const floor = state.floors.find(item => item.id === floorId);
    if (!floor) return notify('Choose a valid floor.', true);
    const photoFile = (form.querySelector<HTMLInputElement>('#issue-photo')?.files ?? [])[0];
    if (photoFile && (photoFile.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg', 'image/webp'].includes(photoFile.type))) return notify('Photo must be PNG, JPEG or WebP and no larger than 2 MB.', true);
    const photoDataUrl = photoFile ? await readFileAsDataUrl(photoFile) : (state.observations.find(value => value.id === stringValue(data, 'id'))?.photoDataUrl);
    const editId = stringValue(data, 'id');
    const item: Observation = {
      id: editId || makeId('issue'), organisationId: activeOrganisationId(), buildingId: floor.buildingId, floorId,
      title: stringValue(data, 'title'), description: stringValue(data, 'description'), category: stringValue(data, 'category'), location: stringValue(data, 'location'),
      impact: validRating(numericValue(data, 'impact', 3)), peopleAffected: validRating(numericValue(data, 'peopleAffected', 3)),
      frequency: validRating(numericValue(data, 'frequency', 3)), urgency: validRating(numericValue(data, 'urgency', 3)),
      alternatives: validRating(numericValue(data, 'alternatives', 3)), effort: validRating(numericValue(data, 'effort', 3)), costBand: validRating(numericValue(data, 'costBand', 3)),
      estimatedCost: Math.max(0, numericValue(data, 'estimatedCost')), observedOn: stringValue(data, 'observedOn'), suggestion: stringValue(data, 'suggestion'),
      assumptionNotes: stringValue(data, 'assumptionNotes'), status: (stringValue(data, 'status') || 'open') as IssueStatus, photoDataUrl
    };
    if (!item.title || !item.description || !item.observedOn) return notify('Title, observed facts and date are required.', true);
    if (editId) { const index = state.observations.findIndex(value => value.id === editId); if (index < 0) return notify('Observation no longer exists.', true); state.observations[index] = item; logChange('Observation updated', item.title); editingObservationId = ''; } else { state.observations.push(item); logChange('Observation recorded', item.title); }
  } else if (formType === 'task') {
    const observation = state.observations.find(item => item.id === stringValue(data, 'observationId'));
    if (!observation) return notify('Choose a linked observation.', true);
    const editId = stringValue(data, 'id');
    const prior = state.tasks.find(value => value.id === editId);
    const item: Task = { id: editId || makeId('task'), organisationId: activeOrganisationId(), observationId: observation.id, title: stringValue(data, 'title'), owner: stringValue(data, 'owner'), dueDate: stringValue(data, 'dueDate'), estimatedCost: Math.max(0, numericValue(data, 'estimatedCost')), status: stringValue(data, 'status') as TaskStatus || 'not-started', dependencies: stringValue(data, 'dependencies'), completionNote: prior?.completionNote ?? '' };
    if (!item.title) return notify('Action title is required.', true);
    if (editId) { const index = state.tasks.findIndex(value => value.id === editId); if (index < 0) return notify('Action no longer exists.', true); state.tasks[index] = item; logChange('Improvement action updated', item.title); editingTaskId = ''; }
    else { state.tasks.push(item); logChange('Improvement action created', item.title); }
  } else if (formType === 'weights') {
    const keys: (keyof Weights)[] = ['impact', 'peopleAffected', 'frequency', 'urgency', 'alternativesGap', 'effortEase', 'affordability'];
    const newWeights = {} as Weights;
    keys.forEach(key => newWeights[key] = Math.max(0, Math.min(100, numericValue(data, key))));
    if (Object.values(newWeights).reduce((a, b) => a + b, 0) === 0) return notify('At least one scoring weight must be greater than zero.', true);
    state.weights = newWeights; logChange('Priority weights updated', 'Scoring weights changed');
  } else if (formType === 'budget') {
    const value = numericValue(data, 'budgetLimit', -1); if (value < 0) return notify('Budget must be zero or greater.', true);
    state.budgetLimit = value; logChange('Budget limit updated', money(value));
  }
  await persist(); render(); notify('Changes saved in this browser.');
});

root.addEventListener('change', async event => {
  const target = event.target as HTMLInputElement | HTMLSelectElement;
  if (['issue-status-filter', 'issue-priority-filter', 'issue-category-filter'].includes(target.id)) { filterSearchResults(); return; }
  if (target.id === 'floor-switcher') { selectedFloorId = target.value; placeMarkerMode = false; render(); }
  else if (target.dataset.issueStatusChange) {
    const issue = state.observations.find(item => item.id === target.dataset.issueStatusChange);
    if (issue) { issue.status = target.value as IssueStatus; logChange('Observation status updated', `${issue.title}: ${issue.status}`); await persist(); render(); notify('Observation status updated.'); }
  } else if (target.dataset.taskStatus) {
    const task = state.tasks.find(item => item.id === target.dataset.taskStatus);
    if (task) { task.status = target.value as TaskStatus; logChange('Improvement progress updated', `${task.title}: ${task.status}`); await persist(); render(); notify('Improvement progress updated.'); }
  } else if (target.id === 'floor-plan-upload') {
    const file = (target as HTMLInputElement).files?.[0]; const floor = state.floors.find(item => item.id === target.dataset.floorId);
    if (!file || !floor) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 3 * 1024 * 1024) { notify('Floor plan must be PNG, JPEG or WebP and no larger than 3 MB.', true); return; }
    floor.planDataUrl = await readFileAsDataUrl(file); logChange('Floor plan imported', `${buildingName(floor.buildingId)} · ${floor.name}`); await persist(); render(); notify('Floor plan stored locally.');
  } else if (target.id === 'theme-setting') {
    document.documentElement.dataset.theme = target.value;
    try { localStorage.setItem('accesslens-theme', target.value); } catch { /* optional preference */ }
  }
});

root.addEventListener('click', async event => {
  const target = event.target as HTMLElement;
  const imageArea = target.closest<HTMLElement>('[data-floor-image]');
  if (!imageArea || !placeMarkerMode) return;
  const image = imageArea.querySelector('img');
  const floor = state.floors.find(item => item.id === imageArea.dataset.floorImage);
  if (!image || !pendingMarkerIssueId || !floor) { notify('Choose a floor image and an observation before placing a marker.', true); placeMarkerMode = false; return; }
  const bounds = image.getBoundingClientRect();
  const x = Math.max(0, Math.min(100, (event.clientX - bounds.left) / bounds.width * 100));
  const y = Math.max(0, Math.min(100, (event.clientY - bounds.top) / bounds.height * 100));
  floor.markers.push({ id: makeId('marker'), observationId: pendingMarkerIssueId, x, y });
  placeMarkerMode = false; logChange('Floor marker placed', observationTitle(pendingMarkerIssueId)); pendingMarkerIssueId = ''; await persist(); render(); notify('Floor marker saved.');
});

orgSwitcher.addEventListener('change', async () => {
  state.selectedOrganisationId = orgSwitcher.value; selectedFloorId = ''; currentPage = 'dashboard'; logChange('Organisation changed', activeOrganisation()?.name ?? ''); await persist(); render();
});
searchInput.addEventListener('input', () => { searchTerm = searchInput.value; filterSearchResults(); });
document.querySelector<HTMLButtonElement>('#theme-toggle')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem('accesslens-theme', next); } catch { /* optional preference */ }
  const setting = document.querySelector<HTMLSelectElement>('#theme-setting'); if (setting) setting.value = next;
});
document.querySelector<HTMLButtonElement>('.user-chip')?.addEventListener('click', () => { currentPage = 'about'; render(); });

async function initialise(): Promise<void> {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    void navigator.serviceWorker.register(new URL('../service-worker.js', import.meta.url)).catch(() => notify('Offline cache could not be installed; the app still works while this page is open.', true));
  }
  const theme = (() => { try { return localStorage.getItem('accesslens-theme') || 'light'; } catch { return 'light'; } })();
  document.documentElement.dataset.theme = theme;
  try {
    const saved = await loadWorkspace();
    if (validateImport(saved)) state = saved;
  } catch { /* fresh local workspace will be used */ }
  render();
}
void initialise();
