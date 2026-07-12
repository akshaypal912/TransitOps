import type { NextFunction, Request, Response } from 'express'
import { Prisma } from '@transitops/database'
import { ZodError } from 'zod'
import { AppError } from '../utils/errors.js'
import { isProd } from '../config/env.js'

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'Route not found' })
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message, details: err.details })
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[] | undefined)?.join(', ') ?? 'field'
      return res.status(409).json({ error: `A record with this ${target} already exists.` })
    }
    if (err.code === 'P2025') {
      return res.status(404).json({ error: 'Record not found.' })
    }
    if (err.code === 'P2003') {
      return res.status(409).json({ error: 'Related record constraint failed.' })
    }
  }

  console.error('Unhandled error:', err)
  return res.status(500).json({
    error: 'Internal server error',
    ...(isProd ? {} : { message: err instanceof Error ? err.message : String(err) }),
  })
}
