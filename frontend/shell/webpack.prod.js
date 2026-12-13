'use strict';

const { merge } = require('webpack-merge');
const common = require('./webpack.common');

module.exports = () =>
  merge(common(), {
    mode: 'production',
    devtool: false,
    // Content-hashed names so a redeploy is never served from a stale browser cache.
    output: {
      filename: '[name].[contenthash:8].js',
      chunkFilename: '[name].[contenthash:8].js',
    },
  });
