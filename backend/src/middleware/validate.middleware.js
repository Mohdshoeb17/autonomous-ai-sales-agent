function validateBody(zodSchema) {
  return (req, res, next) => {
    const parsed = zodSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: parsed.error.issues.map((i) => ({
          path: i.path.join('.'),
          message: i.message,
        })),
      });
    }
    req.validatedBody = parsed.data;
    next();
  };
}

module.exports = { validateBody };
