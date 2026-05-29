const jwt = require('jsonwebtoken');

/**
 * Generates a signed JSON Web Token (JWT) with the user ID and role in its payload.
 * @param {string} id - The MongoDB User ID.
 * @param {string} role - The User role ('admin' or 'user').
 * @returns {string} The signed JWT string.
 */
const generateToken = (id, role) => {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

module.exports = generateToken;
