import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { Prisma, UserRole } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, badRequest, conflict, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

const router = Router()

// All user-management endpoints require an authenticated ADMIN.
router.use(authenticate, authorize(...ROLE_GROUPS.admins))

const userSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(UserRole),
  name: z.string().min(1).optional(),
})

const updateSchema = z.object({
  role: z.nativeEnum(UserRole).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
  name: z.string().min(1).optional(),
})

// Derive a display name from the email local-part when none is supplied.
function nameFromEmail(email: string): string {
  return email.split('@')[0] ?? email
}

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const users = await prisma.user.findMany({
      select: userSelect,
      orderBy: { createdAt: 'desc' },
    })
    res.json({ data: users })
  }),
)

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const existing = await prisma.user.findUnique({ where: { email: data.email } })
    if (existing) throw conflict('Email is already registered')

    const passwordHash = await bcrypt.hash(data.password, 10)
    const user = await prisma.user.create({
      data: {
        email: data.email,
        passwordHash,
        role: data.role,
        name: data.name?.trim() || nameFromEmail(data.email),
      },
      select: userSelect,
    })
    res.status(201).json({ data: user })
  }),
)

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = req.params.id as string
    const data = updateSchema.parse(req.body)

    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) throw notFound('User not found')

    // Prevent an admin from demoting or deactivating themselves and getting locked out.
    if (id === req.user!.sub) {
      if (data.role && data.role !== UserRole.ADMIN) {
        throw badRequest('You cannot change your own admin role')
      }
      if (data.isActive === false) {
        throw badRequest('You cannot deactivate your own account')
      }
    }

    // Never remove the last active admin.
    if (
      existing.role === UserRole.ADMIN &&
      (data.role === UserRole.ADMIN ? false : data.role !== undefined || data.isActive === false)
    ) {
      const activeAdmins = await prisma.user.count({
        where: { role: UserRole.ADMIN, isActive: true },
      })
      if (activeAdmins <= 1) throw badRequest('At least one active admin is required')
    }

    const updateData: Prisma.UserUpdateInput = {}
    if (data.role) updateData.role = data.role
    if (data.isActive !== undefined) updateData.isActive = data.isActive
    if (data.name) updateData.name = data.name.trim()
    if (data.password) updateData.passwordHash = await bcrypt.hash(data.password, 10)

    const user = await prisma.user.update({ where: { id }, data: updateData, select: userSelect })
    res.json({ data: user })
  }),
)

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = req.params.id as string
    if (id === req.user!.sub) throw badRequest('You cannot delete your own account')

    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) throw notFound('User not found')

    if (existing.role === UserRole.ADMIN) {
      const activeAdmins = await prisma.user.count({
        where: { role: UserRole.ADMIN, isActive: true },
      })
      if (activeAdmins <= 1) throw badRequest('At least one active admin is required')
    }

    await prisma.user.delete({ where: { id } })
    res.status(204).send()
  }),
)

export default router
