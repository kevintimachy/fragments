// src/routes/api/get.js

const { createSuccessResponse } = require('../../response');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');

/**
 * Get a list of fragments for the current user
 */
module.exports = async (req, res, next) => {
  try {
    logger.debug({ ownerId: req.user }, 'Listing fragments');
    const fragments = await Fragment.byUser(req.user);
    logger.info({ ownerId: req.user, count: fragments.length }, 'Listed fragments');
    return res.status(200).json(createSuccessResponse({ fragments }));
  } catch (err) {
    logger.error({ err, ownerId: req.user }, 'Unable to list fragments');
    return next(err);
  }
};
