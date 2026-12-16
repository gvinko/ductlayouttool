import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { LOGO_MAX_CHARS, abnValid, cleanCompany, getCompany, profileFile, readProfileFile, saveCompany } from '@/lib/companyProfile';

// Redraw the picked picture at print size. This also drops anything hidden in the file (location, comments).
async function logoFrom(file) {
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Use a PNG, JPG or WebP picture.');
  const img = await createImageBitmap(file);
  for (const max of [800, 500, 300]) {
    const k = Math.min(1, max / img.width, max / 2 / img.height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.width * k));
    canvas.height = Math.max(1, Math.round(img.height * k));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const out = canvas.toDataURL('image/png');
    if (out.length <= LOGO_MAX_CHARS) return out;
  }
  throw new Error('That picture is too detailed. Try a simpler logo.');
}

function Field({ label, value, onChange, type = 'text', note, wide }) {
  return (
    <label className={`flex flex-col gap-1 text-xs ${wide ? 'sm:col-span-2' : ''}`}>
      <span className="font-medium text-muted-foreground">{label}</span>
      <Input className="h-10" type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      {note && <span className="text-[11px] text-warning">{note}</span>}
    </label>
  );
}

const PRINT = [['showLogo', 'Logo'], ['showContact', 'Address, phone and email'], ['showAbn', 'ABN'], ['showDesigner', 'Drawn by']];

export default function CompanyDialog({ open, onOpenChange }) {
  const [c, setC] = useState(getCompany);
  const logoRef = useRef(null);
  const fileRef = useRef(null);
  useEffect(() => { if (open) setC(getCompany()); }, [open]);

  const set = (key) => (value) => setC((v) => ({ ...v, [key]: value }));
  const setIn = (part, key) => (value) => setC((v) => ({ ...v, [part]: { ...v[part], [key]: value } }));
  const own = [...c.units.ducted, ...c.units.split].reduce((n, g) => n + g.models.length, 0);
  const badAbn = c.abn.trim() && !abnValid(c.abn);
  const badLink = c.takeoffUrl.trim() && !cleanCompany(c).takeoffUrl;

  async function pickLogo(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try { set('logo')(await logoFrom(file)); } catch (err) { toast.error('Logo not added', { description: err?.message || 'Try another picture.' }); }
  }

  async function openFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw new Error('That file is too big to be a company file.');
      setC(readProfileFile(await file.text()));
      toast.message('Company file opened', { description: 'Check the details, then Save.' });
    } catch (err) { toast.error('Could not open it', { description: err.message }); }
  }

  function saveFile() {
    const url = URL.createObjectURL(new Blob([profileFile(c)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(c.name || 'Company').replace(/[^\w -]+/g, '').trim() || 'Company'} - Ductplanner company file.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function save() {
    if (!saveCompany(c)) { toast.error('Not saved', { description: 'This browser has no room or is blocking storage. Try a smaller logo.' }); return; }
    toast.success('Company details saved', { description: 'New prints and PDFs use them straight away.' });
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92svh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Company details</DialogTitle>
          <DialogDescription>Printed on drawings, schedules and pick slips. Kept on this computer and in your backups.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center gap-3 sm:col-span-2">
            <div className="flex h-16 w-32 shrink-0 items-center justify-center rounded-md border border-border bg-white p-1">
              {c.logo ? <img src={c.logo} alt="Company logo" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-slate-500">No logo</span>}
            </div>
            <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={pickLogo} aria-label="Logo picture" />
            <Button type="button" variant="outline" size="sm" onClick={() => logoRef.current?.click()}>{c.logo ? 'Change logo' : 'Add logo'}</Button>
            {c.logo && <Button type="button" variant="ghost" size="sm" onClick={() => set('logo')('')}>Remove</Button>}
          </div>
          <Field label="Company name" value={c.name} onChange={set('name')} />
          <Field label="ABN" value={c.abn} onChange={set('abn')} note={badAbn ? 'This isn’t a valid ABN. Check the 11 digits.' : ''} />
          <Field label="Address" value={c.address} onChange={set('address')} wide />
          <Field label="Phone" type="tel" value={c.phone} onChange={set('phone')} />
          <Field label="Email" type="email" value={c.email} onChange={set('email')} />
        </div>

        <section className="space-y-3 border-t border-border pt-3">
          <h3 className="text-sm font-semibold">Drawn by</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name" value={c.designer.name} onChange={setIn('designer', 'name')} />
            <Field label="Role" value={c.designer.role} onChange={setIn('designer', 'role')} />
            <Field label="Mobile" type="tel" value={c.designer.phone} onChange={setIn('designer', 'phone')} />
            <Field label="Email" type="email" value={c.designer.email} onChange={setIn('designer', 'email')} />
          </div>
        </section>

        <section className="space-y-3 border-t border-border pt-3">
          <h3 className="text-sm font-semibold">On the PDF</h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {PRINT.map(([key, label]) => (
              <label key={key} className="flex min-h-8 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4" checked={c.pdf[key]} onChange={(event) => setIn('pdf', key)(event.target.checked)} />
                {label}
              </label>
            ))}
            <label className="flex min-h-8 items-center gap-2 text-sm">
              <input type="color" className="size-7 rounded border border-border bg-transparent p-0" value={c.pdf.accent} onChange={(event) => setIn('pdf', 'accent')(event.target.value)} />
              Title block colour
            </label>
          </div>
          <Field label="Note at the foot of each drawing" value={c.pdf.footer} onChange={setIn('pdf', 'footer')} />
        </section>

        <section className="space-y-3 border-t border-border pt-3">
          <h3 className="text-sm font-semibold">Connections</h3>
          <Field label="Pricing app address (optional)" type="url" value={c.takeoffUrl} onChange={set('takeoffUrl')} note={badLink ? 'Use a full address starting with https://' : ''} />
          <p className="text-xs text-muted-foreground">{own ? `${own} of your own unit models are listed ahead of the built-in ones.` : 'A company file can also carry your own list of unit models.'}</p>
        </section>

        <DialogFooter className="gap-2 sm:justify-between">
          <div className="flex gap-2">
            <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={openFile} aria-label="Company file" />
            <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()}>Open company file</Button>
            <Button type="button" variant="outline" size="sm" onClick={saveFile}>Save company file</Button>
          </div>
          <Button type="button" disabled={!!badLink} onClick={save}>Save details</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
