import { Home, Building2, Navigation, Zap } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'citizen',
  title: 'AccraLife',
  subtitle: 'BorlaPass · AccraMove · MyFeeder · Citizen Reports',
  basePath: '/citizen',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'citizen-home', title: 'BorlaPass (My Bin)', path: '/citizen', icon: Home, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
    { id: 'citizen-biz', title: 'Commercial Compound', path: '/citizen/business', icon: Building2, permissions: ['AMA_ADMIN', 'BUSINESS_OWNER'] },
    { id: 'citizen-move', title: 'AccraMove Planner', path: '/citizen/commute', icon: Navigation, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
    { id: 'citizen-feeder', title: 'MyFeeder Power', path: '/citizen/power', icon: Zap, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
  ],
};

export default manifest;
