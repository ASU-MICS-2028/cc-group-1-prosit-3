import { FolderOpen, GitCompare, Lightbulb, Map as MapIcon, PlusCircle } from 'lucide-react';
import type { IModuleManifest, UserRole } from './types';

const PLANNERS: UserRole[] = ['AMA_ADMIN'];

export const manifest: IModuleManifest = {
  id: 'planning',
  title: 'AccraPlan',
  subtitle: 'What-if scenarios and growth forecasts for city planners',
  basePath: '/planning',
  permissions: PLANNERS,
  menus: [
    { id: 'ap-whatif', title: 'What if?', path: '/planning', icon: Lightbulb, permissions: PLANNERS },
    { id: 'ap-saved', title: 'Saved scenarios', path: '/planning/saved', icon: FolderOpen, permissions: PLANNERS },
    { id: 'ap-new', title: 'New scenario', path: '/planning/new', icon: PlusCircle, permissions: PLANNERS },
    { id: 'ap-growth', title: 'Where Accra will grow', path: '/planning/growth', icon: MapIcon, permissions: PLANNERS },
    { id: 'ap-compare', title: 'Compare', path: '/planning/compare', icon: GitCompare, permissions: PLANNERS },
  ],
};

export default manifest;
