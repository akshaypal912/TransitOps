import { Router } from 'express'
import { z } from 'zod'
import { MaintenanceStatus, Prisma, VehicleStatus } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, badRequest, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

const router = Router()
router.use(authenticate)

const createSchema = z.object({
  vehicleId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().optional().nullable(),
  cost: z.number().min(0).optional(),
})

const updateSchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().optional().nullable(),
  cost: z.number().min(0).optional(),
})

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { status, vehicleId } = req.query as Record<string, string>
    const where: Prisma.MaintenanceLogWhereInput = {}
    if (status) where.status = status as MaintenanceStatus
    if (vehicleId) where.vehicleId = vehicleId
    const logs = await prisma.maintenanceLog.findMany({
      where,
      include: { vehicle: { select: { id: true, registrationNumber: true, name: true } } },
      orderBy: { openedAt: 'desc' },
    })
    res.json({ data: logs })
  }),
)

// Create an active maintenance record — automatically moves the vehicle In Shop.
router.post(
  '/',
  authorize(...ROLE_GROUPS.maintenanceManagers),
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const log = await prisma.$transaction(async (tx) => {
      const vehicle = await tx.vehicle.findUnique({ where: { id: data.vehicleId } })
      if (!vehicle) throw notFound('Vehicle not found')
      if (vehicle.status === VehicleStatus.ON_TRIP) {
        throw badRequest('Cannot open maintenance for a vehicle that is currently On Trip')
      }
      if (vehicle.status === VehicleStatus.RETIRED) {
        throw badRequest('Cannot open maintenance for a retired vehicle')
      }

      const created = await tx.maintenanceLog.create({
        data: {
          vehicleId: data.vehicleId,
          title: data.title,
          description: data.description ?? null,
          cost: data.cost ?? 0,
          status: MaintenanceStatus.OPEN,
        },
      })
      await tx.vehicle.update({ where: { id: data.vehicleId }, data: { status: VehicleStatus.IN_SHOP } })
      return created
    })
    res.status(201).json({ data: log })
  }),
)

router.put(
  '/:id',
  authorize(...ROLE_GROUPS.maintenanceManagers),
  asyncHandler(async (req, res) => {
    const data = updateSchema.parse(req.body)
    const existing = await prisma.maintenanceLog.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Maintenance record not found')
    const log = await prisma.maintenanceLog.update({ where: { id: (req.params.id as string) }, data })
    res.json({ data: log })
  }),
)

// Close maintenance — restore the vehicle to Available (unless it is Retired).
router.post(
  '/:id/close',
  authorize(...ROLE_GROUPS.maintenanceManagers),
  asyncHandler(async (req, res) => {
    const log = await prisma.$transaction(async (tx) => {
      const existing = await tx.maintenanceLog.findUnique({ where: { id: (req.params.id as string) } })
      if (!existing) throw notFound('Maintenance record not found')
      if (existing.status === MaintenanceStatus.CLOSED) {
        throw badRequest('Maintenance record is already closed')
      }

      const updated = await tx.maintenanceLog.update({
        where: { id: (req.params.id as string) },
        data: { status: MaintenanceStatus.CLOSED, closedAt: new Date() },
      })

      const vehicle = await tx.vehicle.findUniqueOrThrow({ where: { id: existing.vehicleId } })
      // Only restore if the vehicle isn't retired and has no other open maintenance.
      const otherOpen = await tx.maintenanceLog.count({
        where: { vehicleId: existing.vehicleId, status: MaintenanceStatus.OPEN },
      })
      if (vehicle.status !== VehicleStatus.RETIRED && otherOpen === 0) {
        await tx.vehicle.update({
          where: { id: existing.vehicleId },
          data: { status: VehicleStatus.AVAILABLE },
        })
      }
      return updated
    })
    res.json({ data: log })
  }),
)

router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.maintenanceManagers),
  asyncHandler(async (req, res) => {
    const existing = await prisma.maintenanceLog.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Maintenance record not found')
    await prisma.maintenanceLog.delete({ where: { id: (req.params.id as string) } })
    res.status(204).send()
  }),
)

export default router
