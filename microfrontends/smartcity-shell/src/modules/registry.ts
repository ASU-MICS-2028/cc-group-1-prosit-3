import type { IRemoteModuleConfig } from '@/types';

const isLocalDev = (): boolean =>
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');

const resolveRemoteUrl = (port: number, prodPath: string): string =>
  isLocalDev() ? `http://localhost:${port}/remoteEntry.js` : prodPath;

/**
 * Remote module registry for SmartCity Accra (AccraPulse Shell).
 * Module metadata (titles, menus, icons, permissions) is loaded dynamically
 * from each remote's exposed `./manifest` at runtime.
 */
export const remoteModules: readonly IRemoteModuleConfig[] = [
  {
    id: 'overview',
    remoteEntryName: 'overviewMf',
    remoteEntryUrl: resolveRemoteUrl(3001, '/remotes/overview/remoteEntry.js'),
    devPort: 3001,
    fallbackTitle: 'AMA City Command',
    basePath: '/overview',
  },
  {
    id: 'waste',
    remoteEntryName: 'wasteMf',
    remoteEntryUrl: resolveRemoteUrl(3002, '/remotes/waste/remoteEntry.js'),
    devPort: 3002,
    fallbackTitle: 'BorlaOps & BorlaFleet',
    basePath: '/waste',
  },
  {
    id: 'power',
    remoteEntryName: 'powerMf',
    remoteEntryUrl: resolveRemoteUrl(3003, '/remotes/power/remoteEntry.js'),
    devPort: 3003,
    fallbackTitle: 'VoltWatch SCADA',
    basePath: '/power',
  },
  {
    id: 'traffic',
    remoteEntryName: 'trafficMf',
    remoteEntryUrl: resolveRemoteUrl(3004, '/remotes/traffic/remoteEntry.js'),
    devPort: 3004,
    fallbackTitle: 'LanePulse Ops',
    basePath: '/traffic',
  },
  {
    id: 'citizen',
    remoteEntryName: 'citizenMf',
    remoteEntryUrl: resolveRemoteUrl(3005, '/remotes/citizen/remoteEntry.js'),
    devPort: 3005,
    fallbackTitle: 'AccraLife',
    basePath: '/citizen',
  },
];
