import { Router } from 'express'
import { z } from 'zod'
import { Prisma, VehicleStatus, VehicleType } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, badRequest, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

const router = Router()
router.use(authenticate)

const createSchema = z.object({
  registrationNumber: z.string().min(1),
  name: z.string().min(1),
  type: z.nativeEnum(VehicleType),
  maxLoadCapacity: z.number().positive(),
  odometer: z.number().min(0).optional(),
  acquisitionCost: z.number().min(0).optional(),
  status: z.nativeEnum(VehicleStatus).optional(),
  region: z.string().optional().nullable(),
})

const updateSchema = createSchema.partial()

const SORTABLE = ['createdAt', 'name', 'registrationNumber', 'odometer', 'acquisitionCost', 'status'] as const

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, type, region, search, sortBy, order } = req.query as Record<string, string>

    const where: Prisma.VehicleWhereInput = {}
    if (status) where.status = status as VehicleStatus
    if (type) where.type = type as VehicleType
    if (region) where.region = region
    if (search) {
      where.OR = [
        { registrationNumber: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
      ]
    }

    const sortField = (SORTABLE as readonly string[]).includes(sortBy) ? sortBy : 'createdAt'
    const sortOrder = order === 'asc' ? 'asc' : 'desc'

    const vehicles = await prisma.vehicle.findMany({
      where,
      orderBy: { [sortField]: sortOrder },
    })
    res.json({ data: vehicles })
  }),
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const vehicle = await prisma.vehicle.findUnique({
      where: { id: (req.params.id as string) },
      include: {
        maintenanceLogs: { orderBy: { openedAt: 'desc' } },
        fuelLogs: { orderBy: { date: 'desc' } },
        trips: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    })
    if (!vehicle) throw notFound('Vehicle not found')
    res.json({ data: vehicle })
  }),
)

router.post(
  '/',
  authorize(...ROLE_GROUPS.vehicleManagers),
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const vehicle = await prisma.vehicle.create({ data })
    res.status(201).json({ data: vehicle })
  }),
)

router.put(
  '/:id',
  authorize(...ROLE_GROUPS.vehicleManagers),
  asyncHandler(async (req, res) => {
    const data = updateSchema.parse(req.body)
    const existing = await prisma.vehicle.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Vehicle not found')

    if (data.status === VehicleStatus.AVAILABLE && existing.status === VehicleStatus.ON_TRIP) {
      throw badRequest('Cannot manually change a vehicle that is On Trip; complete or cancel the trip instead')
    }

    const vehicle = await prisma.vehicle.update({ where: { id: (req.params.id as string) }, data })
    res.json({ data: vehicle })
  }),
)

router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.vehicleManagers),
  asyncHandler(async (req, res) => {
    const existing = await prisma.vehicle.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Vehicle not found')
    if (existing.status === VehicleStatus.ON_TRIP) {
      throw badRequest('Cannot delete a vehicle that is currently On Trip')
    }
    await prisma.vehicle.delete({ where: { id: (req.params.id as string) } })
    res.status(204).send()
  }),
)

export default router
