const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Get a fragment's data for the current user, converted to the best format
 * the client's Accept header allows (e.g., Markdown as text/html).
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

  // formats lists the fragment's own type first, so it wins when the client accepts anything
  const type = req.accepts(fragment.formats);
  if (!type) {
    logger.warn(
      { ownerId: req.user, id: fragment.id, accept: req.headers.accept, formats: fragment.formats },
      'Unable to satisfy Accept header'
    );
    return res.status(406).json(createErrorResponse(406, 'Not Acceptable'));
  }

  try {
    const data = fragment.convert(await fragment.getData(), type);
    logger.info(
      { ownerId: req.user, id: fragment.id, size: fragment.size, type },
      'Retrieved fragment'
    );
    // Keep the original Content-Type (and charset) when no conversion was needed
    return res
      .status(200)
      .type(type === fragment.mimeType ? fragment.type : type)
      .send(data);
  } catch (err) {
    logger.error({ err, ownerId: req.user, id: fragment.id }, 'Unable to retrieve fragment data');
    return next(err);
  }
};
