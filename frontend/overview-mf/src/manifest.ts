import { LayoutDashboard, BarChart3, ShieldAlert } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'overview',
  title: 'AMA City Command',
  subtitle: 'Cross-domain KPIs, AWS EMR MapReduce ablations & governance',
  basePath: '/overview',
  permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL', 'POWER_OFFICIAL', 'TRAFFIC_OFFICIAL'],
  menus: [
    { id: 'overview-home', title: 'City Overview', path: '/overview', icon: LayoutDashboard },
    { id: 'overview-mr', title: 'MapReduce Ablations', path: '/overview/ablations', icon: BarChart3 },
    { id: 'overview-audit', title: 'Governance & Audit', path: '/overview/audit', icon: ShieldAlert, permissions: ['AMA_ADMIN'] },
  ],
};

export default manifest;
