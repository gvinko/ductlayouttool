import { Link, Outlet } from 'react-router-dom';
import { Suspense, lazy } from 'react';
// The backup menu (Radix dropdown + JSZip) loads after the page shows.
const BackupMenu = lazy(() => import('@/components/BackupMenu'));
import ThemeToggle from '@/components/ThemeToggle';
import BrandMark from '@/components/BrandMark';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { APP_CONFIG } from '@/config/app.config';
import { ECHO_LOGO } from '@/assets/echoLogo';

export default function OwnerLayout() {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      {/* Navy app bar. Height stays 44px: the drawing toolbar sticks directly under it (top-11). */}
      <header className="dp-noprint sticky top-0 z-40 bg-navy text-white shadow-[0_1px_0_rgb(255_255_255/0.06)]">
        <div className="flex h-[var(--spacing-header)] items-center gap-3 px-3 sm:px-5">
          <Link to="/" className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan">
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-tight">{APP_CONFIG.name}</span>
          </Link>
          <span className="hidden sm:block h-5 w-px bg-white/15" aria-hidden="true" />
          <img src={ECHO_LOGO} alt="Echo Air Conditioning" loading="lazy" decoding="async" className="hidden sm:block h-7 w-auto rounded bg-white px-1" />
          {/* .dark scopes the dark tokens to these controls so they read on navy. */}
          <div className="dark ml-auto flex items-center gap-2 text-foreground">
            <Suspense fallback={<span className="inline-block h-8 w-9" aria-hidden="true" />}><BackupMenu /></Suspense>
            <ThemeToggle className="border-white/15" />
          </div>
        </div>
      </header>
      <main className="flex-1">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
