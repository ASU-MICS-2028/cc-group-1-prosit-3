import React from 'react';
import { ReportFlow } from '@smartcity/design';

export function Report(): React.ReactElement {
  return (
    <ReportFlow
      categories={['bin', 'drain', 'rubbish', 'flood', 'outage', 'light', 'jam', 'signal', 'pipe', 'other']}
      initial="drain"
      back={{ to: '/citizen', label: 'Back to home' }}
      trackTo="/citizen/reports/2481"
      homeTo="/citizen"
    />
  );
}
