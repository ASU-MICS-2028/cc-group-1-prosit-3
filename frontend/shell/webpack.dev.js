'use strict';

const { merge } = require('webpack-merge');
const common = require('./webpack.common');

module.exports = () =>
  merge(common(), {
    mode: 'development',
    devtool: 'eval-cheap-module-source-map',
    devServer: {
      port: 3000,
      hot: true,
      historyApiFallback: true,
      headers: {
        'Access-Control-Allow-Origin': '*',
      },
    },
  });
