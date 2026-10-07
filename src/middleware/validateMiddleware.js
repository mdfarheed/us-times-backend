const ApiError = require('../utils/apiError');

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
    return next(ApiError.badRequest(details.map((d) => `${d.field || 'input'}: ${d.message}`).join('; '), details));
  }
  if (source === 'body') req.body = result.data;
  else req.validated = result.data;
  next();
};

module.exports = validate;
