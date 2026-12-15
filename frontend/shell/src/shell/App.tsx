import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronDown,
  Home,
  LayoutGrid,
  Loader2,
  LogOut,
  Menu,
  MessageSquare,
  RefreshCw,
  User,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { fetchShellRegistry } from '@modules/registry';
import { useLang } from '@smartcity/design/src/i18n';
import { BrandLogo, BrandMark } from '@smartcity/design/src/brand';
import { useResidentDark } from '@smartcity/design/src/theme';
import { useAlertCounts } from '@smartcity/design/src/alerts';
import { ALL_ROLES, filterManifestForRole, getDefaultPathForRole } from '@modules/access';
import {
  createRemoteAppComponent,
  loadRemoteManifest,
} from '@shell/federation/remoteLoader';
import { ErrorBoundary } from '@shell/components/ErrorBoundary';
import { SignInPage } from '@shell/components/SignInPage';
import { StaffPage } from '@shell/components/StaffPage';
import {
  STORAGE_DEMO_PREVIEW_KEY,
  STORAGE_ROLE_KEY,
  STORAGE_SESSION_PHONE_KEY,
  checkSession,
  clearSession,
  saveSession,
  storedToken,
  type IAuthSession,
} from '@modules/session';
import type {
  ILoadedModule,
  IRemoteModuleConfig,
  IShellRegistryResponse,
  UserRole,
} from '@/types';

/** The role saved with the last session the server confirmed. Only used for the first paint; the server's answer replaces it. */
const readInitialRole = (): UserRole => {
  const saved = window.localStorage.getItem(STORAGE_ROLE_KEY);
  const valid = ALL_ROLES.find((item) => item.role === saved);
  return valid ? valid.role : 'CITIZEN';
};

const readSessionBadge = (): string | null => {
  const phone = window.localStorage.getItem(STORAGE_SESSION_PHONE_KEY);
  return phone && phone.trim().length > 0 ? phone : null;
};

type AuthState = 'checking' | 'signed-in' | 'signed-out';

const STAFF_PAGE_PATH = '/staff';

const initials = (label: string): string =>
  label
    .split(/[\s/]+/)
    .filter((w) => /^[A-Za-z]/.test(w))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');

/** The staff Alerts menu item shows how many alerts the API has open, the same ones its page lists. */
const ALERTS_MENU_ID = 'overview-alerts';

/** Other menu items that count the open alerts of one kind. */
const KIND_MENU: Record<string, string> = { 'power-alarms': 'energy' };

