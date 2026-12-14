const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Delete a fragment (metadata and data) for the current user
 */
module.exports = async (req, res, next) => {
  const ownerId = req.user;
  const { id } = req.params;

  // Make sure the fragment exists (and belongs to this user) first
  try {
    await Fragment.byId(ownerId, id);
  } catch (err) {
    logger.warn({ err, ownerId, id }, 'Fragment not found for delete');
    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }

  try {
    await Fragment.delete(ownerId, id);
    logger.info({ ownerId, id }, 'Deleted fragment');
    // 204 No Content: the spec says a successful DELETE has no body
    return res.status(204).end();
  } catch (err) {
    logger.error({ err, ownerId, id }, 'Unable to delete fragment');
    return next(err);
  }
};
