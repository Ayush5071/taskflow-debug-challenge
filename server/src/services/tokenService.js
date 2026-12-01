const jwt = require('jsonwebtoken');
const config = require('../config/env');

const ALGORITHM = 'HS256';

/**
 * Issue an access token for a user.
 * Payload: { sub: <userId>, tv: <tokenVersion> }
 */
function signAccessToken(user) {
  return jwt.sign({ sub: String(user._id), tv: user.tokenVersion || 0 }, config.jwtSecret, {
    algorithm: ALGORITHM,
    expiresIn: config.jwtExpiresIn,
  });
}

/** Verify signature and expiry. Throws a jsonwebtoken error when invalid. */
function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret, {
    algorithms: [ALGORITHM],
    clockTolerance: config.jwtClockTolerance,
  });
}

module.exports = { signAccessToken, verifyAccessToken };
