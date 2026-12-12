import { TrafficCone, Activity } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'traffic',
  title: 'LanePulse Ops',
  subtitle: 'Kalman Dropout Recovery, Adaptive Signals & 1-hr ML Forecast',
  basePath: '/traffic',
  permissions: ['AMA_ADMIN', 'TRAFFIC_OFFICIAL'],
  menus: [
    { id: 'traffic-ops', title: 'Adaptive Signals', path: '/traffic', icon: TrafficCone },
    { id: 'traffic-ml', title: '1-hr ML Forecast', path: '/traffic/forecast', icon: Activity },
  ],
};

export default manifest;
