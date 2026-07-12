import { Router } from 'express'
import { z } from 'zod'
import { Prisma } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

const router = Router()
router.use(authenticate)

const createSchema = z.object({
  vehicleId: z.string().min(1),
  liters: z.number().positive(),
  cost: z.number().min(0),
  odometer: z.number().min(0).optional(),
  date: z.coerce.date().optional(),
  tripId: z.string().optional().nullable(),
})

const updateSchema = createSchema.partial().omit({ vehicleId: true })

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { vehicleId, tripId } = req.query as Record<string, string>
    const where: Prisma.FuelLogWhereInput = {}
    if (vehicleId) where.vehicleId = vehicleId
    if (tripId) where.tripId = tripId
    const logs = await prisma.fuelLog.findMany({
      where,
      include: { vehicle: { select: { id: true, registrationNumber: true, name: true } } },
      orderBy: { date: 'desc' },
    })
    res.json({ data: logs })
  }),
)

router.post(
  '/',
  authorize(...ROLE_GROUPS.financeManagers),
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const vehicle = await prisma.vehicle.findUnique({ where: { id: data.vehicleId } })
    if (!vehicle) throw notFound('Vehicle not found')
    const log = await prisma.fuelLog.create({
      data: {
        vehicleId: data.vehicleId,
        liters: data.liters,
        cost: data.cost,
        odometer: data.odometer ?? null,
        date: data.date ?? new Date(),
        tripId: data.tripId ?? null,
      },
    })
    res.status(201).json({ data: log })
  }),
)

router.put(
  '/:id',
  authorize(...ROLE_GROUPS.financeManagers),
  asyncHandler(async (req, res) => {
    const data = updateSchema.parse(req.body)
    const existing = await prisma.fuelLog.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Fuel log not found')
    const log = await prisma.fuelLog.update({ where: { id: (req.params.id as string) }, data })
    res.json({ data: log })
  }),
)

router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.financeManagers),
  asyncHandler(async (req, res) => {
    const existing = await prisma.fuelLog.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Fuel log not found')
    await prisma.fuelLog.delete({ where: { id: (req.params.id as string) } })
    res.status(204).send()
  }),
)

export default router
