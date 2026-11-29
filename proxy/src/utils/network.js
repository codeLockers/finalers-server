'use strict';

const os = require('node:os');

/**
 * 获取本机所有非内部 IPv4 地址（即局域网 IP），并附带网卡名，
 * 便于区分真实网卡（如 Wi-Fi 的 en0）与虚拟网卡（VPN/代理的 utun 等）。
 * 跳过 127.0.0.1 等内部回环地址以及 IPv6 地址。
 *
 * @returns {{ name: string, address: string }[]}
 */
function getLocalIps() {
  const interfaces = os.networkInterfaces();
  const result = [];

  for (const name of Object.keys(interfaces)) {
    for (const net of interfaces[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        result.push({ name, address: net.address });
      }
    }
  }

  return result;
}

module.exports = { getLocalIps };