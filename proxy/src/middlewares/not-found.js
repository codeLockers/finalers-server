'use strict';

const { fail } = require('../utils/response');

/**
 * 404 handler for unmatched routes. Registered just before the error handler.
 */
module.exports = function notFound(req, res) {
  res.status(404).json(fail(404, `Not found: ${req.method} ${req.originalUrl}`));
};