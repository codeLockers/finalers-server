'use strict';

const modelsService = require('../services/models.service');
const { success } = require('../utils/response');

/**
 * HTTP layer for model metadata: parse the request, delegate to the service,
 * shape the response. Keep transport concerns here, not in services.
 */

async function list(req, res) {
  const models = await modelsService.listModels();
  res.json(success(models));
}

// TODO: add more handlers (listMirrors, listRequiredResources, ...)

module.exports = { list };