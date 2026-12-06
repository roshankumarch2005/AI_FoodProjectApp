const ErrorHandler = require("../utils/errorHandler");

module.exports = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  const env = (process.env.NODE_ENV || "PRODUCTION").toUpperCase();

  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode;

  if (err.name === "CastError") {
    const message = `Resource not found. Invalid: ${err.path}`;
    error = new ErrorHandler(message, 400);
  }

  if (err.name === "ValidationError") {
    const message = Object.values(err.errors)
      .map((value) => value.message)
      .join(", ");
    error = new ErrorHandler(message, 400);
  }

  if (err.code === 11000) {
    const message = `Duplicate ${Object.keys(err.keyValue).join(", ")} entered`;
    error = new ErrorHandler(message, 400);
  }

  if (err.name === "JsonWebTokenError") {
    error = new ErrorHandler("JSON Web Token is invalid. Try Again!", 401);
  }

  if (err.name === "TokenExpiredError") {
    error = new ErrorHandler("JSON Web Token is expired. Try Again!", 401);
  }

  const responseBody = {
    success: false,
    message: error.message || "Internal Server Error",
  };

  if (env === "DEVELOPMENT") {
    responseBody.errMessage = responseBody.message;
    if ((error.statusCode || 500) >= 500) {
      responseBody.stack = err.stack;
    }
  }

  return res.status(error.statusCode || 500).json(responseBody);
};
