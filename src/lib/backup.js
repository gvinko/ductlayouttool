import Dexie from 'dexie';
// Backup and restore: every project, level, drawing, plan image and site photo
// in one zip. Restore merges and never replaces a different or newer job: see restorePlan.js.
// JSZip is loaded only when a backup is made or restored, to keep the app's first load small.
const loadZip = () => import('jszip').then((m) => m.default);
import { db } from '@/services/localDb';
import { planRestore } from '@/lib/restorePlan';
import { prepareRestoredFiles } from '@/lib/restoreFiles';
import { restoreSettings, settingsForBackup } from '@/lib/backupSettings';
import { BACKUP_LIMITS, inspectBackupArchive, readBackupEntry, sameAttachment } from '@/lib/backupLimits';

const LAST_KEY = 'ductplanner-last-backup';
const FOLDER_DB = 'ductplanner-settings';
export const BACKUP_EVERY_DAYS = 7;

export function lastBackupAt() {
  try {
    const v = localStorage.getItem(LAST_KEY);
    return v ? new Date(v) : null;
  } catch {
    return null;
  }
}

export function daysSinceBackup() {
  const d = lastBackupAt();
  return d ? Math.floor((Date.now() - d.getTime()) / 86400000) : null;
}

function markBackedUp() {
  try { localStorage.setItem(LAST_KEY, new Date().toISOString()); } catch { /* ignore */ }
}

const pad = (n) => String(n).padStart(2, '0');
export function backupFileName(d = new Date()) {
  return `Ductplanner-backup-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}.zip`;
}


// Read a finished backup back the way a restore would, so a bad one is found now and not when it's needed.
async function checkBackup(blob, manifest) {
  try {
    const entries = await inspectBackupArchive(blob);
    const JSZip = await loadZip();
    const z = await JSZip.loadAsync(await blob.arrayBuffer());
    await readBackupEntry(z.file('backup.json'), entries.get('backup.json'));
    for (const f of manifest.files) {
      if (!entries.has(f.path)) return `the picture “${f.name}” is missing from this computer, so it is not in the backup`;
      await readBackupEntry(z.file(f.path), entries.get(f.path), f.type);
    }
    const keys = new Set(manifest.files.map((f) => f.key));
    for (const row of [...manifest.projects, ...manifest.pages]) {
      for (const field of ['planFile_c', 'sitePhotos_c', 'specDocs_c']) {
        const gone = (row[field] || []).find((m) => m?.key && !keys.has(m.key));
        if (gone) return `“${row.Name || 'a drawing'}” refers to “${gone.name || 'a picture'}”, which is missing from this computer`;
      }
    }
    return '';
  } catch (err) {
    return /limits/.test(err?.message || '') ? 'it is too big to be restored in one go. Delete old site photos or finished jobs, then back up again' : 'it did not read back correctly. Try again';
  }
}

