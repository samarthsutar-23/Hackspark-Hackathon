import ApiError from '../utils/ApiError.js';

export const validateBody = (schema) => (req, _res, next) => {
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    const errors = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    return next(new ApiError(400, errors[0]?.message || 'Validation failed', errors));
  }
  req.body = parsed.data;
  next();
};
