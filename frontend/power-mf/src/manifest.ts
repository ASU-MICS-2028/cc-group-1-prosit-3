import { Zap, BellRing } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'power',
  title: 'VoltWatch SCADA',
  subtitle: 'ECG Voltage Bands (205V–235V), WLS Meters & Alarms',
  basePath: '/power',
  permissions: ['AMA_ADMIN', 'POWER_OFFICIAL'],
  menus: [
    { id: 'power-scada', title: 'Live Grid SCADA', path: '/power', icon: Zap },
    { id: 'power-alarms', title: 'WLS Fault Alarms', path: '/power/alarms', icon: BellRing, badge: 2 },
  ],
};

export default manifest;
