import { Trash2, Building2, MessageSquareWarning, CreditCard } from 'lucide-react';
import type { IModuleManifest } from './types';

export const manifest: IModuleManifest = {
  id: 'borlapass',
  title: 'BorlaPass',
  subtitle: 'Your bin, plan and MoMo payments, and commercial bins',
  basePath: '/borlapass',
  permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'],
  menus: [
    { id: 'bp-home', title: 'My bin and plan', path: '/borlapass', icon: Trash2, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
    { id: 'bp-biz', title: 'Commercial bins', path: '/borlapass/business', icon: Building2, permissions: ['AMA_ADMIN', 'BUSINESS_OWNER'] },
    { id: 'bp-report', title: 'Report a bin', path: '/borlapass/report', icon: MessageSquareWarning, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
    { id: 'bp-pay', title: 'Pay by MoMo', path: '/borlapass/pay', icon: CreditCard, permissions: ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'] },
  ],
};

export default manifest;
