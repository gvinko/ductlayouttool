import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import ApperIcon from '@/components/ApperIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useFetch } from '@/hooks/useFetch';
import { sdk } from '@/services/sdk';
import { db } from '@/services/localDb';
import { toast } from 'sonner';

// The drawing editor (and PDF.js) and the delete dialog load only when needed, so the projects list shows quickly.
const DrawingWorkspace = lazy(() => import('@/components/DrawingWorkspace'));
const DeleteProjectDialog = lazy(() => import('@/components/DeleteProjectDialog'));

const PROJECT_FIELDS = ['Id', 'Name', 'suburb_c', 'address_c', 'phone_c', 'revision_c', 'wbJobId_c', 'wbJobRef_c', 'ModifiedOn'];

// WorkBrain opens Ductplanner with ?wbJobId=…&wbJobRef=…&wbCustomer=…&wbSuburb=… (hub contract).
function readWbLaunch() {
  const q = new URLSearchParams(window.location.search);
  const wbJobId = (q.get('wbJobId') || '').trim();
  if (!wbJobId) return null;
  return { wbJobId, wbJobRef: (q.get('wbJobRef') || '').trim(), customer: (q.get('wbCustomer') || '').trim(), suburb: (q.get('wbSuburb') || '').trim() };
}
const PAGE_FIELDS = ['Id', 'Name', 'projectId_c', 'level_c', 'drawingJson_c', 'planFile_c', 'sitePhotos_c', 'ModifiedOn'];

async function fetchProjects() {
  const res = await sdk.table('projects_c').select(PROJECT_FIELDS).all().fetch();
  if (!res.success) throw new Error(res.message);
  return res.data;
}

export const route = {
  path: '/phase1',
  layout: 'owner',
  access: 'authenticated',
};

export const nav = {
  icon: 'DraftingCompass',
  label: 'Projects',
  section: null,
  order: 10,
};

