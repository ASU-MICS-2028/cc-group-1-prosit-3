import React from 'react';
import { ReportFlow } from '@smartcity/design';

export function Report(): React.ReactElement {
  return (
    <ReportFlow
      title="Report a road problem"
      categories={['jam', 'signal', 'flood', 'light', 'other']}
      initial="jam"
      back={{ to: '/accramove', label: 'Back to AccraMove' }}
      trackTo="/citizen/reports"
      homeTo="/accramove"
    />
  );
}
