import React from 'react';
import type { IModuleManifest, IRemoteModuleConfig } from '@/types';

declare const __webpack_init_sharing__: (scope: string) => Promise<void>;
declare const __webpack_share_scopes__: { default: unknown };

interface WebpackContainer {
  init: (scope: unknown) => Promise<void>;
  get: (module: string) => Promise<() => unknown>;
}

const LOAD_TIMEOUT_MS = 8000;
const pendingScriptLoads = new Map<string, Promise<void>>();
const initializedContainers = new Set<string>();

function getWindowContainer(remoteEntryName: string): WebpackContainer | undefined {
  return (window as unknown as Record<string, WebpackContainer | undefined>)[remoteEntryName];
}

export const loadRemoteScript = (
  remoteEntryName: string,
  remoteEntryUrl: string,
  timeoutMs: number = LOAD_TIMEOUT_MS,
): Promise<void> => {
  if (getWindowContainer(remoteEntryName)) {
    return Promise.resolve();
  }

  const inflight = pendingScriptLoads.get(remoteEntryName);
  if (inflight) {
    return inflight;
  }

  const scriptId = `remote-${remoteEntryName}`;

  const loadPromise = new Promise<void>((resolve, reject) => {
    let settled = false;

    const finish = (error?: Error): void => {
      if (settled) {
        return;
      }
      settled = true;
      pendingScriptLoads.delete(remoteEntryName);
      if (error) {
        reject(error);
        return;
      }
      resolve();
    };

    const timer = setTimeout(() => {
      finish(new Error(`Timeout loading ${remoteEntryName} from ${remoteEntryUrl}`));
    }, timeoutMs);

    const existing = document.getElementById(scriptId);
    if (existing) {
      existing.remove();
    }

    const script = document.createElement('script');
    script.id = scriptId;
    script.src = remoteEntryUrl;
    script.type = 'text/javascript';
    script.async = true;

    script.onload = (): void => {
      clearTimeout(timer);
      if (getWindowContainer(remoteEntryName)) {
        finish();
        return;
      }
      finish(new Error(`Container "${remoteEntryName}" missing after loading ${remoteEntryUrl}`));
    };

    script.onerror = (): void => {
      clearTimeout(timer);
      script.remove();
      finish(new Error(`Failed to fetch remoteEntry from ${remoteEntryUrl}`));
    };

    document.head.appendChild(script);
  });

  pendingScriptLoads.set(remoteEntryName, loadPromise);
  return loadPromise;
};

async function loadExposedModule<T>(
  config: IRemoteModuleConfig,
  exposedModule: './manifest' | './App',
): Promise<T> {
  await loadRemoteScript(config.remoteEntryName, config.remoteEntryUrl);
  await __webpack_init_sharing__('default');

  const container = getWindowContainer(config.remoteEntryName);
  if (!container) {
    throw new Error(`Remote container "${config.remoteEntryName}" not found`);
  }

  if (!initializedContainers.has(config.remoteEntryName)) {
    await container.init(__webpack_share_scopes__.default);
    initializedContainers.add(config.remoteEntryName);
  }

  const factory = await container.get(exposedModule);
  const mod = factory() as { default?: T };
  return (mod.default ?? (mod as unknown as T)) as T;
}

export const loadRemoteManifest = (config: IRemoteModuleConfig): Promise<IModuleManifest> =>
  loadExposedModule<IModuleManifest>(config, './manifest');

// One lazy component per remote for the life of the page. React Router runs navigations as
// transitions, and React discards hook state (useMemo) from a render that suspends before it
// commits; creating React.lazy during render therefore produced a new, never-settled component on
// every retry, and switching to another remote left the previous one on screen.
const remoteAppComponents = new Map<string, React.LazyExoticComponent<React.ComponentType>>();

export const createRemoteAppComponent = (
  config: IRemoteModuleConfig,
): React.LazyExoticComponent<React.ComponentType> => {
  const cacheKey = `${config.remoteEntryName}@${config.remoteEntryUrl}`;
  const cached = remoteAppComponents.get(cacheKey);
  if (cached) {
    return cached;
  }

  const component = React.lazy(async () => {
    try {
      const Component = await loadExposedModule<React.ComponentType>(config, './App');
      return { default: Component };
    } catch (err) {
      // Let the error boundary's retry build a fresh component instead of replaying the failure.
      remoteAppComponents.delete(cacheKey);
      throw err;
    }
  });
  remoteAppComponents.set(cacheKey, component);
  return component;
};
