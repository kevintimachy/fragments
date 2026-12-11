// src/routes/index.js

const express = require('express');
const { hostname } = require('os');
// Our authentication middleware
const { authenticate } = require('../auth');
const { createSuccessResponse } = require('../response');

// version and author from package.json
const { version, author } = require('../../package.json');

// Create a router that we can use to mount our API
const router = express.Router();

/**
 * Expose all of our API routes on /v1/* to include an API version.
 */
router.use(`/v1`, authenticate(), require('./api'));

/**
 * Health check route to verify that the server is running and healthy.  This is useful for monitoring and alerting.
 */
router.get('/', (req, res) => {
  // Clients shouldn't cache this response (always request it fresh)
  res.setHeader('Cache-Control', 'no-cache');
  // Send a 200 'OK' response
  res.status(200).json(
    createSuccessResponse({
      description: 'fragments service running',
      author,
      githubUrl: 'https://github.com/kevintimachy/fragments',
      version,
      timestamp: new Date().toISOString(),
      // Include the hostname in the response
      hostname: hostname(),
    })
  );
});

module.exports = router;