export default function Phase1() {
  const { data, loading, error, run: reloadProjects } = useFetch(fetchProjects, []);
  const projects = data ?? [];
  const [customer, setCustomer] = useState('');
  const [suburb, setSuburb] = useState('');
  const [activePage, setActivePage] = useState(null);
  const [activeProject, setActiveProject] = useState(null);
  const [projectPages, setProjectPages] = useState([]);
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [wbLink, setWbLink] = useState(null);
  const launchDone = useRef(false);
  const [query, setQuery] = useState('');
  const customerRef = useRef(null);
  const { setScreen } = useOutletContext() || {};

  // Tell the app frame what's on screen (title bar + sidebar folds while a drawing is open).
  useEffect(() => {
    setScreen?.(activePage
      ? { title: activeProject?.Name || 'Drawing', subtitle: [activeProject?.address_c, activeProject?.suburb_c].filter(Boolean).join(', '), drawing: true }
      : { title: 'Projects', subtitle: 'Duct layouts, takeoffs and workshop drawings', drawing: false });
  }, [activePage, activeProject, setScreen]);

  // Sidebar "Create project": jump to the form.
  useEffect(() => {
    const go = () => { customerRef.current?.focus(); customerRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); };
    window.addEventListener('dp:new-project', go);
    return () => window.removeEventListener('dp:new-project', go);
  }, []);

  // Most recently worked-on jobs first; the search matches customer, address, suburb, phone or WorkBrain ref.
  const shownProjects = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? projects.filter((p) => [p.Name, p.address_c, p.suburb_c, p.phone_c, p.wbJobRef_c].some((v) => String(v || '').toLowerCase().includes(q)))
      : projects;
    return [...list].sort((a, b) => String(b.ModifiedOn || '').localeCompare(String(a.ModifiedOn || '')));
  }, [projects, query]);

  // Opened from WorkBrain: open the project already linked to that job, else prefill a new one.
  useEffect(() => {
    if (launchDone.current || loading || !data) return;
    launchDone.current = true;
    const launch = readWbLaunch();
    if (!launch) return;
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    const linked = data.find((p) => p.wbJobId_c === launch.wbJobId);
    if (linked) { openProject(linked); return; }
    setWbLink(launch);
    if (launch.customer) setCustomer(launch.customer);
    if (launch.suburb) setSuburb(launch.suburb);
    setMessage(`New project for WorkBrain job ${launch.wbJobRef || launch.wbJobId} — check the details, then New project.`);
  }, [loading, data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Delete a project and its drawing page(s).
  async function deleteProject() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const pagesRes = await sdk.table('plan_pages_c').select(['Id', 'projectId_c']).forProject(deleteTarget.Id).fetch();
      if (!pagesRes.success) throw new Error(pagesRes.message);
      const pageIds = (pagesRes.data || []).filter((row) => String(row.projectId_c) === String(deleteTarget.Id)).map((row) => row.Id);
      if (pageIds.length && !(await sdk.table('plan_pages_c').remove(pageIds)).success) throw new Error('Could not delete project levels');
      const res = await sdk.table('projects_c').remove([deleteTarget.Id]);
      if (res && res.success === false) {
        toast.error('Could not delete the project', { description: (res.messages || []).join(' ') || res.message || 'Please try again.' });
        return;
      }
      toast.success(`Deleted ${deleteTarget.Name}`);
      setDeleteTarget(null);
      await reloadProjects();
    } catch (err) {
      toast.error('Could not delete the project', { description: err?.message || 'Please try again.' });
    } finally {
      setDeleting(false);
    }
  }

  async function createProject(event) {
    event.preventDefault();
    if (!customer.trim() || !suburb.trim()) return;

    const projectRes = await sdk.table('projects_c').create({
      Name: customer.trim(),
      suburb_c: suburb.trim(),
      address_c: address.trim(),
      phone_c: phone.trim(),
      revision_c: 'A',
      ...(wbLink ? { wbJobId_c: wbLink.wbJobId, wbJobRef_c: wbLink.wbJobRef } : {}),
    });
    if (projectRes.messages?.length) {
      setMessage(projectRes.messages.join(' '));
    }
    if (!projectRes.data?.length) return;

    const project = projectRes.data[0];
    const pageRes = await sdk.table('plan_pages_c').create({
      Name: 'Level 1',
      projectId_c: project.Id,
      level_c: 'Level 1',
      drawingJson_c: '[]',
    });
    if (pageRes.messages?.length) {
      setMessage(pageRes.messages.join(' '));
    }
    if (!pageRes.data?.length) return;

    setCustomer('');
    setSuburb('');
    setAddress('');
    setPhone('');
    setWbLink(null);
    setMessage(wbLink ? `Project created ✓ — linked to WorkBrain job ${wbLink.wbJobRef || wbLink.wbJobId}` : 'Project created ✓');
    await reloadProjects();
  }

  async function openProject(project) {
    setMessage('Opening…');
    const res = await sdk.table('plan_pages_c').select(PAGE_FIELDS).forProject(project.Id).fetch();
    if (!res.success) {
      setMessage(res.message || 'Could not load plan pages');
      return;
    }

    let pages = res.data.filter((row) => String(row.projectId_c) === String(project.Id)).sort((a, b) => a.Id - b.Id);
    if (!pages.length) {
      const created = await sdk.table('plan_pages_c').create({
        Name: 'Level 1',
        projectId_c: project.Id,
        level_c: 'Level 1',
        drawingJson_c: '[]',
      });
      if (created.messages?.length) setMessage(created.messages.join(' '));
      if (!created.data?.length) return;
      pages = [created.data[0]];
    }

    setMessage('');
    setActiveProject(project);
    setProjectPages(pages);
    setActivePage(pages[0]);
  }

  // Each floor level is its own drawing page. Re-read from the server so plan / photo links are fresh.
  async function switchLevel(pageId) {
    if (!activeProject) return;
    const res = await sdk.table('plan_pages_c').select(PAGE_FIELDS).forProject(activeProject.Id).fetch();
    const pages = res.success
      ? res.data.filter((row) => String(row.projectId_c) === String(activeProject.Id)).sort((a, b) => a.Id - b.Id)
      : projectPages;
    const next = pages.find((p) => String(p.Id) === String(pageId));
    if (!next) {
      toast.error('Could not open that level', { description: res.message || 'Please try again.' });
      return;
    }
    setProjectPages(pages);
    setActivePage(next);
  }

  async function addLevel(name) {
    if (!activeProject) return;
    const created = await sdk.table('plan_pages_c').create({
      Name: name,
      projectId_c: activeProject.Id,
      level_c: name,
      drawingJson_c: '[]',
    });
    if (!created.data?.length) {
      toast.error('Could not add the level', { description: (created.messages || []).join(' ') || 'Please try again.' });
      return;
    }
    const page = created.data[0];
    setProjectPages((current) => [...current, page]);
    setActivePage(page);
    toast.success(`${name} added`, { description: 'Load its plan or sketch it. Switch levels from the drop-down at the top.' });
  }

  async function saveDrawing(drawingJson, planFiles, photoFiles, bom) {
    if (!activePage) return false;
    const record = { Id: activePage.Id, drawingJson_c: drawingJson };
    if (bom) record.bom_c = bom;
    if (Array.isArray(planFiles)) record.planFile_c = sdk.storage.toUpdateFormat(planFiles);
    if (Array.isArray(photoFiles)) record.sitePhotos_c = sdk.storage.toUpdateFormat(photoFiles);
    const res = await sdk.table('plan_pages_c').update(record);
    if (res.messages?.length) setMessage(res.messages.join(' '));
    if (!res.data?.length) return false;
    const saved = res.data[0] || {};
    const patch = { drawingJson_c: drawingJson, ...(bom ? { bom_c: bom } : {}), ModifiedOn: saved.ModifiedOn || new Date().toISOString() };
    setActivePage((current) => current?.Id === record.Id ? { ...current, ...patch } : current);
    setProjectPages((current) => current.map((p) => (p.Id === activePage.Id ? { ...p, ...patch } : p)));
    return true;
  }

  // A multi-page PDF: each extra page becomes a new level with that page as its plan.
  async function addLevelsWithPlans(list) {
    if (!activeProject) return 0;
    const made = [];
    for (const { name, file, sheet, planText } of list) {
      const up = await sdk.storage.upload(file);
      const res = await sdk.table('plan_pages_c').create({
        Name: name,
        projectId_c: activeProject.Id,
        level_c: name,
        drawingJson_c: sheet ? JSON.stringify({ items: [], connections: [], joins: [], sketch: [], scale: null, sheet }) : '[]',
        planFile_c: sdk.storage.toUpdateFormat([up]),
        planText_c: planText || '',
      });
      if (res.data?.length) made.push(res.data[0]);
    }
    if (made.length) setProjectPages((current) => [...current, ...made]);
    return made.length;
  }

  // Spec PDFs for the whole project: [{ id, key, name, pages, … }]. removedKeys: their files to delete.
  async function saveDocs(list, removedKeys = []) {
    if (!activeProject) return false;
    const res = await sdk.table('projects_c').update({ Id: activeProject.Id, specDocs_c: list });
    if (!res.data?.length) { toast.error('Could not save the spec', { description: (res.messages || []).join(' ') }); return false; }
    if (removedKeys.length) { try { await db.files.bulkDelete(removedKeys); } catch { /* left in storage, harmless */ } }
    setActiveProject((current) => ({ ...current, specDocs_c: list }));
    return true;
  }

  // Text from a level's plan PDF, for spec & plan search.
  async function savePageText(pageId, text) {
    await sdk.table('plan_pages_c').update({ Id: pageId, planText_c: text || '' });
    setProjectPages((current) => current.map((p) => (p.Id === pageId ? { ...p, planText_c: text || '' } : p)));
  }

  // Save customer / job details edited from inside the drawing.
  async function saveProject(patch) {
    if (!activeProject) return false;
    const res = await sdk.table('projects_c').update({
      Id: activeProject.Id,
      Name: (patch.Name || '').trim() || activeProject.Name,
      address_c: (patch.address_c || '').trim(),
      suburb_c: (patch.suburb_c || '').trim(),
      phone_c: (patch.phone_c || '').trim(),
    });
    if (!res.data?.length) {
      if (res.messages?.length) toast.error(res.messages[0]);
      return false;
    }
    setActiveProject((current) => ({ ...current, ...res.data[0] }));
    reloadProjects();
    return true;
  }

  if (activePage) {
    return (
      <Suspense fallback={<div className="h-screen grid place-items-center bg-background text-muted-foreground text-sm">Opening drawing…</div>}>
      <DrawingWorkspace
        key={activePage.Id}
        page={activePage}
        project={activeProject}
        levels={projectPages}
        onSwitchLevel={switchLevel}
        onAddLevel={addLevel}
        onAddLevelsWithPlans={addLevelsWithPlans}
        onSaveDocs={saveDocs}
        onSavePageText={savePageText}
        onSave={saveDrawing}
        onSaveProject={saveProject}
        onBack={() => { setActivePage(null); setActiveProject(null); setProjectPages([]); }}
      />
      </Suspense>
    );
  }

  const weekAgo = Date.now() - 7 * 86400000;
  const updatedThisWeek = projects.filter((p) => new Date(p.ModifiedOn || 0).getTime() > weekAgo).length;
  const backupDays = daysSinceLastBackup();

  return (
    <div className="min-h-full bg-background text-foreground">
      <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Summary">
          <StatCard label="Projects" value={loading ? '–' : projects.length} note="On this computer" icon="DraftingCompass" tone="blue" />
          <StatCard label="Updated this week" value={loading ? '–' : updatedThisWeek} note="Drawings changed in 7 days" icon="PenTool" tone="green" />
          <StatCard
            label="Last backup"
            value={backupDays === null ? 'Never' : backupDays === 0 ? 'Today' : `${backupDays} d`}
            note={backupDays === null || backupDays >= 7 ? 'Back up from the menu' : 'Backed up this week'}
            icon="ShieldCheck"
            tone={backupDays === null || backupDays >= 7 ? 'amber' : 'green'}
          />
          <StatCard label="Works offline" value="Yes" note="No login, no cloud" icon="WifiOff" tone="violet" />
        </section>

        <section className="rounded-lg border border-border bg-card p-5 shadow-sm">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold">New project</h2>
            <p className="text-sm text-muted-foreground">Starts with a Level 1 drawing. Customer and suburb are required.</p>
          </div>
          <form onSubmit={createProject} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.2fr_1.6fr_1fr_1fr_auto]">
            <Field label="Customer"><Input ref={customerRef} value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="Customer name" /></Field>
            <Field label="Street address"><Input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Street address" /></Field>
            <Field label="Suburb"><Input value={suburb} onChange={(event) => setSuburb(event.target.value)} placeholder="Suburb" /></Field>
            <Field label="Phone"><Input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" /></Field>
            <div className="flex items-end">
              <Button type="submit" disabled={!customer.trim() || !suburb.trim()} className="h-9 w-full font-semibold">
                <ApperIcon name="Plus" size={16} />
                New project
              </Button>
            </div>
          </form>
          {message && <p className="mt-3 text-sm text-muted-foreground" role="status">{message}</p>}
        </section>

        <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
          <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3.5">
            <h2 className="mr-auto text-base font-semibold">Jobs</h2>
            <div className="relative w-full sm:w-64">
              <ApperIcon name="Search" size={15} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search jobs" aria-label="Find a project" className="pl-8" />
            </div>
            <Button variant="outline" size="sm" onClick={reloadProjects} className="h-9">
              <ApperIcon name="RefreshCw" size={14} />
              Refresh
            </Button>
          </div>

          {loading && (
            <div className="divide-y divide-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="flex gap-4 p-4">
                  <div className="h-4 w-1/4 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
                </div>
              ))}
            </div>
          )}
          {!loading && error && (
            <div className="space-y-3 p-6 text-sm text-destructive">
              <p>Projects didn't load: {String(error.message || error)}</p>
              <Button variant="outline" size="sm" onClick={reloadProjects}>Try again</Button>
            </div>
          )}
          {!loading && !error && projects.length === 0 && (
            <div className="p-10 text-center">
              <span className="mx-auto mb-3 flex size-11 items-center justify-center rounded-lg bg-primary/10 text-primary"><ApperIcon name="DraftingCompass" size={22} /></span>
              <p className="font-medium">No projects yet</p>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">Fill in the customer and suburb above, then New project. To bring jobs across from another address, use Backup → Restore from backup.</p>
            </div>
          )}
          {!loading && !error && projects.length > 0 && shownProjects.length === 0 && (
            <div className="p-6 text-sm text-muted-foreground">
              Nothing matches "{query}". Check the spelling, or <button type="button" className="font-medium text-primary hover:underline" onClick={() => setQuery('')}>show all projects</button>.
            </div>
          )}
          {!loading && !error && shownProjects.length > 0 && (
            <>
              <div className="hidden grid-cols-[2fr_2fr_1.2fr_80px_96px_40px] gap-4 border-b border-border bg-muted/50 px-5 py-2.5 text-xs font-medium uppercase tracking-wide text-muted-foreground md:grid">
                <span>Customer</span><span>Address</span><span>Suburb</span><span>Status</span><span className="text-right">Updated</span><span />
              </div>
              <ul className="divide-y divide-border">
                {shownProjects.map((project) => (
                  <li key={project.Id} className="group relative grid grid-cols-[1fr_40px] items-center gap-x-4 gap-y-0.5 px-5 py-3 transition-colors hover:bg-muted/60 md:grid-cols-[2fr_2fr_1.2fr_80px_96px_40px]">
                    <button
                      type="button"
                      onClick={() => openProject(project)}
                      className="min-w-0 rounded-sm text-left font-semibold text-foreground after:absolute after:inset-0 after:content-[''] group-hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <span className="block truncate">{project.Name}</span>
                      {project.wbJobRef_c && <span className="block text-xs font-normal text-muted-foreground">WorkBrain {project.wbJobRef_c}</span>}
                    </button>
                    <span className="hidden truncate text-sm text-muted-foreground md:block">{project.address_c || '—'}{project.phone_c ? <span className="block text-xs">{project.phone_c}</span> : null}</span>
                    <span className="hidden truncate text-sm md:block">{project.suburb_c}</span>
                    <span className="hidden md:block"><span className="inline-flex items-center rounded-full bg-success-muted px-2 py-0.5 text-xs font-semibold text-success">Rev {project.revision_c || 'A'}</span></span>
                    <span className="tabular hidden text-right text-sm text-muted-foreground md:block">{formatDay(project.ModifiedOn)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative z-10 row-span-2 size-8 justify-self-end text-muted-foreground hover:text-destructive md:col-start-6 md:row-span-1"
                      aria-label={`Delete ${project.Name}`}
                      title="Delete project"
                      onClick={() => setDeleteTarget(project)}
                    >
                      <ApperIcon name="Trash2" size={16} />
                    </Button>
                    <span className="col-start-1 truncate text-xs text-muted-foreground md:hidden">
                      {[project.address_c, project.suburb_c].filter(Boolean).join(', ')} · rev {project.revision_c || 'A'}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      {deleteTarget && (
        <Suspense fallback={null}>
          <DeleteProjectDialog target={deleteTarget} deleting={deleting} onClose={() => setDeleteTarget(null)} onConfirm={deleteProject} />
        </Suspense>
      )}
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
      {label}
      {children}
    </label>
  );
}

function formatDay(value) {
  if (!value) return '—';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return d.toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : '2-digit' });
}

const TONES = {
  blue: 'bg-primary/10 text-primary',
  green: 'bg-success-muted text-success',
  amber: 'bg-warning-muted text-warning',
  violet: 'bg-violet-500/10 text-violet-600 dark:text-violet-300',
};

function StatCard({ label, value, note, icon, tone }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-lg border border-border bg-card p-4 shadow-sm">
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="tabular mt-1 text-2xl font-bold tracking-tight">{value}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">{note}</p>
      </div>
      <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${TONES[tone]}`}><ApperIcon name={icon} size={19} /></span>
    </div>
  );
}

// Same key lib/backup.js writes; read here so the first load doesn't pull in the backup code.
function daysSinceLastBackup() {
  try {
    const v = localStorage.getItem('ductplanner-last-backup');
    return v ? Math.floor((Date.now() - new Date(v).getTime()) / 86400000) : null;
  } catch {
    return null;
  }
}
