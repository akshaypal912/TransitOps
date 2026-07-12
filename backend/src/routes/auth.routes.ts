import { Router } from 'express'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { UserRole } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { signToken } from '../lib/token.js'
import { asyncHandler, badRequest, unauthorized } from '../utils/errors.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

const registerSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  role: z.nativeEnum(UserRole).optional(),
})

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
})

function toPublicUser(user: {
  id: string
  name: string
  email: string
  role: UserRole
}) {
  return { id: user.id, name: user.name, email: user.email, role: user.role }
}

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const data = registerSchema.parse(req.body)
    const existing = await prisma.user.findUnique({ where: { email: data.email } })
    if (existing) throw badRequest('Email is already registered')

    const passwordHash = await bcrypt.hash(data.password, 10)
    const user = await prisma.user.create({
      data: {
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role ?? UserRole.FLEET_MANAGER,
      },
    })

    const token = signToken({ sub: user.id, email: user.email, role: user.role, name: user.name })
    res.status(201).json({ token, user: toPublicUser(user) })
  }),
)

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const data = loginSchema.parse(req.body)
    const user = await prisma.user.findUnique({ where: { email: data.email } })
    if (!user || !user.isActive) throw unauthorized('Invalid credentials')

    const ok = await bcrypt.compare(data.password, user.passwordHash)
    if (!ok) throw unauthorized('Invalid credentials')

    const token = signToken({ sub: user.id, email: user.email, role: user.role, name: user.name })
    res.json({ token, user: toPublicUser(user) })
  }),
)

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user!.sub } })
    if (!user) throw unauthorized()
    res.json({ user: toPublicUser(user) })
  }),
)

export default router
