'use strict';

const modelsService = require('../services/models.service');
const { success } = require('../utils/response');

/**
 * HTTP layer for model metadata: parse the request, delegate to the service,
 * shape the response. Keep transport concerns here, not in services.
 */

/** GET /api/models -> ai_models.json 的 data */
async function list(req, res) {
  const models = await modelsService.listModels();
  res.json(success(models));
}

/** GET /api/models/mirrors -> ai_model_mirrors.json 的 data */
async function listMirrors(req, res) {
  const mirrors = await modelsService.listMirrors();
  res.json(success(mirrors));
}

/** GET /api/models/required-resources -> ai_required_resources.json 的 data */
async function listRequiredResources(req, res) {
  const resources = await modelsService.listRequiredResources();
  res.json(success(resources));
}

module.exports = { list, listMirrors, listRequiredResources };
