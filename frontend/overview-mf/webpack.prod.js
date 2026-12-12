'use strict';

const { merge } = require('webpack-merge');
const common = require('./webpack.common');

module.exports = () =>
  merge(common(), {
    mode: 'production',
    devtool: false,
    // remoteEntry.js keeps its fixed name (the registry points at it); its chunks are content-hashed
    // so a redeploy is never served from a stale browser cache.
    output: {
      chunkFilename: '[name].[contenthash:8].js',
    },
  });
