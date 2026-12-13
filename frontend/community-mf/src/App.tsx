import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Allowed, RemoteRoot } from '@smartcity/design';
import './index.css';
import { AmaResponds } from './pages/AmaResponds';
import { Ask } from './pages/Ask';
import { Challenge } from './pages/Challenge';
import { Controls } from './pages/Controls';
import { Discussion } from './pages/Discussion';
import { HowAiWorks } from './pages/HowAiWorks';
import { LeaderView } from './pages/LeaderView';
import { ProposalDetail } from './pages/ProposalDetail';
import { Proposals } from './pages/Proposals';
import { YourInputResult } from './pages/YourInputResult';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<Proposals />} />
        <Route path="proposal" element={<ProposalDetail />} />
        <Route path="result" element={<YourInputResult />} />
        <Route path="ask" element={<Ask />} />
        <Route path="discussion" element={<Discussion />} />
        <Route path="neighbourhood" element={<Controls />} />
        <Route path="how-ai-works" element={<HowAiWorks />} />
        <Route path="challenge" element={<Challenge />} />
        <Route path="leader" element={<LeaderView />} />
        <Route
          path="responds"
          element={
            <Allowed roles={['AMA_ADMIN']}>
              <AmaResponds />
            </Allowed>
          }
        />
        <Route path="*" element={<Navigate to="/community" replace />} />
      </Routes>
    </RemoteRoot>
  );
}
