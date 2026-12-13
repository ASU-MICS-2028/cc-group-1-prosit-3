import { Bell, Camera, Home, LayoutGrid, ListChecks, Wind, User } from 'lucide-react';
import type { IModuleManifest, UserRole } from './types';

const CITIZEN_ROLES: UserRole[] = ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'];

export const manifest: IModuleManifest = {
  id: 'citizen',
  title: 'AccraLife',
  subtitle: 'Your area, reports, alerts and services in one app',
  basePath: '/citizen',
  permissions: CITIZEN_ROLES,
  menus: [
    { id: 'al-home', title: 'My area', path: '/citizen', icon: Home, permissions: CITIZEN_ROLES },
    { id: 'al-services', title: 'Services', path: '/citizen/services', icon: LayoutGrid, permissions: CITIZEN_ROLES },
    { id: 'al-report', title: 'Report a problem', path: '/citizen/report', icon: Camera, permissions: CITIZEN_ROLES },
    { id: 'al-reports', title: 'My reports', path: '/citizen/reports', icon: ListChecks, permissions: CITIZEN_ROLES },
    { id: 'al-air', title: 'Air and weather', path: '/citizen/air', icon: Wind, permissions: CITIZEN_ROLES },
    { id: 'al-notes', title: 'Notifications', path: '/citizen/notifications', icon: Bell, badge: 2, permissions: CITIZEN_ROLES },
    { id: 'al-me', title: 'Me', path: '/citizen/me', icon: User, permissions: CITIZEN_ROLES },
  ],
};

export default manifest;
