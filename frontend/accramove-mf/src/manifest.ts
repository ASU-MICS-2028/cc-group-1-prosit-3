import { Navigation, Clock, AlertCircle } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'accramove',
  title: 'AccraMove (Traffic)',
  subtitle: 'Live corridor speeds & 1-hr ML departure planner',
  basePath: '/accramove',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'am-corridors', title: 'Live Corridors', path: '/accramove', icon: Navigation },
    { id: 'am-planner', title: '1-hr Departure Advisor', path: '/accramove/planner', icon: Clock },
    { id: 'am-report', title: 'Report Traffic Jam', path: '/accramove/report', icon: AlertCircle },
  ],
};

export default manifest;
