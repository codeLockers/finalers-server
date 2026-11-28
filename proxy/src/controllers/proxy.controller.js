'use strict';

const deepseekService = require('../services/deepseek.service');

/**
 * HTTP layer for forwarding requests to the upstream provider.
 * TODO: implement request validation, streaming pass-through, headers.
 */

async function chat(req, res) {
  const result = await deepseekService.chat(req.body);
  res.json(result);
}

module.exports = { chat };