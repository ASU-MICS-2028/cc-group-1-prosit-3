import { Activity, Clock, TrafficCone } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'traffic',
  title: 'Traffic',
  subtitle: 'LanePulse: live corridors, adaptive lights and the 1-hour forecast',
  basePath: '/traffic',
  permissions: ['AMA_ADMIN', 'TRAFFIC_OFFICIAL'],
  menus: [
    { id: 'traffic-now', title: 'Traffic now', path: '/traffic', icon: Activity },
    { id: 'traffic-signals', title: 'Traffic lights', path: '/traffic/signals', icon: TrafficCone, badge: 1 },
    { id: 'traffic-forecast', title: 'Next hour', path: '/traffic/forecast', icon: Clock },
  ],
};

export default manifest;
