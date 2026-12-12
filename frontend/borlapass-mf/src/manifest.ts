import { Trash2, Building2, MessageSquareWarning } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'borlapass',
  title: 'BorlaPass (Waste)',
  subtitle: 'Smart bin status, MoMo pickup plans & commercial bins',
  basePath: '/borlapass',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'bp-home', title: 'My Smart Bin & Plan', path: '/borlapass', icon: Trash2, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
    { id: 'bp-biz', title: 'Commercial Compound', path: '/borlapass/business', icon: Building2, permissions: ['AMA_ADMIN', 'BUSINESS_OWNER'] },
    { id: 'bp-report', title: 'Report Overflow', path: '/borlapass/report', icon: MessageSquareWarning, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
  ],
};

export default manifest;
