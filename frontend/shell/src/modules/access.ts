import type { IMenuItem, IModuleManifest, UserRole } from '@/types';

export interface IRoleMeta {
  role: UserRole;
  label: string;
  agency: string;
  defaultPath: string;
}

export const ALL_ROLES: readonly IRoleMeta[] = [
  { role: 'AMA_ADMIN', label: 'AMA City Executive', agency: 'AMA Command', defaultPath: '/overview' },
  { role: 'WASTE_OFFICIAL', label: 'AMA Sanitation Officer', agency: 'BorlaOps', defaultPath: '/waste/ops' },
  { role: 'WASTE_DRIVER', label: 'Waste Truck Driver', agency: 'BorlaFleet', defaultPath: '/waste/driver' },
  { role: 'POWER_OFFICIAL', label: 'ECG Grid Engineer', agency: 'VoltWatch SCADA', defaultPath: '/power' },
  { role: 'TRAFFIC_OFFICIAL', label: 'Urban Roads / MTTD', agency: 'LanePulse Ops', defaultPath: '/traffic' },
  { role: 'CITIZEN', label: 'Accra Resident / Commuter', agency: 'Citizen Apps (6 MFEs)', defaultPath: '/citizen' },
  { role: 'BUSINESS_OWNER', label: 'Makola Market / Business', agency: 'Commercial Apps (6 MFEs)', defaultPath: '/borlapass/business' },
];

export const ROLE_ALLOWED_MODULES: Readonly<Record<UserRole, readonly string[]>> = {
  AMA_ADMIN: ['overview', 'waste', 'power', 'traffic', 'borlapass', 'accramove', 'myfeeder', 'citizen', 'planning', 'community', 'opendata'],
  WASTE_OFFICIAL: ['overview', 'waste', 'opendata'],
  WASTE_DRIVER: ['waste', 'opendata'],
  POWER_OFFICIAL: ['overview', 'power', 'opendata'],
  TRAFFIC_OFFICIAL: ['overview', 'traffic', 'opendata'],
  CITIZEN: ['citizen', 'borlapass', 'accramove', 'myfeeder', 'community', 'opendata'],
  BUSINESS_OWNER: ['citizen', 'borlapass', 'accramove', 'myfeeder', 'community', 'opendata'],
};

export const isModuleAccessible = (moduleId: string, role: UserRole): boolean =>
  ROLE_ALLOWED_MODULES[role].includes(moduleId);

export const filterMenusForRole = (menus: IMenuItem[], role: UserRole): IMenuItem[] =>
  menus
    .filter((item) => !item.permissions || item.permissions.includes(role))
    .map((item) => ({
      ...item,
      submenus: item.submenus ? filterMenusForRole(item.submenus, role) : undefined,
    }));

export const filterManifestForRole = (
  manifest: IModuleManifest,
  role: UserRole,
): IModuleManifest | null => {
  if (!isModuleAccessible(manifest.id, role)) {
    return null;
  }
  if (manifest.permissions && !manifest.permissions.includes(role)) {
    return null;
  }
  return {
    ...manifest,
    menus: filterMenusForRole(manifest.menus, role),
  };
};

export const getDefaultPathForRole = (role: UserRole): string => {
  const match = ALL_ROLES.find((item) => item.role === role);
  return match ? match.defaultPath : '/borlapass';
};
