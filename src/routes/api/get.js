// src/routes/api/get.js

const { createSuccessResponse } = require('../../response');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');

/**
 * Get a list of fragment ids for the current user, or full metadata with ?expand=1
 */
module.exports = async (req, res, next) => {
  try {
    const expand = req.query.expand === '1';
    logger.debug({ ownerId: req.user, expand }, 'Listing fragments');
    const fragments = await Fragment.byUser(req.user, expand);
    logger.info({ ownerId: req.user, count: fragments.length }, 'Listed fragments');
    return res.status(200).json(createSuccessResponse({ fragments }));
  } catch (err) {
    logger.error({ err, ownerId: req.user }, 'Unable to list fragments');
    return next(err);
  }
};
