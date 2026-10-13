const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Get a fragment's raw data for the current user.
 */
module.exports = async (req, res, next) => {
  let fragment;

  // The representation can depend on the Accept header, so caches must account for it
  res.vary('Accept');

  try {
    logger.debug({ ownerId: req.user, id: req.params.id }, 'Getting fragment');
    fragment = await Fragment.byId(req.user, req.params.id);
  } catch (err) {
    logger.warn({ err, ownerId: req.user, id: req.params.id }, 'Fragment not found');
    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }

  try {
    const data = await fragment.getData();
    logger.info({ ownerId: req.user, id: fragment.id, size: fragment.size }, 'Retrieved fragment');
    return res.status(200).type(fragment.type).send(data);
  } catch (err) {
    logger.error({ err, ownerId: req.user, id: fragment.id }, 'Unable to retrieve fragment data');
    return next(err);
  }
};
