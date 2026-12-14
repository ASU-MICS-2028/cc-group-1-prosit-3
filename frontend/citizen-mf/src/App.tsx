import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { RemoteRoot } from '@smartcity/design';
import './index.css';
import { Air } from './pages/Air';
import { Home } from './pages/Home';
import { Me } from './pages/Me';
import { MyReports } from './pages/MyReports';
import { NoSmartphone } from './pages/NoSmartphone';
import { Notifications } from './pages/Notifications';
import { Report } from './pages/Report';
import { Services } from './pages/Services';
import { SignIn } from './pages/SignIn';
import { SmsAlerts } from './pages/SmsAlerts';
import { Tracking } from './pages/Tracking';
import { Welcome } from './pages/Welcome';

export default function App(): React.ReactElement {
  return (
    <RemoteRoot>
      <Routes>
        <Route index element={<Home />} />
        <Route path="welcome" element={<Welcome />} />
        <Route path="sign-in" element={<SignIn />} />
        <Route path="services" element={<Services />} />
        <Route path="report" element={<Report />} />
        <Route path="reports" element={<MyReports />} />
        <Route path="reports/:id" element={<Tracking />} />
        <Route path="air" element={<Air />} />
        <Route path="notifications" element={<Notifications />} />
        <Route path="me" element={<Me />} />
        <Route path="sms" element={<SmsAlerts />} />
        <Route path="no-smartphone" element={<NoSmartphone />} />
        <Route path="*" element={<Navigate to="/citizen" replace />} />
      </Routes>
    </RemoteRoot>
  );
}
