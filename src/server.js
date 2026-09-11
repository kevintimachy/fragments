/* eslint-disable no-undef */
// src/server.js

// We want to gracefully shut down our server
const stoppable = require('stoppable');

// Get our logger instance from the logger module
const logger = require('./logger');

// Get our express app instance from the app module
const app = require('./app');

// Get the desired port from the environment variables, or default to 8080 if not specified
const port = parseInt(process.env.PORT || 8080, 10);

// Start a server listening on this port
const server = stoppable(
  app.listen(port, () => {
    //Log a message that the server has started, and which port it's using.
    logger.info(`Server started on port ${port}`);
  })
);

//Export out server instance so that other parts of our code can access it if nesessary (for example, for testing purposes)
module.exports = server;
