import { Zap, ShieldAlert, Radio } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'myfeeder',
  title: 'MyFeeder',
  subtitle: 'Neighborhood voltage health & outage advisories',
  basePath: '/myfeeder',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'mf-status', title: 'My power line', path: '/myfeeder', icon: Zap },
    { id: 'mf-alerts', title: 'Power advisories', path: '/myfeeder/alerts', icon: ShieldAlert, permissions: ['AMA_ADMIN', 'BUSINESS_OWNER', 'CITIZEN'] },
    { id: 'mf-report', title: 'Report a power problem', path: '/myfeeder/report', icon: Radio },
  ],
};

export default manifest;
