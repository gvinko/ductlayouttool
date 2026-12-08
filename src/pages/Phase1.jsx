import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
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

  return (
    <div className="min-h-full bg-background text-foreground">
      {/* Navy band: page title, plus the new-project form sitting across its lower edge. */}
      <section className="relative overflow-hidden bg-navy text-white">
        <DuctRunArt />
        <div className="relative max-w-6xl mx-auto px-5 pt-8 pb-24 sm:pt-10">
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Projects</h1>
          <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-white/70">
            Duct layouts, takeoffs and workshop drawings for every Echo job. Everything saves on this computer.
          </p>
          {!loading && !error && (
            <p className="mt-4 text-sm text-white/60 tabular">
              <span className="font-semibold text-cyan">{projects.length}</span> {projects.length === 1 ? 'project' : 'projects'} on this computer
            </p>
          )}
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-5 -mt-16 pb-10 space-y-8 relative">
        <section className="rounded-lg border border-border bg-card p-5 shadow-lg">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
            <h2 className="text-base font-semibold">New project</h2>
            <p className="text-sm text-muted-foreground">Starts with a Level 1 drawing. Customer and suburb are required.</p>
          </div>
          <form onSubmit={createProject} className="grid sm:grid-cols-2 lg:grid-cols-[1.2fr_1.6fr_1fr_1fr_auto] gap-3">
            <Field label="Customer"><Input value={customer} onChange={(event) => setCustomer(event.target.value)} placeholder="Customer name" /></Field>
            <Field label="Street address"><Input value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Street address" /></Field>
            <Field label="Suburb"><Input value={suburb} onChange={(event) => setSuburb(event.target.value)} placeholder="Suburb" /></Field>
            <Field label="Phone"><Input type="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="Phone" /></Field>
            <div className="flex items-end">
              <Button type="submit" disabled={!customer.trim() || !suburb.trim()} className="w-full h-9 bg-cyan text-cyan-ink font-semibold hover:bg-cyan/85">
                <ApperIcon name="Plus" size={16} />
                New project
              </Button>
            </div>
          </form>
          {message && <p className="text-sm text-muted-foreground mt-3" role="status">{message}</p>}
        </section>

        <section>
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <h2 className="text-lg font-semibold mr-auto">Jobs</h2>
            <div className="relative w-full sm:w-72">
              <ApperIcon name="Search" size={15} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
              <Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a customer, street or suburb" aria-label="Find a project" className="pl-8 bg-card" />
            </div>
            <Button variant="outline" size="sm" onClick={reloadProjects} className="h-9">
              <ApperIcon name="RefreshCw" size={14} />
              Refresh
            </Button>
          </div>

          {loading && (
            <div className="rounded-lg border border-border bg-card divide-y divide-border">
              {[0, 1, 2].map((i) => (
                <div key={i} className="p-4 flex gap-4">
                  <div className="h-4 w-1/4 rounded bg-muted animate-pulse" />
                  <div className="h-4 w-1/3 rounded bg-muted animate-pulse" />
                </div>
              ))}
            </div>
          )}
          {!loading && error && (
            <div className="rounded-lg border border-destructive bg-card p-6 text-sm text-destructive space-y-3">
              <p>Projects didn't load: {String(error.message || error)}</p>
              <Button variant="outline" size="sm" onClick={reloadProjects}>Try again</Button>
            </div>
          )}
          {!loading && !error && projects.length === 0 && (
            <div className="rounded-lg border border-dashed border-input bg-card p-10 text-center">
              <ApperIcon name="DraftingCompass" size={28} className="mx-auto mb-2 text-primary" />
              <p className="font-medium">No projects yet</p>
              <p className="text-sm text-muted-foreground mt-1">Fill in the customer and suburb above, then New project. To bring jobs across from another address, use Backup → Restore from backup.</p>
            </div>
          )}
          {!loading && !error && projects.length > 0 && shownProjects.length === 0 && (
            <div className="rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground">
              Nothing matches "{query}". Check the spelling, or <button type="button" className="text-primary font-medium hover:underline" onClick={() => setQuery('')}>show all projects</button>.
            </div>
          )}
          {!loading && !error && shownProjects.length > 0 && (
            <div className="rounded-lg border border-border bg-card shadow-sm overflow-hidden">
              <div className="hidden md:grid grid-cols-[2fr_2fr_1.2fr_auto_auto_40px] gap-4 px-4 py-2 border-b border-border bg-muted/60 text-xs font-medium text-muted-foreground">
                <span>Customer</span><span>Address</span><span>Suburb</span><span className="w-12 text-center">Rev</span><span className="w-24 text-right">Updated</span><span />
              </div>
              <ul className="divide-y divide-border">
                {shownProjects.map((project) => (
                  <li key={project.Id} className="group relative grid grid-cols-[1fr_40px] md:grid-cols-[2fr_2fr_1.2fr_auto_auto_40px] items-center gap-x-4 gap-y-0.5 px-4 py-3 hover:bg-accent/50 transition-colors">
                    <button
                      type="button"
                      onClick={() => openProject(project)}
                      className="text-left min-w-0 font-semibold text-foreground group-hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-sm after:absolute after:inset-0 after:content-['']"
                    >
                      <span className="block truncate">{project.Name}</span>
                      {project.wbJobRef_c && <span className="block text-xs font-normal text-muted-foreground">WorkBrain {project.wbJobRef_c}</span>}
                    </button>
                    <span className="hidden md:block truncate text-sm text-muted-foreground">{project.address_c || '—'}{project.phone_c ? <span className="block text-xs">{project.phone_c}</span> : null}</span>
                    <span className="hidden md:block truncate text-sm">{project.suburb_c}</span>
                    <span className="hidden md:flex w-12 justify-center"><span className="rounded bg-secondary px-1.5 py-0.5 text-xs font-semibold text-secondary-foreground">{project.revision_c || 'A'}</span></span>
                    <span className="hidden md:block w-24 text-right text-sm text-muted-foreground tabular">{formatDay(project.ModifiedOn)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="relative z-10 size-8 justify-self-end text-muted-foreground hover:text-destructive row-span-2 md:row-span-1 md:col-start-6"
                      aria-label={`Delete ${project.Name}`}
                      title="Delete project"
                      onClick={() => setDeleteTarget(project)}
                    >
                      <ApperIcon name="Trash2" size={16} />
                    </Button>
                    <span className="md:hidden col-start-1 text-xs text-muted-foreground truncate">
                      {[project.address_c, project.suburb_c].filter(Boolean).join(', ')} · rev {project.revision_c || 'A'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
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

// Faint supply trunk with takeoffs and diffusers, drawn across the navy band.
function DuctRunArt() {
  return (
    <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 1200 260" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <g fill="none" stroke="#00CCFF" strokeOpacity="0.22" strokeWidth="2">
        <rect x="560" y="120" width="70" height="44" rx="3" />
        <path d="M630 142h420" strokeWidth="14" strokeOpacity="0.10" />
        <path d="M630 142h420" />
        <path d="M720 142v-70M840 142v78M960 142v-70M1050 142h90" strokeDasharray="6 6" />
        {[[720, 60], [840, 232], [960, 60], [1150, 142]].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <rect x={x - 14} y={y - 14} width="28" height="28" rx="2" />
            <path d={`M${x - 14} ${y - 14}l28 28M${x + 14} ${y - 14}l-28 28`} strokeOpacity="0.14" />
          </g>
        ))}
      </g>
      <g fill="#0181FC" fillOpacity="0.35">
        <circle cx="720" cy="142" r="3" /><circle cx="840" cy="142" r="3" /><circle cx="960" cy="142" r="3" />
      </g>
    </svg>
  );
}
