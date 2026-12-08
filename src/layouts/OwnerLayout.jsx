import { Link, Outlet } from 'react-router-dom';
import { Suspense, lazy, useState } from 'react';
import { FolderOpen, PanelLeftClose, PanelLeftOpen, Plus } from 'lucide-react';
// The backup menu (Radix dropdown + JSZip) loads after the page shows.
const BackupMenu = lazy(() => import('@/components/BackupMenu'));
import ThemeToggle from '@/components/ThemeToggle';
import BrandMark from '@/components/BrandMark';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { APP_CONFIG } from '@/config/app.config';
import { ECHO_LOGO } from '@/assets/echoLogo';

// App frame: white sidebar on the left, page title bar on top (44px high: the drawing
// toolbars stick directly under it at top-11 / top-[90px]).
// Pages tell the frame what's open through the outlet context: setScreen({ title, drawing }).
// While a drawing is open the sidebar folds to icons and offers nothing that leaves the
// drawing, so unsaved work only ever closes through the drawing's own Projects button.
export default function OwnerLayout() {
  const [screen, setScreen] = useState({ title: 'Projects', subtitle: '', drawing: false });
  const [folded, setFolded] = useState(false);
  const narrow = folded || screen.drawing;

  return (
    <div className="flex min-h-svh bg-background">
      <aside
        className={`dp-noprint sticky top-0 z-40 hidden md:flex h-svh shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 ${narrow ? 'w-[60px]' : 'w-60'}`}
        aria-label="App menu"
      >
        <div className={`flex h-[var(--spacing-header)] items-center gap-2 border-b border-border ${narrow ? 'justify-center' : 'px-4'}`}>
          <Link to="/" className="flex items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={APP_CONFIG.name}>
            <BrandMark className="size-7" />
            {!narrow && <span className="text-[15px] font-bold tracking-tight text-foreground">{APP_CONFIG.name}</span>}
          </Link>
        </div>

        <nav className="flex flex-1 flex-col gap-1 p-2.5">
          {!screen.drawing && (
            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('dp:new-project'))}
              title={narrow ? 'Create project' : undefined}
              aria-label="Create project"
              className={`mb-2 flex items-center gap-2 rounded-md bg-primary text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${narrow ? 'size-10 justify-center self-center' : 'h-9 px-3'}`}
            >
              <Plus size={17} strokeWidth={2.4} aria-hidden="true" />
              {!narrow && 'Create project'}
            </button>
          )}
          <SideItem icon={FolderOpen} label={screen.drawing ? 'Drawing open' : 'Projects'} active narrow={narrow} />
          {!narrow && screen.drawing === false && (
            <p className="mt-auto px-2.5 pb-1 text-[11px] leading-snug text-muted-foreground">Everything saves on this computer. Back up weekly.</p>
          )}
        </nav>

        <div className={`flex flex-col gap-2 border-t border-border p-2.5 ${narrow ? 'items-center' : ''}`}>
          <Suspense fallback={<span className="block h-9" aria-hidden="true" />}><BackupMenu full collapsed={narrow} /></Suspense>
          {!narrow && <ThemeToggle className="self-start" />}
          {!narrow && <img src={ECHO_LOGO} alt="Echo Air Conditioning" loading="lazy" decoding="async" className="mt-1 h-9 w-auto self-start rounded bg-white px-1" />}
          {!screen.drawing && (
            <button
              type="button"
              onClick={() => setFolded((f) => !f)}
              className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={folded ? 'Expand menu' : 'Collapse menu'}
            >
              {folded ? <PanelLeftOpen size={16} /> : <><PanelLeftClose size={16} /> Collapse</>}
            </button>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="dp-noprint sticky top-0 z-40 flex h-[var(--spacing-header)] items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
          <Link to="/" className="md:hidden flex items-center" aria-label={APP_CONFIG.name}><BrandMark className="size-7" /></Link>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold text-foreground">{screen.title}</h1>
          </div>
          {screen.subtitle && <span className="hidden truncate text-sm text-muted-foreground sm:block">{screen.subtitle}</span>}
          {/* Phones have no sidebar: backup and theme live up here. */}
          <div className="ml-auto flex items-center gap-2 md:hidden">
            <Suspense fallback={<span className="inline-block h-8 w-9" aria-hidden="true" />}><BackupMenu /></Suspense>
          </div>
        </header>
        <main className="flex-1 min-w-0">
          <ErrorBoundary>
            <Outlet context={{ setScreen }} />
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
}

function SideItem({ icon: Icon, label, active, narrow }) {
  return (
    <span
      title={narrow ? label : undefined}
      aria-current={active ? 'page' : undefined}
      className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium ${narrow ? 'justify-center' : ''} ${active ? 'bg-primary/10 text-primary' : 'text-muted-foreground'}`}
    >
      <Icon size={17} aria-hidden="true" />
      {!narrow && label}
    </span>
  );
}
