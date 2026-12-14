import React from 'react';
import { useApi, type MapReduceOutputs } from './api';
import { SAMPLE_MAPREDUCE } from './samples';
import { Note } from './ui';

/** Results of the four nightly MapReduce jobs, as the API serves them. */
export function useBatch() {
  return useApi<MapReduceOutputs>('/api/v1/analytics/mapreduce', SAMPLE_MAPREDUCE);
}

/** One line under a batch table that says which run the numbers come from. */
export function BatchNote({ data, source }: { data: MapReduceOutputs; source: string }): React.ReactElement {
  const when = data.run_at ? new Date(data.run_at).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : null;
  const where =
    source === 'sample'
      ? 'Sample results shown because the city API did not answer.'
      : data.run_source === 'emr'
        ? `From the nightly MapReduce run on the cluster${when ? `, ${when}` : ''}.`
        : 'From a sample MapReduce run on generated data, not yet from the cluster.';
  return (
    <Note>
      {where}
      {data.run_input ? ` Input: ${data.run_input}.` : ''}
    </Note>
  );
}

export function hourLabel(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}
