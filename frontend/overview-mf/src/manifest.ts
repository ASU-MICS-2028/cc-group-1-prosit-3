import { BarChart3, Bell, Bot, Coins, Droplets, Gauge, HeartHandshake, LayoutDashboard, MonitorPlay, ShieldAlert, Siren } from 'lucide-react';
import type { IModuleManifest } from './types';

const OFFICIALS: IModuleManifest['permissions'] = ['AMA_ADMIN', 'WASTE_OFFICIAL', 'POWER_OFFICIAL', 'TRAFFIC_OFFICIAL'];

export const manifest: IModuleManifest = {
  id: 'overview',
  title: 'City now',
  subtitle: 'Accra across every system, the AI\'s changes, impact and governance',
  basePath: '/overview',
  permissions: OFFICIALS,
  menus: [
    { id: 'overview-home', title: 'Overview', path: '/overview', icon: LayoutDashboard },
    { id: 'overview-alerts', title: 'Alerts', path: '/overview/alerts', icon: Bell, badge: 7 },
    { id: 'overview-emergency', title: 'Emergency response', path: '/overview/emergency', icon: Siren },
    { id: 'overview-simulator', title: 'City simulator', path: '/overview/simulator', icon: MonitorPlay },
    { id: 'overview-water', title: 'Water and flooding', path: '/overview/water', icon: Droplets },
    { id: 'overview-ai', title: 'What the AI changed', path: '/overview/ai', icon: Bot },
    { id: 'overview-water-pressure', title: 'Water pressure and leaks', path: '/overview/water-pressure', icon: Gauge },
    { id: 'overview-audit', title: 'Limits, rules and audit', path: '/overview/audit', icon: ShieldAlert, permissions: ['AMA_ADMIN'] },
    { id: 'overview-mr', title: 'Data job results', path: '/overview/ablations', icon: BarChart3 },
    { id: 'overview-impact', title: 'Social impact', path: '/overview/impact', icon: HeartHandshake, permissions: ['AMA_ADMIN'] },
    { id: 'overview-revenue', title: 'Revenue', path: '/overview/revenue', icon: Coins, permissions: ['AMA_ADMIN'] },
  ],
};

export default manifest;
