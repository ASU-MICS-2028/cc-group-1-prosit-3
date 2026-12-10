import { useCallback, useEffect, useRef, useState } from 'react';
import { smartCityApi } from '../../api/smartCityApi';
import { Toast } from '../../components/ui';
import { fmtTime } from '../../lib/format';
import { binName } from '../../lib/names';
import { enqueue, flush } from '../../lib/outbox';
import { navigate, useRoute as useHashRoute } from '../../lib/router';
import { useConnection, useForcedState, useResource } from '../../lib/runtime';
import type { DispatchPlan, SmartBin } from '../../types/smartCity';
import { RouteScreen } from './RouteScreen';
import { DRIVER_ID, UNDO_SECONDS, useDriverLog, useRoute } from './state';
import { StopScreen } from './StopScreen';

const EMPTY_PLAN: DispatchPlan = {
  generatedAtUtc: new Date().toISOString(),
  totalBinsMonitored: 0,
  priorityStopsCount: 0,
  estimatedDistanceSavedPct: 0,
  stops: [],
};

interface Pending {
  binId: string;
  at: number;
}

export function DriverApp() {
  const segs = useHashRoute().segments;
  const forced = useForcedState();
  const { online } = useConnection();
  const plan = useResource('dispatch', smartCityApi.getDispatchPlan, {
    empty: EMPTY_PLAN,
    refreshMs: 60_000,
  });
  const bins = useResource('bins', () => smartCityApi.getBins(), {
    empty: [] as SmartBin[],
    refreshMs: 60_000,
  });
  const binId = segs[1] === 'stop' ? segs[2] : undefined;
  const route = useRoute(plan.data?.stops ?? null, forced === 'empty' && !binId);
  const [log, setLog] = useDriverLog();
  const [pending, setPending] = useState<Pending | null>(null);
  const [left, setLeft] = useState(UNDO_SECONDS);
  const onlineRef = useRef(online);
  onlineRef.current = online;

  /** Sends a collection, or keeps it on the phone until the connection is back. */
  const send = useCallback((binId: string) => {
    const queue = () => enqueue('collect', `${binName(binId)} collected`, { binId });
    if (!onlineRef.current) {
      queue();
      return;
    }
    smartCityApi.collectBin(binId, DRIVER_ID).catch(queue);
  }, []);

  useEffect(() => {
    if (!pending) return;
    setLeft(UNDO_SECONDS);
    const tick = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    const done = window.setTimeout(() => {
      send(pending.binId);
      setPending(null);
    }, UNDO_SECONDS * 1000);
    return () => {
      window.clearInterval(tick);
      window.clearTimeout(done);
    };
  }, [pending, send]);

  useEffect(() => {
    if (!online || forced) return;
    void flush({
      collect: async (item) => {
        await smartCityApi.collectBin((item.payload as { binId: string }).binId, DRIVER_ID);
      },
    });
  }, [online, forced]);

  const collect = (binId: string, photo: boolean, nextBinId: string | null) => {
    if (pending) send(pending.binId);
    setLog(binId, { status: 'collected', at: Date.now(), photo });
    setPending({ binId, at: Date.now() });
    navigate(nextBinId ? `/driver/stop/${nextBinId}` : '/driver');
  };
  const undo = () => {
    if (!pending) return;
    setLog(pending.binId, null);
    const id = pending.binId;
    setPending(null);
    navigate(`/driver/stop/${id}`);
  };

  return (
    <div className="ds drv drv-app">
      {binId ? (
        <StopScreen
          binId={binId}
          plan={plan}
          bins={bins}
          stops={route.stops}
          log={log}
          setLog={setLog}
          onCollect={collect}
        />
      ) : (
        <RouteScreen plan={plan} route={route} log={log} />
      )}
      {pending && (
        <Toast
          bottom={binId ? 168 : 24}
          action={
            <button
              type="button"
              className="link"
              onClick={undo}
              style={{
                fontSize: 18,
                background: 'none',
                border: 0,
                color: 'inherit',
                textDecoration: 'underline',
              }}
            >
              Undo {left} s
            </button>
          }
        >
          <span style={{ fontSize: 18, lineHeight: '24px' }}>
            {binName(pending.binId)} collected at {fmtTime(pending.at)}
          </span>
        </Toast>
      )}
    </div>
  );
}
