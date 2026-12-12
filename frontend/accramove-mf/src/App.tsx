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
            moduleName="AccraMove (Citizen Traffic)"
            remoteName="accraMoveMf"
            pageTitle="Live Accra Commute Corridors"
            routePath="/accramove"
            endpoints={['GET /api/v1/traffic/state']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
      <Route
        path="planner"
        element={
          <PlaceholderPage
            moduleName="AccraMove (Citizen Traffic)"
            remoteName="accraMoveMf"
            pageTitle="1-Hour ML Departure Advisor"
            routePath="/accramove/planner"
            endpoints={['GET /api/v1/analytics/ml-forecast']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
      <Route
        path="report"
        element={
          <PlaceholderPage
            moduleName="AccraMove (Citizen Traffic)"
            remoteName="accraMoveMf"
            pageTitle="Report Traffic Jam or Broken Signal"
            routePath="/accramove/report"
            endpoints={['POST /api/v1/telemetry/ingest']}
            roles={['AMA_ADMIN', 'CITIZEN', 'BUSINESS_OWNER']}
          />
        }
      />
    </Routes>
  );
}
