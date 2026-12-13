import { BellRing, Zap } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'power',
  title: 'Power',
  subtitle: 'VoltWatch: feeder estimation, losses and alarms, with ECG',
  basePath: '/power',
  permissions: ['AMA_ADMIN', 'POWER_OFFICIAL'],
  menus: [
    { id: 'power-grid', title: 'Power grid', path: '/power', icon: Zap },
    { id: 'power-alarms', title: 'Power alarms', path: '/power/alarms', icon: BellRing, badge: 2 },
  ],
};

export default manifest;
