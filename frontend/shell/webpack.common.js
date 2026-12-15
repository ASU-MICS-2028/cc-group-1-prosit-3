'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const webpack = require('webpack');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const ForkTsCheckerWebpackPlugin = require('fork-ts-checker-webpack-plugin');

const { ModuleFederationPlugin } = webpack.container;

const SRC_DIR = path.resolve(__dirname, 'src');
const DIST_DIR = path.resolve(__dirname, 'dist');
const PUBLIC_DIR = path.resolve(__dirname, 'public');
// The shell takes only the design kit's UI components (the dropdown), compiled from the workspace package.
const DESIGN_DIR = path.join(path.dirname(require.resolve('@smartcity/design/package.json')), 'src');

/*
 * Copies public/ (manifest, icons, service worker) into dist/ next to index.html, which HtmlWebpackPlugin
 * writes itself. sw.js is added last, with a hash of every final file in place of __BUILD_ID__, so a
 * release that changes any bundle starts a fresh cache and an unchanged one keeps it.
 */
class PublicFilesPlugin {
  constructor(dir) {
    this.dir = dir;
  }

  apply(compiler) {
    const { Compilation, sources } = webpack;
    compiler.hooks.thisCompilation.tap('PublicFilesPlugin', (compilation) => {
      const walk = (dir) =>
        fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
          entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)],
        );
      const files = () =>
        walk(this.dir)
          .map((file) => ({ file, name: path.relative(this.dir, file).split(path.sep).join('/') }))
          .filter(({ name }) => name !== 'index.html');

      compilation.hooks.processAssets.tap({ name: 'PublicFilesPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL }, () => {
        for (const { file, name } of files()) {
          compilation.fileDependencies.add(file);
          if (name !== 'sw.js') compilation.emitAsset(name, new sources.RawSource(fs.readFileSync(file)));
        }
      });

      compilation.hooks.processAssets.tap({ name: 'PublicFilesPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_REPORT }, (assets) => {
        const sw = files().find(({ name }) => name === 'sw.js');
        if (!sw) return;
        const hash = crypto.createHash('sha256');
        for (const name of Object.keys(assets).sort()) hash.update(name).update(assets[name].buffer());
        const buildId = hash.digest('hex').slice(0, 12);
        const body = fs.readFileSync(sw.file, 'utf-8').replaceAll('__BUILD_ID__', buildId);
        compilation.emitAsset('sw.js', new sources.RawSource(body));
      });
    });
  }
}

const SHARED_SINGLETONS = {
  react: { singleton: true, eager: false, requiredVersion: '18.3.1' },
  'react-dom': { singleton: true, eager: false, requiredVersion: '18.3.1' },
  'react-router-dom': { singleton: true, eager: false, requiredVersion: '^7.18.7' },
  'lucide-react': { singleton: true, eager: false, requiredVersion: '^0.468.0' },
};

module.exports = () => ({
  context: path.resolve(__dirname),
  entry: {
    shell: path.join(SRC_DIR, 'shell', 'index.tsx'),
  },
  output: {
    path: DIST_DIR,
    // The host is always served from the site root; 'auto' made deep links such as /citizen/air request /citizen/shell.js.
    publicPath: '/',
    clean: true,
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.jsx', '.js', '.json'],
    alias: {
      '@': SRC_DIR,
      '@shell': path.join(SRC_DIR, 'shell'),
      '@modules': path.join(SRC_DIR, 'modules'),
    },
  },
  module: {
    rules: [
      {
        test: /\.[jt]sx?$/,
        include: [SRC_DIR, DESIGN_DIR],
        exclude: /node_modules/,
        use: [{ loader: 'ts-loader', options: { transpileOnly: true } }],
      },
      {
        test: /\.css$/,
        use: [
          'style-loader',
          { loader: 'css-loader', options: { importLoaders: 1 } },
          'postcss-loader',
        ],
      },
    ],
  },
  plugins: [
    new ModuleFederationPlugin({
      name: 'shell',
      shared: SHARED_SINGLETONS,
    }),
    new HtmlWebpackPlugin({
      template: path.join(PUBLIC_DIR, 'index.html'),
      filename: 'index.html',
      inject: 'body',
    }),
    new PublicFilesPlugin(PUBLIC_DIR),
    new ForkTsCheckerWebpackPlugin({
      typescript: {
        configFile: path.resolve(__dirname, 'tsconfig.json'),
      },
    }),
  ],
  stats: 'errors-warnings',
});
