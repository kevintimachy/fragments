const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const { createSuccessResponse, createErrorResponse } = require('../../response');
const logger = require('../../logger');

/**
 * Create a new fragment using the raw request body.
 */
module.exports = async (req, res, next) => {
  const header = req.headers['content-type'];
  let type;

  logger.debug({ ownerId: req.user, contentType: header }, 'Creating fragment');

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

  try {
    const fragment = new Fragment({
      ownerId: req.user,
      type: header,
      size: req.body.length,
    });
    await fragment.setData(req.body);

    const apiUrl = process.env.API_URL || `http://${req.headers.host}`;
    const location = new URL(`/v1/fragments/${fragment.id}`, apiUrl).toString();

    logger.info(
      { ownerId: req.user, id: fragment.id, type: fragment.type, size: fragment.size },
      'Created fragment'
    );

    return res
      .location(location)
      .status(201)
      .json(createSuccessResponse({ fragment }));
  } catch (err) {
    logger.error({ err, ownerId: req.user, contentType: header }, 'Unable to create fragment');
    return next(err);
  }
};
