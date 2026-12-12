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
  Activity,
  AlertTriangle,
  Check,
  ChevronDown,
  LayoutGrid,
  Menu,
  Radio,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { fetchShellRegistry } from '@modules/registry';
import { ALL_ROLES, filterManifestForRole, getDefaultPathForRole } from '@modules/access';
import {
  createRemoteAppComponent,
  loadRemoteManifest,
} from '@shell/federation/remoteLoader';
import { ErrorBoundary } from '@shell/components/ErrorBoundary';
import type {
  ILoadedModule,
  IRemoteModuleConfig,
  IShellRegistryResponse,
  UserRole,
} from '@/types';

const STORAGE_ROLE_KEY = 'smartcity.activeRole';

const readInitialRole = (): UserRole => {
  const saved = window.localStorage.getItem(STORAGE_ROLE_KEY);
  const valid = ALL_ROLES.find((item) => item.role === saved);
  return valid ? valid.role : 'AMA_ADMIN';
};

function RemoteMount({ config }: { config: IRemoteModuleConfig }): React.ReactElement {
  const RemoteComponent = useMemo(() => createRemoteAppComponent(config), [config]);

  return (
    <ErrorBoundary moduleName={config.fallbackTitle}>
      <Suspense
        fallback={
          <div className="flex h-64 items-center justify-center rounded-xl border border-white/10 bg-[#0B1221]">
            <div className="flex items-center gap-3 text-sm text-slate-400">
              <Radio className="h-4 w-4 animate-pulse text-emerald-400" />
              Loading {config.fallbackTitle} remote bundle...
            </div>
          </div>
        }
      >
        <RemoteComponent />
      </Suspense>
    </ErrorBoundary>
  );
}

