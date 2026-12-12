import type { NextFunction, Request, Response } from 'express';
import User, { UserRole } from '../models/user.model';
import { ApiError } from '../utils/api-error';

export function authorizeRoles(...allowedRoles: UserRole[]) {
  return async (request: Request, _response: Response, next: NextFunction): Promise<void> => {
    const userId = request.authenticatedUser?.id;

    if (!userId) {
      next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }

    try {
      const user = await User.findById(userId).select('role');

      if (!user) {
        next(new ApiError(401, 'UNAUTHORIZED', 'Authentication required.'));
        return;
      }

      if (!allowedRoles.includes(user.role)) {
        next(new ApiError(403, 'FORBIDDEN', 'You do not have permission to access this resource.'));
        return;
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
