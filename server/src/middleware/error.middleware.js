import env from '../config/env.js';

const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  if (env.nodeEnv !== 'test') {
    console.error(`[Error ${statusCode}] ${message}`);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(err.errors?.length ? { errors: err.errors } : {}),
    ...(env.nodeEnv === 'development' ? { stack: err.stack } : {}),
  });
};

export default errorHandler;
