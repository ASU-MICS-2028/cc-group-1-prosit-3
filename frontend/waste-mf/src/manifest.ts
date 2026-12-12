import { Trash2, Truck } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'waste',
  title: 'BorlaOps & BorlaFleet',
  subtitle: 'AMA Sanitation Ops & Driver Route Dispatch',
  basePath: '/waste',
  permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER'],
  menus: [
    { id: 'waste-ops', title: 'BorlaOps Dashboard', path: '/waste/ops', icon: Trash2, permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL'] },
    { id: 'waste-driver', title: 'BorlaFleet Dispatch', path: '/waste/driver', icon: Truck, badge: 4, permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER'] },
  ],
};

export default manifest;
