import React, { Suspense, useEffect, useMemo, useState } from 'react';
import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import { Activity, ShieldCheck, Radio, Menu, X } from 'lucide-react';
import { remoteModules } from '@modules/registry';
import {
  ALL_ROLES,
  filterManifestForRole,
  getDefaultPathForRole,
  isModuleAccessible,
} from '@modules/access';
import {
  createRemoteAppComponent,
  loadRemoteManifest,
} from '@shell/federation/remoteLoader';
import { ErrorBoundary } from '@shell/components/ErrorBoundary';
import type { ILoadedModule, IRemoteModuleConfig, UserRole } from '@/types';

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
  const [loadedModules, setLoadedModules] = useState<ILoadedModule[]>(() =>
    remoteModules.map((config) => ({ config, manifest: null, status: 'loading' })),
  );

  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    window.localStorage.setItem(STORAGE_ROLE_KEY, role);
  }, [role]);

  useEffect(() => {
    let active = true;
    void Promise.all(
      remoteModules.map(async (config): Promise<ILoadedModule> => {
        try {
          const manifest = await loadRemoteManifest(config);
          return { config, manifest, status: 'ready' };
        } catch (err) {
          const message = err instanceof Error ? err.message : 'Unavailable';
          return { config, manifest: null, status: 'offline', error: message };
        }
      }),
    ).then((results) => {
      if (active) {
        setLoadedModules(results);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  const handleRoleChange = (nextRole: UserRole): void => {
    setRole(nextRole);
    navigate(getDefaultPathForRole(nextRole));
  };

  const accessibleModules = useMemo(
    () => loadedModules.filter((entry) => isModuleAccessible(entry.config.id, role)),
    [loadedModules, role],
  );

  const currentRoleMeta = ALL_ROLES.find((item) => item.role === role) ?? ALL_ROLES[0];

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
                SmartCity Accra · Federated Shell
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] text-emerald-300 md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live Accra Telemetry
          </span>
          <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-[#050811] px-2.5 py-1">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-400" />
            <select
              aria-label="Active RBAC Role"
              value={role}
              onChange={(event) => handleRoleChange(event.target.value as UserRole)}
              className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none"
            >
              {ALL_ROLES.map((item) => (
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
            <p className="mt-0.5 text-xs font-semibold text-white">{currentRoleMeta.agency}</p>
            <p className="font-mono text-[10px] text-emerald-400">X-User-Role: {role}</p>
          </div>

          <nav className="space-y-4">
            {accessibleModules.map(({ config, manifest, status }) => {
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
          <Routes>
            {remoteModules.map((config) => (
              <Route
                key={config.id}
                path={`${config.basePath}/*`}
                element={
                  isModuleAccessible(config.id, role) ? (
                    <RemoteMount config={config} />
                  ) : (
                    <Navigate to={getDefaultPathForRole(role)} replace />
                  )
                }
              />
            ))}
            <Route path="*" element={<Navigate to={getDefaultPathForRole(role)} replace />} />
          </Routes>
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
