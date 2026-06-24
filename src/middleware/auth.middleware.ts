import { NextFunction, Request, Response } from 'express';

export const requireAuth = (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  const userId = req.session.userId;

  if (!userId) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  req.user = {
    id: userId,
    email: req.session.email!,
    name: req.session.name ?? null,
  };

  next();
};
