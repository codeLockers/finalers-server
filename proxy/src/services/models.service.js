'use strict';

/**
 * Reads and caches AI model metadata from the repository-level `ai/` folder
 * (ai_models.json, ai_model_mirrors.json, ai_required_resources.json).
 *
 * TODO: load the JSON files, validate shape, cache in memory with a TTL.
 */

async function listModels() {
  // TODO: return the parsed contents of ai/ai_models.json
  return [];
}

module.exports = { listModels };