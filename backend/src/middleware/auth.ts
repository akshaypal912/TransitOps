import type { NextFunction, Request, Response } from 'express'
import type { UserRole } from '@transitops/database'
import { verifyToken, type JwtPayload } from '../lib/token.js'
import { forbidden, unauthorized } from '../utils/errors.js'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: JwtPayload
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization
  if (!header || !header.startsWith('Bearer ')) {
    return next(unauthorized('Missing or malformed Authorization header'))
  }
  const token = header.slice('Bearer '.length).trim()
  try {
    req.user = verifyToken(token)
    return next()
  } catch {
    return next(unauthorized('Invalid or expired token'))
  }
}

export function authorize(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized())
    if (roles.length > 0 && !roles.includes(req.user.role)) {
      return next(forbidden('You do not have permission to perform this action'))
    }
    return next()
  }
}
