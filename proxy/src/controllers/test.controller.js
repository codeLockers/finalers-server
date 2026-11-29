'use strict';

const testService = require('../services/test.service');
const { success } = require('../utils/response');

/**
 * 联调测试用控制器。仅用于验证链路连通性，正式接口请勿依赖。
 */

async function ping(req, res) {
  const result = await testService.ping({
    method: req.method,
    path: req.originalUrl,
    query: req.query,
  });
  res.json(success(result));
}

module.exports = { ping };