function ShellLayout(): React.ReactElement {
  const [role, setRole] = useState<UserRole>(readInitialRole);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [registry, setRegistry] = useState<IShellRegistryResponse | null>(null);
  const [registryError, setRegistryError] = useState<string | null>(null);
  const [registryLoading, setRegistryLoading] = useState(true);
  const [loadedModules, setLoadedModules] = useState<ILoadedModule[]>([]);
  const [reloadNonce, setReloadNonce] = useState(0);

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.localStorage.setItem(STORAGE_ROLE_KEY, role);
  }, [role]);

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
    const controller = new AbortController();
    void loadRegistry(role, controller.signal);
    return () => controller.abort();
  }, [role, reloadNonce, loadRegistry]);

  const handleRoleChange = (nextRole: UserRole): void => {
    setRole(nextRole);
    navigate(getDefaultPathForRole(nextRole));
  };

  const roleChoices = registry ? registry.availableRoles : ALL_ROLES;
  const activeAgency = registry ? registry.agency : 'Connecting to Registry API...';
  const defaultPath = registry ? registry.defaultPath : getDefaultPathForRole(role);

  const activeModule = useMemo(() => {
    const matched = loadedModules.find((entry) =>
      location.pathname.startsWith(entry.config.basePath),
    );
    return matched ?? loadedModules[0] ?? null;
  }, [loadedModules, location.pathname]);

  const activeModuleTitle = activeModule
    ? activeModule.manifest?.title ?? activeModule.config.fallbackTitle
    : 'Apps';

  const handleSwitchApp = (basePath: string): void => {
    setSwitcherOpen(false);
    setDrawerOpen(false);
    navigate(basePath);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#050811] text-slate-100">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-[#0B1221]/95 px-4 backdrop-blur">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            className="rounded-lg border border-white/10 p-1.5 text-slate-300 hover:bg-white/5 lg:hidden"
            aria-label="Toggle navigation"
          >
            {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
              <Activity className="h-4 w-4" />
            </span>
            <div>
              <p className="text-sm font-bold tracking-tight text-white">AccraPulse</p>
              <p className="font-mono text-[10px] text-slate-400">
                SmartCity Accra · Dynamic Shell
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              type="button"
              onClick={() => setSwitcherOpen((prev) => !prev)}
              aria-label="Switch App"
              aria-expanded={switcherOpen}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#050811] px-2.5 py-1.5 text-xs font-semibold text-slate-100 hover:border-emerald-500/40 hover:bg-white/5"
            >
              <LayoutGrid className="h-3.5 w-3.5 text-emerald-400" />
              <span className="hidden sm:inline">{activeModuleTitle}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                {loadedModules.length}
              </span>
              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
            </button>

            {switcherOpen ? (
              <div className="absolute right-0 mt-2 w-80 rounded-xl border border-white/10 bg-[#0B1221] p-2.5 shadow-2xl">
                <div className="mb-2 flex items-center justify-between px-2 py-1">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Switch Application ({loadedModules.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSwitcherOpen(false)}
                    className="text-slate-400 hover:text-white"
                    aria-label="Close app switcher"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {loadedModules.map(({ config, manifest, status }) => {
                    const isActive = activeModule?.config.id === config.id;
                    const title = manifest?.title ?? config.fallbackTitle;
                    const subtitle = manifest?.subtitle ?? config.basePath;
                    return (
                      <button
                        key={config.id}
                        type="button"
                        onClick={() => handleSwitchApp(config.basePath)}
                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                          isActive
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                            : 'border-white/5 bg-[#050811]/70 text-slate-200 hover:border-white/15 hover:bg-white/5'
                        }`}
                      >
                        <div className="min-w-0 pr-2">
                          <div className="flex items-center gap-2">
                            <span
                              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                                status === 'ready' ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                            />
                            <p className="truncate text-xs font-semibold text-white">{title}</p>
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                            {subtitle}
                          </p>
                        </div>
                        {isActive ? <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" /> : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>

          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300 md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            GET /api/v1/shell/registry
          </span>
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#050811] px-2.5 py-1">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            <select
              aria-label="Active RBAC Role"
              value={role}
              onChange={(event) => handleRoleChange(event.target.value as UserRole)}
              className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none"
            >
              {roleChoices.map((item) => (
                <option key={item.role} value={item.role} className="bg-[#0B1221] text-slate-100">
                  {item.label} ({item.role})
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside
          className={`${
            drawerOpen ? 'block' : 'hidden'
          } w-64 shrink-0 border-r border-white/10 bg-[#0B1221] p-4 lg:block`}
        >
          <div className="mb-4 rounded-lg border border-white/10 bg-[#050811] p-3">
            <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Active Agency
            </p>
            <p className="mt-0.5 text-xs font-semibold text-white">{activeAgency}</p>
            <p className="font-mono text-[10px] text-emerald-400">X-User-Role: {role}</p>
          </div>

          {registryLoading ? (
            <p className="px-2 font-mono text-xs text-slate-400">Loading remote registry...</p>
          ) : null}

          <nav className="space-y-4">
            {loadedModules.map(({ config, manifest, status }) => {
              const filtered = manifest ? filterManifestForRole(manifest, role) : null;
              const title = filtered ? filtered.title : config.fallbackTitle;
              const menus = filtered ? filtered.menus : [];

              return (
                <div key={config.id}>
                  <div className="mb-1.5 flex items-center justify-between px-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {title}
                    </span>
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        status === 'ready' ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                      title={`Remote ${config.remoteEntryName}: ${status}`}
                    />
                  </div>
                  <div className="space-y-1">
                    {menus.length > 0 ? (
                      menus.map((item) => {
                        const Icon = item.icon;
                        const active = location.pathname === item.path;
                        return (
                          <Link
                            key={item.id}
                            to={item.path}
                            onClick={() => setDrawerOpen(false)}
                            className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                              active
                                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                                : 'text-slate-300 hover:bg-white/5 hover:text-white'
                            }`}
                          >
                            <span className="flex items-center gap-2">
                              {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
                              {item.title}
                            </span>
                            {item.badge !== undefined ? (
                              <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[10px]">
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
                        className="block rounded-lg px-2.5 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white"
                      >
                        Open {title}
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </nav>
        </aside>

        <main className="flex-1 overflow-y-auto p-5">
          {registryError ? (
            <div className="rounded-xl border border-amber-500/30 bg-[#0B1221] p-6">
              <div className="flex items-center gap-3 text-amber-300">
                <AlertTriangle className="h-5 w-5" />
                <h2 className="text-base font-semibold">Shell Registry API Unreachable</h2>
              </div>
              <p className="mt-2 font-mono text-xs text-slate-300">{registryError}</p>
              <p className="mt-2 text-xs text-slate-400">
                Start the C# .NET 10 backend on port 8000 (
                <code className="font-mono text-emerald-300">
                  dotnet run --project backend/SmartCityAccra.Api --urls http://localhost:8000
                </code>
                ) so the Shell can fetch its RBAC remote registry from{' '}
                <code className="font-mono text-sky-300">GET /api/v1/shell/registry</code>.
              </p>
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Registry Fetch
              </button>
            </div>
          ) : (
            <Routes>
              {loadedModules.map(({ config }) => (
                <Route
                  key={config.id}
                  path={`${config.basePath}/*`}
                  element={<RemoteMount config={config} />}
                />
              ))}
              {loadedModules.length > 0 ? (
                <Route path="*" element={<Navigate to={defaultPath} replace />} />
              ) : null}
            </Routes>
          )}
        </main>
      </div>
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
