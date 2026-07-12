import { Router } from 'express'
import { z } from 'zod'
import { DriverStatus, Prisma } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, badRequest, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

const router = Router()
router.use(authenticate)

const createSchema = z.object({
  name: z.string().min(1),
  licenseNumber: z.string().min(1),
  licenseCategory: z.string().min(1),
  licenseExpiry: z.coerce.date(),
  contactNumber: z.string().min(1),
  safetyScore: z.number().int().min(0).max(100).optional(),
  status: z.nativeEnum(DriverStatus).optional(),
  region: z.string().optional().nullable(),
})

const updateSchema = createSchema.partial()

const SORTABLE = ['createdAt', 'name', 'licenseExpiry', 'safetyScore', 'status'] as const

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, region, search, sortBy, order, expiringOnly } = req.query as Record<string, string>

    const where: Prisma.DriverWhereInput = {}
    if (status) where.status = status as DriverStatus
    if (region) where.region = region
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { licenseNumber: { contains: search, mode: 'insensitive' } },
      ]
    }
    if (expiringOnly === 'true') {
      const in30 = new Date()
      in30.setDate(in30.getDate() + 30)
      where.licenseExpiry = { lte: in30 }
    }

    const sortField = (SORTABLE as readonly string[]).includes(sortBy) ? sortBy : 'createdAt'
    const sortOrder = order === 'asc' ? 'asc' : 'desc'

    const drivers = await prisma.driver.findMany({ where, orderBy: { [sortField]: sortOrder } })
    res.json({ data: drivers })
  }),
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const driver = await prisma.driver.findUnique({
      where: { id: (req.params.id as string) },
      include: { trips: { orderBy: { createdAt: 'desc' }, take: 20 } },
    })
    if (!driver) throw notFound('Driver not found')
    res.json({ data: driver })
  }),
)

router.post(
  '/',
  authorize(...ROLE_GROUPS.driverManagers),
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const driver = await prisma.driver.create({ data })
    res.status(201).json({ data: driver })
  }),
)

router.put(
  '/:id',
  authorize(...ROLE_GROUPS.driverManagers),
  asyncHandler(async (req, res) => {
    const data = updateSchema.parse(req.body)
    const existing = await prisma.driver.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Driver not found')

    if (data.status === DriverStatus.AVAILABLE && existing.status === DriverStatus.ON_TRIP) {
      throw badRequest('Cannot manually change a driver that is On Trip; complete or cancel the trip instead')
    }

    const driver = await prisma.driver.update({ where: { id: (req.params.id as string) }, data })
    res.json({ data: driver })
  }),
)

router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.driverManagers),
  asyncHandler(async (req, res) => {
    const existing = await prisma.driver.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Driver not found')
    if (existing.status === DriverStatus.ON_TRIP) {
      throw badRequest('Cannot delete a driver that is currently On Trip')
    }
    await prisma.driver.delete({ where: { id: (req.params.id as string) } })
    res.status(204).send()
  }),
)

export default router
