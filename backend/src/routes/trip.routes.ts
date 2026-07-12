import { Router } from 'express'
import { z } from 'zod'
import { Prisma, TripStatus } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'
import {
  cancelTrip,
  completeTrip,
  createTrip,
  dispatchTrip,
} from '../services/trip.service.js'

const router = Router()
router.use(authenticate)

const tripInclude = {
  vehicle: { select: { id: true, registrationNumber: true, name: true, type: true } },
  driver: { select: { id: true, name: true, licenseNumber: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.TripInclude

const createSchema = z.object({
  source: z.string().min(1),
  destination: z.string().min(1),
  vehicleId: z.string().min(1),
  driverId: z.string().min(1),
  cargoWeight: z.number().positive(),
  plannedDistance: z.number().positive(),
  revenue: z.number().min(0).optional(),
  notes: z.string().optional().nullable(),
  dispatch: z.boolean().optional(),
})

const completeSchema = z.object({
  finalOdometer: z.number().min(0).optional(),
  fuelConsumed: z.number().min(0).optional(),
  revenue: z.number().min(0).optional(),
})

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, vehicleId, driverId, search } = req.query as Record<string, string>
    const where: Prisma.TripWhereInput = {}
    if (status) where.status = status as TripStatus
    if (vehicleId) where.vehicleId = vehicleId
    if (driverId) where.driverId = driverId
    if (search) {
      where.OR = [
        { source: { contains: search, mode: 'insensitive' } },
        { destination: { contains: search, mode: 'insensitive' } },
      ]
    }
    const trips = await prisma.trip.findMany({
      where,
      include: tripInclude,
      orderBy: { createdAt: 'desc' },
    })
    res.json({ data: trips })
  }),
)

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const trip = await prisma.trip.findUnique({
      where: { id: (req.params.id as string) },
      include: { ...tripInclude, fuelLogs: true, expenses: true },
    })
    if (!trip) throw notFound('Trip not found')
    res.json({ data: trip })
  }),
)

router.post(
  '/',
  authorize(...ROLE_GROUPS.tripManagers),
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const trip = await createTrip({ ...data, createdById: req.user!.sub })
    const full = await prisma.trip.findUnique({ where: { id: trip.id }, include: tripInclude })
    res.status(201).json({ data: full })
  }),
)

router.post(
  '/:id/dispatch',
  authorize(...ROLE_GROUPS.tripManagers),
  asyncHandler(async (req, res) => {
    await dispatchTrip((req.params.id as string))
    const full = await prisma.trip.findUnique({ where: { id: (req.params.id as string) }, include: tripInclude })
    res.json({ data: full })
  }),
)

router.post(
  '/:id/complete',
  authorize(...ROLE_GROUPS.tripManagers),
  asyncHandler(async (req, res) => {
    const data = completeSchema.parse(req.body)
    await completeTrip((req.params.id as string), data)
    const full = await prisma.trip.findUnique({ where: { id: (req.params.id as string) }, include: tripInclude })
    res.json({ data: full })
  }),
)

router.post(
  '/:id/cancel',
  authorize(...ROLE_GROUPS.tripManagers),
  asyncHandler(async (req, res) => {
    await cancelTrip((req.params.id as string))
    const full = await prisma.trip.findUnique({ where: { id: (req.params.id as string) }, include: tripInclude })
    res.json({ data: full })
  }),
)

router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.tripManagers),
  asyncHandler(async (req, res) => {
    const trip = await prisma.trip.findUnique({ where: { id: (req.params.id as string) } })
    if (!trip) throw notFound('Trip not found')
    if (trip.status === TripStatus.DISPATCHED) {
      throw notFound('Cancel the trip before deleting it')
    }
    await prisma.trip.delete({ where: { id: (req.params.id as string) } })
    res.status(204).send()
  }),
)

export default router
