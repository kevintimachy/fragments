const { Fragment } = require('../../model/fragment');
const { createErrorResponse } = require('../../response');

/**
 * Get a fragment's raw data for the current user.
 */
module.exports = async (req, res, next) => {
  let fragment;

  try {
    fragment = await Fragment.byId(req.user, req.params.id);
  } catch {
    return res.status(404).json(createErrorResponse(404, 'Fragment not found'));
  }

  try {
    const data = await fragment.getData();
    return res.status(200).type(fragment.type).send(data);
  } catch (err) {
    return next(err);
  }
};
