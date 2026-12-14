// src/routes/api/index.js

/**
 * The main entry-point for the v1 version of the fragments API.
 */
const express = require('express');
const contentType = require('content-type');
const { Fragment } = require('../../model/fragment');
const logger = require('../../logger');

// Create a router on which to mount our API endpoints
const router = express.Router();

// Support sending various Content-Types on the body up to 5M in size
const rawBody = () =>
  express.raw({
    inflate: true,
    limit: '5mb',
    type: (req) => {
      // See if we can parse this content type. If we can, `req.body` will be
      // a Buffer (e.g., `Buffer.isBuffer(req.body) === true`). If not, `req.body`
      // will be equal to an empty Object `{}` and `Buffer.isBuffer(req.body) === false`
      try {
        const { type } = contentType.parse(req);
        const supported = Fragment.isSupportedType(type);
        logger.debug({ contentType: type, supported }, 'Parsed request Content-Type');
        return supported;
      } catch (err) {
        logger.warn({ err, contentType: req.headers['content-type'] }, 'Invalid Content-Type');
        return false;
      }
    },
  });

// GET /v1/fragments (optionally ?expand=1)
router.get('/fragments', require('./get'));
// GET /v1/fragments/:id
router.get('/fragments/:id', require('./get-by-id'));
// GET /v1/fragments/:id/info (and /metadata) returns a fragment's metadata
router.get('/fragments/:id/info', require('./get-metadata'));
router.get('/fragments/:id/metadata', require('./get-metadata'));
// POST /v1/fragments
router.post('/fragments', rawBody(), require('./post'));
// PUT /v1/fragments/:id replaces a fragment's data (same type only)
router.put('/fragments/:id', rawBody(), require('./put'));
// DELETE /v1/fragments/:id deletes a fragment
router.delete('/fragments/:id', require('./delete'));

module.exports = router;
