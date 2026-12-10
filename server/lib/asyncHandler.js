// Lets async route handlers throw; errors go to the central error handler in index.js.
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
