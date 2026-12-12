import { Route, Trash2, Truck } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'waste',
  title: 'Waste',
  subtitle: 'BorlaOps & BorlaFleet: bins, AI routes and the driver app',
  basePath: '/waste',
  permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER'],
  menus: [
    { id: 'waste-ops', title: 'Waste and trucks', path: '/waste/ops', icon: Trash2, permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL'] },
    { id: 'waste-routes', title: 'Bin routes', path: '/waste/routes', icon: Route, permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL'] },
    { id: 'waste-driver', title: 'My route today', path: '/waste/driver', icon: Truck, badge: 4, permissions: ['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER'] },
  ],
};

export default manifest;
