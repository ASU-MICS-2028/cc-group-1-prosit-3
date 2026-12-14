// webpack 5's import.meta.webpackContext, used to load optional files (src/geo/accra-city.json).
interface WebpackContext {
  keys(): string[];
  (id: string): Promise<unknown>;
}

interface ImportMeta {
  webpackContext(dir: string, options: { recursive?: boolean; regExp?: RegExp; mode?: 'sync' | 'lazy' | 'eager' | 'weak' | 'lazy-once' }): WebpackContext;
}
