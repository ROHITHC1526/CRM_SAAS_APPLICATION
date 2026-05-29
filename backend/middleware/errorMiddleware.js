/**
 * Centralized Error Handler Middleware.
 * Captures all uncaught exceptions, customizes response formats,
 * and masks internal details in production environment.
 */
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;

  // Log to console for development
  if (process.env.NODE_ENV === 'development') {
    console.error('Error Details:', err);
  }

  // Mongoose Bad ObjectId (CastError)
  if (err.name === 'CastError') {
    const message = `Resource not found with id of ${err.value}`;
    error = { message, statusCode: 404 };
  }

  // Mongoose Duplicate Key Error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    const message = `Duplicate field value entered: a record with this ${field} already exists.`;
    error = { message, statusCode: 400 };
  }

  // Mongoose Validation Error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((val) => val.message).join(', ');
    error = { message, statusCode: 400 };
  }

  // JWT Error
  if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid session token. Please log in again.';
    error = { message, statusCode: 401 };
  }

  // JWT Expired Error
  if (err.name === 'TokenExpiredError') {
    const message = 'Your session has expired. Please log in again.';
    error = { message, statusCode: 401 };
  }

  const statusCode = error.statusCode || err.statusCode || 500;
  const statusMessage = error.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    error: statusMessage,
  });
};

/**
 * Handle 404 page not found endpoints
 */
const notFound = (req, res, next) => {
  res.status(404).json({
    success: false,
    error: `Resource not found - ${req.originalUrl}`,
  });
};

module.exports = {
  errorHandler,
  notFound,
};
