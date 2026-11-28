'use strict';

/**
 * 404 handler for unmatched routes. Registered just before the error handler.
 */
module.exports = function notFound(req, res) {
  res.status(404).json({
    error: { message: `Not found: ${req.method} ${req.originalUrl}` },
  });
};