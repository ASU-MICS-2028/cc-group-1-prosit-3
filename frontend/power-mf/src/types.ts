import type { ComponentType } from 'react';

export type UserRole =
  | 'CITIZEN'
  | 'BUSINESS_OWNER'
  | 'WASTE_DRIVER'
  | 'WASTE_OFFICIAL'
  | 'POWER_OFFICIAL'
  | 'TRAFFIC_OFFICIAL'
  | 'AMA_ADMIN';

export interface IMenuItem {
  id: string;
  title: string;
  path: string;
  icon?: ComponentType<{ className?: string }>;
  badge?: string | number;
  permissions?: UserRole[];
  submenus?: IMenuItem[];
}

export interface IModuleManifest {
  id: string;
  title: string;
  subtitle?: string;
  basePath: string;
  menus: IMenuItem[];
  permissions?: UserRole[];
}
