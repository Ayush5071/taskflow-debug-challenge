const { badRequest } = require('../utils/http');

/**
 * Tiny declarative body validator. Each rule: { type, required, min, max, enum, pattern, nullable }
 * Unknown fields are ignored by controllers (they whitelist explicitly).
 */
function validateBody(schema, { partial = false } = {}) {
  return (req, _res, next) => {
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
    if (!body) return next(badRequest('Request body must be a JSON object'));

    const errors = [];
    for (const [field, rule] of Object.entries(schema)) {
      const present = Object.prototype.hasOwnProperty.call(body, field);
      const value = body[field];

      if (!present || value === undefined) {
        if (rule.required && !partial) errors.push({ field, message: `${field} is required` });
        continue;
      }
      if (value === null) {
        if (!rule.nullable) errors.push({ field, message: `${field} cannot be null` });
        continue;
      }

      switch (rule.type) {
        case 'string': {
          if (typeof value !== 'string') {
            errors.push({ field, message: `${field} must be a string` });
            break;
          }
          const len = value.trim().length;
          if (rule.min !== undefined && len < rule.min)
            errors.push({ field, message: `${field} must be at least ${rule.min} characters` });
          if (rule.max !== undefined && len > rule.max)
            errors.push({ field, message: `${field} must be at most ${rule.max} characters` });
          if (rule.enum && !rule.enum.includes(value))
            errors.push({ field, message: `${field} must be one of: ${rule.enum.join(', ')}` });
          if (rule.pattern && !rule.pattern.test(value))
            errors.push({ field, message: rule.patternMessage || `${field} has an invalid format` });
          break;
        }
        case 'id':
          if (typeof value !== 'string' || !/^[a-f0-9]{24}$/i.test(value))
            errors.push({ field, message: `${field} must be a valid id` });
          break;
        case 'date':
          if (typeof value !== 'string' || Number.isNaN(Date.parse(value)))
            errors.push({ field, message: `${field} must be an ISO date string` });
          break;
        case 'integer':
          if (!Number.isInteger(value) || (rule.min !== undefined && value < rule.min))
            errors.push({ field, message: `${field} must be an integer${rule.min !== undefined ? ` >= ${rule.min}` : ''}` });
          break;
        case 'stringArray':
          if (!Array.isArray(value) || value.some((v) => typeof v !== 'string'))
            errors.push({ field, message: `${field} must be an array of strings` });
          else if (rule.max !== undefined && value.length > rule.max)
            errors.push({ field, message: `${field} can contain at most ${rule.max} items` });
          break;
        default:
          break;
      }
    }

    if (errors.length) return next(badRequest('Validation failed', errors));
    return next();
  };
}

module.exports = { validateBody };
