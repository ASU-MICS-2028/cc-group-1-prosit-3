import { Navigation, Clock, AlertCircle } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'accramove',
  title: 'AccraMove',
  subtitle: 'Live corridor speeds & 1-hr ML departure planner',
  basePath: '/accramove',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'am-corridors', title: 'Roads right now', path: '/accramove', icon: Navigation },
    { id: 'am-planner', title: 'Get there', path: '/accramove/planner', icon: Clock },
    { id: 'am-report', title: 'Report a road problem', path: '/accramove/report', icon: AlertCircle },
  ],
};

export default manifest;
