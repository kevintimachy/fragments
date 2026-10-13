// src/app.js

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const passport = require('passport');
const authenticate = require('./auth/index.js');
const { createErrorResponse } = require('./response');

const logger = require('./logger');
const pino = require('pino-http')({
  logger: logger,
});

// Create an express app instance we can use to attach middleware and HTTP routes
const app = express();

// Use pino logging middleware to log all HTTP requests and responses
app.use(pino);

// Use helmet to add security headers to all HTTP responses
app.use(helmet());

// Use cors to allow cross-origin requests from any origin, and let browsers
// read the Location header returned when a fragment is created
app.use(cors({ exposedHeaders: ['Location'] }));

// Use gzip/deflate compression middleware
app.use(compression());

// Set up our passport authentication middleware
passport.use(authenticate.strategy());
app.use(passport.initialize());

// Define our routes for the API, which will be mounted at the `/v1` path prefix
app.use('/', require('./routes'));

// Add 404 middleware to handle any requests for resources that can't be found.
app.use((req, res) => {
  logger.warn({ method: req.method, url: req.originalUrl }, 'Route not found');
  res.status(404).json(createErrorResponse(404, 'Resource not found'));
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
  } else {
    logger.warn({ err, status }, 'Client error processing request');
  }

  res.status(status).json(createErrorResponse(status, message));
});

// Export our app instance so we can access it in server.js
module.exports = app;
