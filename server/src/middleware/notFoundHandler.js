/**
 * 404 Route Not Found Middleware for API routes
 */

export const notFoundHandler = (req, res, _next) => {
  res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
};