const safe = (s) => String(s || 'untitled').replace(/[\\/:*?"<>|]+/g, '-').trim().slice(0, 60) || 'untitled';

export async function buildBackupZip() {
  const [projects, pages, files] = await Promise.all([db.projects.toArray(), db.plan_pages.toArray(), db.files.toArray()]);
  const manifest = {
    app: 'Ductplanner',
    format: 1,
    exportedAt: new Date().toISOString(),
    counts: { projects: projects.length, levels: pages.length, files: files.length },
    settings: settingsForBackup(),
    projects,
    pages,
    files: files.map(({ key, name, type, size, addedOn }) => ({ key, name, type, size, addedOn, path: `files/${key}` })),
  };
  const JSZip = await loadZip();
  const z = new JSZip();
  z.file('backup.json', JSON.stringify(manifest, null, 1));
  z.file('README.txt',
      'Ductplanner backup\n\nTo restore: open Ductplanner > Backup > Restore from backup, and pick this zip.\n'
      + 'Restoring adds jobs or updates older copies of them; it never removes or replaces other work.\n\n'
      + `Projects: ${projects.length}  Levels: ${pages.length}  Images: ${files.length}\nMade: ${manifest.exportedAt}\n`);
  // A readable copy of each drawing, filed by job, so a single job can be found without the app.
  for (const pg of pages) {
    const proj = projects.find((p) => p.Id === pg.projectId_c);
    z.file(`jobs/${safe(proj?.Name)} (${proj?.Id ?? '?'})/${safe(pg.Name || pg.level_c)} (${pg.Id}).json`, pg.drawingJson_c || '[]');
  }
  for (const f of files) {
    if (f.blob) z.file(`files/${f.key}`, await f.blob.arrayBuffer());
  }
  const blob = await z.generateAsync({ type: 'blob', mimeType: 'application/zip', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  return { blob, manifest, problem: await checkBackup(blob, manifest) };
}

// ---- Optional backup folder (e.g. your Dropbox folder) ----
// Chrome / Edge on a computer can write the zip straight into a folder you pick.
export const canPickFolder = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

function settingsDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(FOLDER_DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore('kv');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function kv(mode, fn) {
  const sdb = await settingsDb();
  return new Promise((resolve, reject) => {
    const tx = sdb.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function getBackupFolder() {
  try { return (await kv('readonly', (s) => s.get('folder'))) || null; } catch { return null; }
}

export async function chooseBackupFolder() {
  const handle = await window.showDirectoryPicker({ id: 'ductplanner-backups', mode: 'readwrite' });
  await kv('readwrite', (s) => s.put(handle, 'folder'));
  return handle;
}

export async function forgetBackupFolder() {
  try { await kv('readwrite', (s) => s.delete('folder')); } catch { /* ignore */ }
}

async function folderWritable(handle, ask) {
  if (!handle?.queryPermission) return false;
  const opts = { mode: 'readwrite' };
  if ((await handle.queryPermission(opts)) === 'granted') return true;
  return ask ? (await handle.requestPermission(opts)) === 'granted' : false;
}

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

// Make a backup. Writes into the chosen folder if there is one (asking for
// permission if needed), otherwise downloads it. Returns where it went.
export async function runBackup({ ask = true } = {}) {
  const { blob, manifest, problem } = await buildBackupZip();
  const name = backupFileName();
  const folder = await getBackupFolder();
  if (folder && (await folderWritable(folder, ask))) {
    const fh = await folder.getFileHandle(name, { create: true });
    const w = await fh.createWritable();
    await w.write(blob);
    await w.close();
    if (!problem) markBackedUp(); // a faulty backup is still saved, but the reminder stays on
    return { where: 'folder', folderName: folder.name, name, manifest, problem };
  }
  if (!ask) return null;
  download(blob, name);
  if (!problem) markBackedUp();
  return { where: 'download', name, manifest, problem };
}

// Weekly: when the app opens and a backup is due, write it to the chosen folder
// quietly if the browser still allows it. Returns null when it could not.
export async function autoBackupIfDue() {
  const days = daysSinceBackup();
  if (days !== null && days < BACKUP_EVERY_DAYS) return null;
  const count = await db.projects.count();
  if (!count) return null;
  try { return await runBackup({ ask: false }); } catch { return null; }
}

export async function restoreBackup(file) {
  const entries = await inspectBackupArchive(file);
  const JSZip = await loadZip();
  const bytes = await file.arrayBuffer();
  const archiveId = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), b => b.toString(16).padStart(2, '0')).join('');
  const z = await JSZip.loadAsync(bytes);
  if (Object.keys(z.files).some((name) => !entries.has(name))) throw new Error('Invalid backup archive entries.');
  const manifestFile = await readBackupEntry(z.file('backup.json'), entries.get('backup.json'));
  const manifest = JSON.parse(await manifestFile.text());
  if (manifest?.app !== 'Ductplanner' || manifest.format !== 1 || !Array.isArray(manifest.projects) || !Array.isArray(manifest.pages) || !Array.isArray(manifest.files)) throw new Error('This zip is not a Ductplanner backup.');
  if (manifest.projects.length + manifest.pages.length + manifest.files.length > BACKUP_LIMITS.entries) throw new Error('Backup has too many records.');
  for (const rows of [manifest.projects, manifest.pages]) {
    const ids = new Set();
    for (const row of rows) {
      if (!Number.isSafeInteger(row?.Id) || row.Id < 1 || ids.has(row.Id)) throw new Error('Invalid or duplicate backup drawing ID.');
      ids.add(row.Id);
    }
  }
  const keys = new Set();
  const fileRows = [];
  for (const f of manifest.files) {
    if (typeof f?.key !== 'string' || !f.key || f.key.includes('/') || keys.has(f.key)) throw new Error('Invalid or duplicate backup attachment key.');
    keys.add(f.key);
    const path = 'files/' + f.key;
    if (f.path && f.path !== path) throw new Error('Invalid backup attachment path.');
    const blob = await readBackupEntry(z.file(path), entries.get(path), f.type || 'image/jpeg');
    fileRows.push({ key: f.key, name: f.name, type: f.type, size: blob.size, addedOn: f.addedOn, blob });
  }
  let summary;
  await db.transaction('rw', db.projects, db.plan_pages, db.files, async () => {
    const planned = planRestore(manifest, { projects: await db.projects.toArray(), pages: await db.plan_pages.toArray() }, archiveId);
    summary = planned.summary;
    // Pictures already here are left alone. A different picture under the same key comes in under a new one,
    // so neither drawing ends up with the wrong plan behind it.
    const here = new Set(await db.files.toCollection().primaryKeys());
    const incoming = [];
    for (const row of fileRows) {
      const existing = here.has(row.key) ? await db.files.get(row.key) : null;
      if (!existing || !(await Dexie.waitFor(sameAttachment(existing.blob, row.blob)))) incoming.push(row);
    }
    const plan = prepareRestoredFiles(planned, incoming, here, () => crypto.randomUUID());
    if (plan.projects.length) await db.projects.bulkPut(plan.projects);
    if (plan.pages.length) await db.plan_pages.bulkPut(plan.pages);
    if (plan.files.length) await db.files.bulkAdd(plan.files);
    for (const row of [...plan.projects, ...plan.pages]) {
      for (const field of ['planFile_c', 'sitePhotos_c', 'specDocs_c']) {
        for (const meta of row[field] || []) {
          if (!(await db.files.get(meta.key))?.blob) throw new Error('Backup is missing referenced attachment: ' + meta.name);
        }
      }
    }
  });
  const settings = restoreSettings(manifest.settings);
  return { ...summary, settings, projects: manifest.projects?.length || 0, levels: manifest.pages?.length || 0, files: fileRows.length, exportedAt: manifest.exportedAt };
}
