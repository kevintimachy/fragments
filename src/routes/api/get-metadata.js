const { Fragment } = require('../../model/fragment');
const { createSuccessResponse, createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Get a fragment's metadata for the current user.
 */
module.exports = async (req, res) => {
  try {
    logger.debug({ ownerId: req.user, id: req.params.id }, 'Getting fragment metadata');
    const fragment = await Fragment.byId(req.user, req.params.id);
    return res.status(200).json(createSuccessResponse({ fragment }));
  } catch (err) {
    logger.warn({ err, ownerId: req.user, id: req.params.id }, 'Fragment not found');
    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }
};
