'use strict';

/**
 * 联调测试用服务，返回假数据。仅用于验证 route → controller → service 链路是否打通。
 */

async function ping(requestInfo = {}) {
  return {
    message: 'pong',
    serverTime: new Date().toISOString(),
    env: process.env.NODE_ENV || 'development',
    echo: requestInfo,
    sample: [
      { id: 'mock-1', name: '测试数据 A' },
      { id: 'mock-2', name: '测试数据 B' },
    ],
  };
}

module.exports = { ping };