'use strict';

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
    new ForkTsCheckerWebpackPlugin({
      typescript: {
        configFile: path.resolve(__dirname, 'tsconfig.json'),
      },
    }),
  ],
  stats: 'errors-warnings',
});
