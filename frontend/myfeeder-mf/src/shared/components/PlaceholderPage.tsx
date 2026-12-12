import React from 'react';
import { Layers } from 'lucide-react';

interface PlaceholderPageProps {
  moduleName: string;
  remoteName: string;
  pageTitle: string;
  routePath: string;
  endpoints: readonly string[];
  roles: readonly string[];
}

export function PlaceholderPage({
  moduleName,
  remoteName,
  pageTitle,
  routePath,
  endpoints,
  roles,
}: PlaceholderPageProps): React.ReactElement {
  return (
    <section className="rounded-xl border border-dashed border-white/15 bg-[#0B1221] p-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/30">
            <Layers className="h-4 w-4" />
          </span>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              {moduleName} · {remoteName}
            </p>
            <h1 className="text-lg font-bold text-white">{pageTitle}</h1>
          </div>
        </div>
        <span className="rounded-full border border-white/10 bg-[#050811] px-3 py-1 font-mono text-[11px] text-emerald-300">
          {routePath}
        </span>
      </div>

      <p className="mt-4 text-xs text-slate-400">
        Placeholder route scaffolded and mounted via Webpack 5 Module Federation. Ready for UI
        design implementation.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-white/10 bg-[#050811] p-3.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Backend API Endpoints
          </p>
          <ul className="mt-2 space-y-1 font-mono text-[11px] text-sky-300">
            {endpoints.map((ep) => (
              <li key={ep}>{ep}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-lg border border-white/10 bg-[#050811] p-3.5">
          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Permitted RBAC Roles
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {roles.map((role) => (
              <span
                key={role}
                className="rounded border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-200"
              >
                {role}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
