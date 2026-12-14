const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const { createSuccessResponse, createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Replace the data of one of the current user's fragments using the raw request body.
 * A fragment's type can't change, so the Content-Type must match the original.
 */
module.exports = async (req, res, next) => {
  const ownerId = req.user;
  const { id } = req.params;
  const header = req.headers['content-type'];
  let type;

  try {
    ({ type } = contentType.parse(req));
  } catch (err) {
    logger.warn({ err, contentType: header }, 'Invalid Content-Type');
    return res.status(415).json(createErrorResponse(415, 'Unsupported Media Type'));
  }

  if (!Fragment.isSupportedType(type) || !Buffer.isBuffer(req.body)) {
    logger.warn({ contentType: header }, 'Unsupported Content-Type');
    return res.status(415).json(createErrorResponse(415, 'Unsupported Media Type'));
  }

  let fragment;
  try {
    fragment = await Fragment.byId(ownerId, id);
  } catch (err) {
    logger.warn({ err, ownerId, id }, 'Fragment not found for update');
    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }

  // Compare media types only, so a different (or missing) charset is still allowed
  if (type !== fragment.mimeType) {
    logger.warn({ ownerId, id, type, existing: fragment.mimeType }, 'Fragment type mismatch');
    return res
      .status(400)
      .json(
        createErrorResponse(
          400,
          `fragment type cannot be changed from ${fragment.mimeType} to ${type}`
        )
      );
  }

  try {
    await fragment.setData(req.body);
    logger.info({ ownerId, id, size: fragment.size }, 'Updated fragment');
    return res.status(200).json(createSuccessResponse({ fragment }));
  } catch (err) {
    logger.error({ err, ownerId, id }, 'Unable to update fragment');
    return next(err);
  }
};