function AlertsCount({ kind }: { kind?: string }): React.ReactElement | null {
  const counts = useAlertCounts();
  if (kind) {
    const n = counts?.byKind?.[kind] ?? 0;
    return n > 0 ? <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-medium text-ink">{n}</span> : null;
  }
  if (!counts || counts.open === 0) {
    return null;
  }
  const act = counts.act > 0;
  return (
    <span
      title={act ? `${counts.open} open, ${counts.act} need action now` : `${counts.open} open`}
      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${act ? 'bg-act-bg text-act' : 'bg-raised text-ink'}`}
    >
      {counts.open}
    </span>
  );
}

/** Residents use the city from their phones: five tabs instead of every app's menu. */
const RESIDENT_ROLES: UserRole[] = ['CITIZEN', 'BUSINESS_OWNER'];

interface IResidentTab {
  id: 'home' | 'services' | 'report' | 'voice' | 'me';
  title: string;
  /** Fits under an icon on a 320 px phone. */
  path: string;
  icon: LucideIcon;
}

const RESIDENT_TABS: IResidentTab[] = [
  { id: 'home', title: 'Home', path: '/citizen', icon: Home },
  { id: 'services', title: 'Services', path: '/citizen/services', icon: LayoutGrid },
  { id: 'report', title: 'Report', path: '/citizen/report', icon: Camera },
  { id: 'voice', title: 'Have your say', path: '/community', icon: MessageSquare },
  { id: 'me', title: 'Me', path: '/citizen/me', icon: User },
];

/** Which tab a page belongs to. Every service a resident opens from Services keeps Services lit. */
const residentTabFor = (pathname: string): IResidentTab['id'] => {
  if (/\/report\/?$/.test(pathname)) return 'report';
  if (pathname.startsWith('/community')) return 'voice';
  // Me and the settings pages opened from it.
  if (['/citizen/me', '/citizen/sms', '/citizen/no-smartphone'].some((p) => pathname.startsWith(p))) return 'me';
  if (
    pathname === '/citizen' ||
    pathname === '/citizen/' ||
    pathname.startsWith('/citizen/notifications') ||
    pathname.startsWith('/citizen/reports')
  ) {
    return 'home';
  }
  return 'services';
};

function ResidentTabBar({ pathname, dark }: { pathname: string; dark: boolean }): React.ReactElement {
  const current = residentTabFor(pathname);
  const { t } = useLang();
  return (
    <nav
      aria-label="Main"
      className={`fixed inset-x-0 bottom-0 z-30 border-t pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden ${
        dark ? 'border-[#2A2C3C] bg-[#27273A]/95' : 'border-line bg-white/95'
      }`}
    >
      <ul className="mx-auto flex max-w-md items-stretch justify-between px-2">
        {RESIDENT_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = tab.id === current;
          const isReport = tab.id === 'report';
          return (
            <li key={tab.id} className="flex-1">
              <Link
                to={tab.path}
                aria-label={t(tab.title)}
                title={t(tab.title)}
                aria-current={active ? 'page' : undefined}
                className="relative flex h-16 items-end justify-center overflow-hidden"
              >
                {/* Active tab: a half disc that grows up from the bottom edge behind the icon. */}
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-1/2 h-12 w-[4.5rem] -translate-x-1/2 origin-bottom rounded-t-full transition-transform duration-300 ease-out ${dark ? 'bg-[#3D85FF]' : 'bg-brand'} ${
                    active ? 'scale-100' : 'scale-0'
                  }`}
                />
                <Icon
                  aria-hidden="true"
                  className={`relative mb-3.5 h-6 w-6 transition-colors duration-300 ${
                    active ? 'text-white' : isReport ? (dark ? 'text-[#3D85FF]' : 'text-brand') : dark ? 'text-[#A2A2A7]' : 'text-muted'
                  }`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function ResidentSideNav({ pathname, dark }: { pathname: string; dark: boolean }): React.ReactElement {
  const current = residentTabFor(pathname);
  const { t } = useLang();
  return (
    <nav aria-label="Main" className="flex flex-col gap-1">
      {RESIDENT_TABS.map((tab) => {
        const Icon = tab.icon;
        const active = tab.id === current;
        return (
          <Link
            key={tab.id}
            to={tab.path}
            aria-current={active ? 'page' : undefined}
            className={`flex items-center gap-3 rounded-btn px-3 py-2.5 text-sm transition-colors ${
              active
                ? dark
                  ? 'bg-[#1D2A4A] font-medium text-[#7EAEFF]'
                  : 'bg-brand-tint font-medium text-brand-dark'
                : dark
                  ? 'text-[#A2A2A7] hover:bg-[#27273A] hover:text-white'
                  : 'text-muted hover:bg-raised hover:text-ink'
            }`}
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            {t(tab.title)}
          </Link>
        );
      })}
    </nav>
  );
}

// Looks the remote up inside the error boundary, so "Try again" mounts a fresh component after a failed load.
function RemoteApp({ config }: { config: IRemoteModuleConfig }): React.ReactElement {
  const RemoteComponent = createRemoteAppComponent(config);
  return <RemoteComponent />;
}

function RemoteMount({ config }: { config: IRemoteModuleConfig }): React.ReactElement {
  return (
    <ErrorBoundary moduleName={config.fallbackTitle}>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center rounded-card border border-line bg-white">
            <div className="flex items-center gap-3 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand-dark" aria-hidden="true" />
              Loading {config.fallbackTitle}
            </div>
          </div>
        }
      >
        <RemoteApp config={config} />
      </Suspense>
    </ErrorBoundary>
  );
}

function ShellLayout(): React.ReactElement {
  const [role, setRole] = useState<UserRole>(readInitialRole);
  // A session from an earlier visit is checked with the server before the app opens.
  const [authState, setAuthState] = useState<AuthState>(() => (storedToken() ? 'checking' : 'signed-out'));
  const [preview, setPreview] = useState<boolean>(() => window.localStorage.getItem(STORAGE_DEMO_PREVIEW_KEY) === 'true');
  const isAuthenticated = authState === 'signed-in';
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [registry, setRegistry] = useState<IShellRegistryResponse | null>(null);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [registryLoading, setRegistryLoading] = useState(true);
  const [loadedModules, setLoadedModules] = useState<ILoadedModule[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);

  const location = useLocation();
  const navigate = useNavigate();

  // The role comes from the server: the signed session decides it, and there is no picker to change it.
  useEffect(() => {
    if (authState !== 'checking') {
      return undefined;
    }
    const controller = new AbortController();
    void checkSession(controller.signal).then((result) => {
      if (controller.signal.aborted) {
        return;
      }
      if (result.kind === 'signed-in') {
        saveSession(result.session);
        setRole(result.session.role);
        setPreview(result.session.preview);
        setAuthState('signed-in');
      } else if (result.kind === 'signed-out') {
        clearSession();
        setAuthState('signed-out');
      } else {
        // API not reachable: open with the last confirmed role so the sample data still shows. Every
        // call the screens make is still checked by the API once it is back.
        setAuthState('signed-in');
      }
    });
    return () => controller.abort();
  }, [authState]);

  const loadRegistry = useCallback(async (targetRole: UserRole, signal: AbortSignal) => {
    setRegistryLoading(true);
    setRegistryError(null);
    try {
      const data = await fetchShellRegistry(targetRole, signal);
      if (signal.aborted) {
        return;
      }
      setRegistry(data);
      setLoadedModules(
        data.remotes.map((config) => ({ config, manifest: null, status: 'loading' })),
      );
      setRegistryLoading(false);

      const resolved = await Promise.all(
        data.remotes.map(async (config): Promise<ILoadedModule> => {
          try {
            const manifest = await loadRemoteManifest(config);
            return { config, manifest, status: 'ready' };
          } catch (err) {
            const message = err instanceof Error ? err.message : 'Unavailable';
            return { config, manifest: null, status: 'offline', error: message };
          }
        }),
      );
      if (!signal.aborted) {
        setLoadedModules(resolved);
      }
    } catch (err) {
      if (signal.aborted) {
        return;
      }
      const message = err instanceof Error ? err.message : 'Failed to reach Shell Registry API';
      setRegistryError(message);
      setRegistry(null);
      setLoadedModules([]);
      setRegistryLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authState !== 'signed-in') {
      return undefined;
    }
    const controller = new AbortController();
    void loadRegistry(role, controller.signal);
    return () => controller.abort();
  }, [authState, role, reloadNonce, loadRegistry]);

  // A new sign-in (SMS or demo preview): the server's answer sets the role.
  const handleAuthenticated = (session: IAuthSession): void => {
    if (session.role !== role) {
      // Drop the old role's apps first, so the catch-all route doesn't send the user to the old role's home.
      setRegistry(null);
      setLoadedModules([]);
    }
    saveSession(session);
    setRole(session.role);
    setPreview(session.preview);
    setAuthState('signed-in');
    navigate(session.defaultPath || getDefaultPathForRole(session.role), { replace: true });
  };

  const handleSignOut = (): void => {
    clearSession();
    setAuthState('signed-out');
    setPreview(false);
    setRegistry(null);
    setLoadedModules([]);
    setDrawerOpen(false);
    setSwitcherOpen(false);
    navigate('/sign-in', { replace: true });
  };

  const isResident = RESIDENT_ROLES.includes(role);
  // The brand kit's dark theme, when a resident picks it in Me (staff stay light).
  const dark = useResidentDark(role);
  // The driver's app is phone-first too: on phones no menu, app switcher or role picker, and the navy header.
  const isDriver = role === 'WASTE_DRIVER';
  const activeRole = ALL_ROLES.find((item) => item.role === role) ?? ALL_ROLES[0];
  // Only a City Executive who signed in with SMS manages staff; the API checks this again on every call.
  const canManageStaff = role === 'AMA_ADMIN' && !preview;
  const activeAgency = registry ? registry.agency : activeRole.agency;
  const defaultPath = registry ? registry.defaultPath : getDefaultPathForRole(role);

  // App Switcher (Bernard, 9136d6d): jump between every app this role may open.
  const activeModule = useMemo(() => {
    const matched = loadedModules.find((entry) => location.pathname.startsWith(entry.config.basePath));
    return matched ?? loadedModules[0] ?? null;
  }, [loadedModules, location.pathname]);

  const activeModuleTitle = activeModule ? activeModule.manifest?.title ?? activeModule.config.fallbackTitle : 'Apps';

  const handleSwitchApp = (basePath: string): void => {
    setSwitcherOpen(false);
    setDrawerOpen(false);
    navigate(basePath);
  };

  if (authState === 'checking') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white font-sans text-sm text-muted">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-brand-dark" aria-hidden="true" />
        Checking your sign-in
      </div>
    );
  }

  if (location.pathname === '/sign-in') {
    return <SignInPage canReturnToApp={isAuthenticated} onAuthenticated={handleAuthenticated} />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/sign-in" replace />;
  }

  const sessionBadge = readSessionBadge();

  return (
    <div className={`flex min-h-screen flex-col font-sans ${dark ? 'bg-[#161622] text-white' : 'bg-white text-ink'}`}>
      <header
        className={`sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b px-3 backdrop-blur sm:gap-3 sm:px-6 ${
          isDriver ? 'border-[#2A2C3C] bg-hero' : dark ? 'border-[#2A2C3C] bg-[#161622]/95' : 'border-line bg-white/95'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {isResident ? null : (
            <button
              type="button"
              onClick={() => setDrawerOpen((prev) => !prev)}
              className={`h-11 w-11 shrink-0 items-center justify-center rounded-full bg-raised text-ink hover:bg-line lg:hidden ${isDriver ? 'hidden' : 'flex'}`}
              aria-label={drawerOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={drawerOpen}
            >
              {drawerOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
          {/*
            The team's logo, by the brand kit's rules: from 640 px the full logo with "Powered by Team Godabeg"
            at 12 px under the wordmark; on phones everyone gets the bar mark alone, because the mark and the name
            together crowd a phone header.
            Reverse colours on the dark theme.
          */}
          <Link to={defaultPath} aria-label="SmartCity Accra, home" className="flex min-w-0 shrink items-center py-1">
            <span className="hidden flex-col lg:flex">
              <BrandLogo tone={dark ? 'reverse' : 'color'} tagline={false} className="h-8 w-auto" />
              <span className={`pl-[44px] text-[12px] leading-4 ${dark ? 'text-[#A2A2A7]' : 'text-muted'}`}>Powered by Team Godabeg</span>
            </span>
            <BrandMark tone={dark ? 'reverse' : 'color'} label={false} className="h-9 w-9 lg:hidden" />
          </Link>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {isResident ? null : (
            <>
              <div className={isDriver ? 'relative hidden lg:block' : 'relative'}>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((prev) => !prev)}
                  aria-label="Switch app"
                  aria-expanded={switcherOpen}
                  aria-haspopup="true"
                  className="flex h-10 items-center gap-1.5 rounded-btn border border-line bg-white px-2.5 text-[13px] font-medium text-ink hover:bg-raised sm:gap-2 sm:px-3"
                >
                  <LayoutGrid className="h-4 w-4 text-brand-dark" aria-hidden="true" />
                  <span className="hidden max-w-[160px] truncate md:inline">{activeModuleTitle}</span>
                  <span className="hidden rounded-full bg-raised px-1.5 text-[11px] text-muted sm:inline">{loadedModules.length}</span>
                  <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
                </button>

                {switcherOpen ? (
                  <div
                    className="absolute right-0 z-40 mt-2 w-80 max-w-[calc(100vw-1.5rem)] rounded-[20px] border border-line bg-white p-2.5 shadow-[0_12px_40px_rgba(30,30,45,0.12)]"
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') setSwitcherOpen(false);
                    }}
                  >
                    <div className="mb-1 flex items-center justify-between px-2 py-1">
                      <span className="text-[13px] font-medium text-muted">Switch app ({loadedModules.length})</span>
                      <button
                        type="button"
                        onClick={() => setSwitcherOpen(false)}
                        className="flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-raised hover:text-ink"
                        aria-label="Close app switcher"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="flex max-h-[70vh] flex-col gap-1 overflow-y-auto">
                      {loadedModules.map(({ config, manifest, status }) => {
                        const isActive = activeModule?.config.id === config.id;
                        const title = manifest?.title ?? config.fallbackTitle;
                        const subtitle = manifest?.subtitle ?? config.basePath;
                        return (
                          <button
                            key={config.id}
                            type="button"
                            onClick={() => handleSwitchApp(config.basePath)}
                            aria-current={isActive ? 'page' : undefined}
                            className={`flex items-center justify-between gap-2 rounded-[14px] px-3 py-2.5 text-left ${
                              isActive ? 'bg-brand-tint text-brand-dark' : 'text-ink hover:bg-raised'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="flex items-center gap-2">
                                <span
                                  aria-hidden="true"
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${status === 'ready' ? 'bg-good' : 'bg-watch-dot'}`}
                                />
                                <span className="truncate text-sm font-medium">{title}</span>
                              </span>
                              <span className="mt-0.5 block truncate text-xs text-muted">{subtitle}</span>
                            </span>
                            {isActive ? <Check className="h-4 w-4 shrink-0 text-brand-dark" aria-hidden="true" /> : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>

            </>
          )}
          {preview ? (
            <span
              title="A demo preview shows the screens but cannot change anything. Sign in with SMS to make changes."
              className="hidden h-8 items-center rounded-full bg-watch-bg px-3 text-[12px] font-medium text-watch sm:inline-flex"
            >
              Demo preview · read-only
            </span>
          ) : null}
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            title="Sign out"
            className={`flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors ${
              dark ? 'bg-[#27273A] text-white hover:bg-[#2A2C3C]' : 'bg-raised text-ink hover:bg-line'
            }`}
          >
            <LogOut className="h-[17px] w-[17px]" aria-hidden="true" />
            <span className="hidden sm:inline">Sign out</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          className={`${
            drawerOpen ? 'flex' : 'hidden'
          } ${dark ? 'border-[#2A2C3C] bg-[#161622]' : 'border-line bg-white'} fixed inset-y-16 left-0 z-20 w-64 shrink-0 flex-col overflow-y-auto border-r px-5 py-6 lg:sticky lg:top-16 lg:flex lg:h-[calc(100vh-4rem)] lg:self-start`}
        >
          {registryLoading ? (
            <p className="flex items-center gap-2 px-3 text-[13px] text-muted">
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Loading menu
            </p>
          ) : null}

          {isResident ? (
            <ResidentSideNav pathname={location.pathname} dark={dark} />
          ) : (
            // Staff see the open app's menu only; the app switcher in the header moves between apps.
            <nav aria-label="Main" className="flex flex-col gap-1 overflow-y-auto">
              {(activeModule ? [activeModule] : loadedModules).map(({ config, manifest, status }) => {
                const filtered = manifest ? filterManifestForRole(manifest, role) : null;
                const title = filtered ? filtered.title : config.fallbackTitle;
                const menus = filtered ? filtered.menus : [];

                return (
                  <div key={config.id} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between px-3 pb-1.5 pt-3.5">
                      <span className="text-xs text-muted">{title}</span>
                      {status !== 'ready' ? (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${status === 'loading' ? 'bg-line' : 'bg-watch-dot'}`}
                          title={status === 'loading' ? 'Loading' : 'Not reachable'}
                        />
                      ) : null}
                    </div>
                    {menus.length > 0 ? (
                      menus.map((item) => {
                        const Icon = item.icon;
                        const active = location.pathname === item.path;
                        return (
                          <Link
                            key={item.id}
                            to={item.path}
                            onClick={() => setDrawerOpen(false)}
                            aria-current={active ? 'page' : undefined}
                            className={`flex items-center justify-between gap-2 rounded-btn px-3 py-2.5 text-sm transition-colors ${
                              active
                                ? 'bg-brand-tint font-medium text-brand-dark'
                                : 'text-muted hover:bg-raised hover:text-ink'
                            }`}
                          >
                            <span className="flex items-center gap-3">
                              {Icon ? <Icon className="h-[18px] w-[18px]" /> : null}
                              {item.title}
                            </span>
                            {item.id === ALERTS_MENU_ID ? (
                              <AlertsCount />
                            ) : KIND_MENU[item.id] ? (
                              <AlertsCount kind={KIND_MENU[item.id]} />
                            ) : item.badge !== undefined ? (
                              <span className="rounded-full bg-raised px-2 py-0.5 text-[11px] font-medium text-ink">
                                {item.badge}
                              </span>
                            ) : null}
                          </Link>
                        );
                      })
                    ) : (
                      <Link
                        to={config.basePath}
                        onClick={() => setDrawerOpen(false)}
                        className="rounded-btn px-3 py-2.5 text-sm text-muted hover:bg-raised hover:text-ink"
                      >
                        Open {title}
                      </Link>
                    )}
                  </div>
                );
              })}
              {canManageStaff ? (
                <div className="flex flex-col gap-1">
                  <span className="px-3 pb-1.5 pt-3.5 text-xs text-muted">City Executive</span>
                  <Link
                    to={STAFF_PAGE_PATH}
                    onClick={() => setDrawerOpen(false)}
                    aria-current={location.pathname === STAFF_PAGE_PATH ? 'page' : undefined}
                    className={`flex items-center gap-3 rounded-btn px-3 py-2.5 text-sm transition-colors ${
                      location.pathname === STAFF_PAGE_PATH
                        ? 'bg-brand-tint font-medium text-brand-dark'
                        : 'text-muted hover:bg-raised hover:text-ink'
                    }`}
                  >
                    <Users className="h-[18px] w-[18px]" aria-hidden="true" />
                    Staff sign-ins
                  </Link>
                </div>
              ) : null}
            </nav>
          )}

          <div className="mt-auto flex items-center gap-2.5 px-3 pt-5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-hero text-xs font-medium text-white">
              {initials(activeRole.label)}
            </span>
            <span className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-medium">{activeRole.label}</span>
              {isResident ? null : <span className="truncate text-[11px] text-muted">{activeAgency}</span>}
              {sessionBadge ? <span className="truncate font-mono text-[11px] text-muted">{sessionBadge}</span> : null}
              {preview ? <span className="truncate text-[11px] font-medium text-watch">Read-only preview</span> : null}
            </span>
          </div>
        </aside>

        <main className={`min-w-0 flex-1 overflow-y-auto px-4 py-7 sm:px-8 ${isResident ? 'pb-28 lg:pb-7' : ''}`}>
          {registryError ? (
            <div className="flex max-w-2xl flex-col gap-3 rounded-card border border-line p-6" role="alert">
              <div className="flex items-center gap-3 text-watch">
                <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                <h2 className="text-base font-semibold text-ink">The menu could not load</h2>
              </div>
              <p className="text-sm text-muted">
                The shell gets its list of apps from the city API (
                <code className="font-mono text-xs">GET /api/v1/shell/registry</code>). Start the .NET 10
                API on port 8000:
              </p>
              <code className="rounded-btn bg-raised px-3 py-2 font-mono text-xs text-ink">
                dotnet run --project backend/SmartCityAccra.Api --urls http://localhost:8000
              </code>
              <p className="font-mono text-xs text-muted">{registryError}</p>
              <div>
                <button
                  type="button"
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="inline-flex h-11 items-center gap-2 rounded-btn bg-brand px-[18px] text-sm font-medium text-white hover:bg-brand-dark"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Try again
                </button>
              </div>
            </div>
          ) : (
            <Routes>
              {canManageStaff ? <Route path={STAFF_PAGE_PATH} element={<StaffPage />} /> : null}
              {loadedModules.map(({ config }) => (
                <Route
                  key={config.id}
                  path={`${config.basePath}/*`}
                  element={<RemoteMount key={config.id} config={config} />}
                />
              ))}
              {loadedModules.length > 0 ? (
                <Route path="*" element={<Navigate to={defaultPath} replace />} />
              ) : null}
            </Routes>
          )}
        </main>
      </div>
      {isResident ? <ResidentTabBar pathname={location.pathname} dark={dark} /> : null}
    </div>
  );
}

export default function App(): React.ReactElement {
  return (
    <BrowserRouter>
      <ShellLayout />
    </BrowserRouter>
  );
}
