import { Code2, Database, EyeOff, Target, Table2 } from 'lucide-react';
import type { IModuleManifest, UserRole } from './types';

const EVERYONE: UserRole[] = ['AMA_ADMIN', 'WASTE_OFFICIAL', 'WASTE_DRIVER', 'POWER_OFFICIAL', 'TRAFFIC_OFFICIAL', 'CITIZEN', 'BUSINESS_OWNER'];

export const manifest: IModuleManifest = {
  id: 'opendata',
  title: 'Open data',
  subtitle: 'Free city datasets, an API and SDG 11 progress, with nothing that identifies a person',
  basePath: '/opendata',
  permissions: EVERYONE,
  menus: [
    { id: 'od-portal', title: 'Datasets', path: '/opendata', icon: Database, permissions: EVERYONE },
    { id: 'od-dataset', title: 'Traffic counts', path: '/opendata/dataset', icon: Table2, permissions: EVERYONE },
    { id: 'od-api', title: 'API', path: '/opendata/api', icon: Code2, permissions: EVERYONE },
    { id: 'od-sdg', title: 'SDG 11 progress', path: '/opendata/sdg11', icon: Target, permissions: EVERYONE },
    { id: 'od-privacy', title: "What we don't publish", path: '/opendata/privacy', icon: EyeOff, permissions: EVERYONE },
  ],
};

export default manifest;
