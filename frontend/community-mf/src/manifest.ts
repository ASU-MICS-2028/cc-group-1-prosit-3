import { Inbox, MessageCircleQuestion, MessagesSquare, ShieldQuestion, SlidersHorizontal, Users, Vote } from 'lucide-react';
import type { IModuleManifest, UserRole } from './types';

const RESIDENTS: UserRole[] = ['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER'];

export const manifest: IModuleManifest = {
  id: 'community',
  title: 'AccraVoice',
  subtitle: 'Residents vote on, question and shape the rules the city AI follows',
  basePath: '/community',
  permissions: RESIDENTS,
  menus: [
    { id: 'av-say', title: 'Have your say', path: '/community', icon: Vote, permissions: RESIDENTS },
    { id: 'av-ask', title: 'Ask or propose', path: '/community/ask', icon: MessageCircleQuestion, permissions: RESIDENTS },
    { id: 'av-talk', title: 'Discussion', path: '/community/discussion', icon: MessagesSquare, permissions: RESIDENTS },
    { id: 'av-area', title: 'My area settings', path: '/community/neighbourhood', icon: SlidersHorizontal, permissions: RESIDENTS },
    { id: 'av-challenge', title: 'Question a decision', path: '/community/challenge', icon: ShieldQuestion, permissions: RESIDENTS },
    { id: 'av-leader', title: 'Community leader', path: '/community/leader', icon: Users, permissions: RESIDENTS },
    { id: 'av-responds', title: 'AMA replies', path: '/community/responds', icon: Inbox, badge: 14, permissions: ['AMA_ADMIN'] },
  ],
};

export default manifest;
