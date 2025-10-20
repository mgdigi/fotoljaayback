import { Request, Response, NextFunction } from 'express';
import { UserRole } from '@prisma/client';


export const requireRole = (allowedRoles: UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (allowedRoles.indexOf(req.user.role as UserRole) === -1) {
      return res.status(403).json({ error: 'Insufficient permissions' });
    }

    next();
  };
};


export const requireAdmin = requireRole([UserRole.ADMIN]);


export const requireModerator = requireRole([UserRole.MODERATOR, UserRole.ADMIN]);


export const requireSeller = requireRole([UserRole.SELLER, UserRole.MODERATOR, UserRole.ADMIN]);


export const canPerformAdminActions = (req: Request, res: Response, next: NextFunction) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  if (req.user.role !== UserRole.ADMIN) {
    return res.status(403).json({ 
      error: 'Only administrators can perform this action' 
    });
  }

  next();
};