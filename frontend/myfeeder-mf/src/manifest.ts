import { Zap, ShieldAlert, Radio } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'myfeeder',
  title: 'MyFeeder (Power)',
  subtitle: 'Neighborhood voltage health & outage advisories',
  basePath: '/myfeeder',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'mf-status', title: 'My Feeder Status', path: '/myfeeder', icon: Zap },
    { id: 'mf-alerts', title: 'Voltage Sag Alerts', path: '/myfeeder/alerts', icon: ShieldAlert, permissions: ['AMA_ADMIN', 'BUSINESS_OWNER', 'CITIZEN'] },
    { id: 'mf-report', title: 'Report Outage', path: '/myfeeder/report', icon: Radio },
  ],
};

export default manifest;
