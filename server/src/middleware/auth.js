
const { User } = require('../models');
const { verifyAccessToken } = require('../services/tokenService');
const { unauthorized, asyncHandler } = require('../utils/http');

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) return null;

  return token.trim();
}

/**
 * Require a valid access token.
 * Rejects expired, tampered, and revoked tokens.
 */
const authenticate = asyncHandler(async (req, _res, next) => {
  const token = extractBearerToken(req);

  if (!token) {
    throw unauthorized('Missing bearer token');
  }

  let payload;

  try {
    payload = verifyAccessToken(token);
  } catch (err) {
    throw unauthorized(
      err.name === 'TokenExpiredError'
        ? 'Session expired'
        : 'Invalid token'
    );
  }

  if (
    !payload ||
    typeof payload.sub !== 'string' ||
    !Number.isInteger(payload.tv)
  ) {
    throw unauthorized('Invalid token');
  }

  const user = await User.findById(payload.sub);

  if (!user) {
    throw unauthorized('Account no longer exists');
  }

  // Reject tokens issued before logout or password change.
  if (payload.tv !== user.tokenVersion) {
    throw unauthorized('Session has been revoked');
  }

  req.user = user;
  req.auth = payload;

  next();
});

module.exports = { authenticate, extractBearerToken };
