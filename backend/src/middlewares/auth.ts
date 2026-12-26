import { NextFunction, Request, Response } from 'express';
import { User, IUser } from '../models/User';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/jwt';
import { AdminPermission, hasPermission, isAdminRole } from '../utils/permissions';

export interface AuthenticatedRequest extends Request {
  user?: IUser;
}

const extractAccessToken = (req: Request): string | null => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  if (req.cookies?.accessToken) {
    return req.cookies.accessToken;
  }
  return null;
};

const AUTH_USER_FIELDS =
  '_id name username email mobile role accountStatus emailVerified mobileVerified createdAt';

export const authenticate = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const decoded = verifyAccessToken(token);
    const user = (await User.findById(decoded.userId)
      .select(AUTH_USER_FIELDS)
      .lean()) as unknown as IUser | null;

    if (!user) {
      throw new AppError('Account no longer exists', 401, 'UNAUTHORIZED');
    }

    if (user.accountStatus === 'blocked') {
      throw new AppError('Your account has been suspended. Please contact support.', 403, 'ACCOUNT_BLOCKED');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error instanceof AppError) {
      next(error);
      return;
    }
    next(new AppError('Invalid or expired authentication token', 401, 'INVALID_TOKEN'));
  }
};

export const optionalAuth = async (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      next();
      return;
    }
    const decoded = verifyAccessToken(token);
    const user = (await User.findById(decoded.userId)
      .select(AUTH_USER_FIELDS)
      .lean()) as unknown as IUser | null;
    if (user && user.accountStatus === 'active') {
      req.user = user;
    }
  } catch {
    // Ignore invalid optional tokens for public/guest endpoints
  }
  next();
};

export const requireAdmin = (
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void => {
  if (!req.user) {
    next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
    return;
  }
  if (!isAdminRole(req.user.role)) {
    next(new AppError('Administrator access required', 403, 'FORBIDDEN'));
    return;
  }
  next();
};

export const requirePermission = (permission: AdminPermission) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!isAdminRole(req.user.role) || !hasPermission(req.user.role, permission)) {
      next(new AppError(`Missing required permission: ${permission}`, 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
};

export const requireRoles = (...roles: string[]) => {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('Authentication required', 401, 'UNAUTHORIZED'));
      return;
    }
    if (!roles.includes(req.user.role)) {
      next(new AppError('Insufficient role permissions', 403, 'FORBIDDEN'));
      return;
    }
    next();
  };
};
