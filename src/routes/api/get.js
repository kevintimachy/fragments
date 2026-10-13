// src/routes/api/get.js

const { createSuccessResponse } = require('../../response');
const { Fragment } = require('../../model/fragment');

/**
 * Get a list of fragments for the current user
 */
module.exports = async (req, res, next) => {
  try {
    const fragments = await Fragment.byUser(req.user);
    return res.status(200).json(createSuccessResponse({ fragments }));
  } catch (err) {
    return next(err);
  }
};
