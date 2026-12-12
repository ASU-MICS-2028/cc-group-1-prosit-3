import React from 'react';
import { Route, Routes } from 'react-router-dom';
import { PlaceholderPage } from './shared/components/PlaceholderPage';

export default function App(): React.ReactElement {
  return (
    <Routes>
      <Route
        index
        element={
          <PlaceholderPage
            moduleName="LanePulse Ops"
            remoteName="trafficMf"
            pageTitle="Kalman State & Adaptive Signal Control"
            routePath="/traffic"
            endpoints={['GET /api/v1/traffic/state', 'GET /api/v1/analytics/estimation']}
            roles={['AMA_ADMIN', 'TRAFFIC_OFFICIAL']}
          />
        }
      />
      <Route
        path="forecast"
        element={
          <PlaceholderPage
            moduleName="LanePulse Ops"
            remoteName="trafficMf"
            pageTitle="1-Hour-Ahead ML Congestion Forecast"
            routePath="/traffic/forecast"
            endpoints={['GET /api/v1/analytics/ml-forecast', 'GET /api/v1/analytics/mapreduce']}
            roles={['AMA_ADMIN', 'TRAFFIC_OFFICIAL']}
          />
        }
      />
    </Routes>
  );
}
