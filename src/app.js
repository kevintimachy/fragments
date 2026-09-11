// src/app.js

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');

// author and version from package.json file
const { author, version } = require('../package.json');

const logger = require('./logger');
const pino = require('pino-http')({
  logger: logger,
});

// Create an axpress app instance we can use to attch middleware and HTTP routes
const app = express();

//Use pino logging middleware to log all HTTP requests and responses
app.use(pino);

// Use helmet to add security headers to all HTTP responses
app.use(helmet());

// Use cors to allow cross-origin requests from any origin
app.use(cors());

//Define a simple health check route. If the server is running, this route will return a 200 OK response with a JSON body containing the author and version of the application.
app.get('/health', (req, res) => {
  // Clients shouldn't cache this response (always request it fresh)
  // See: https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching#controlling_caching
  res.setHeader('Cache-Control', 'no-cache');

  // Send a 200 'OK' response with info about our repo
  res.status(200).json({
    status: 'ok',
    description: 'fragments service running',
    author,
    githubUrl: 'https://github.com/kevintimachy/fragments',
    version,
    timestamp: new Date().toISOString(),
  });
});

// Add 404 middleware to handle any requests for resources that can't be found.
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Resource not found',
    code: 404,
  });
});

// Add error-handling middleware to deal with anything else
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // We may already have an error response we can use, but if not,
  // use a generic `500` server error and message.
  const status = err.status || 500;
  const message = err.message || 'Server error: unable to process request';

  // If this is a server error, log something so we can see what's going on.
  if (status > 499) {
    logger.error({ err }, 'Error processing request');
  }

  res.status(status).json({
    status: 'error',
    error: {
      message,
      code: status,
    },
  });
});

// Export oour app instance so we can access it in server.js
module.exports = app;

