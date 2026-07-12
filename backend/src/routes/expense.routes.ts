import { Router } from 'express'
import { z } from 'zod'
import { ExpenseType, Prisma } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { asyncHandler, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

const router = Router()
router.use(authenticate)

const createSchema = z.object({
  type: z.nativeEnum(ExpenseType).optional(),
  amount: z.number().min(0),
  description: z.string().optional().nullable(),
  date: z.coerce.date().optional(),
  vehicleId: z.string().optional().nullable(),
  tripId: z.string().optional().nullable(),
})

const updateSchema = createSchema.partial()

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { vehicleId, tripId, type } = req.query as Record<string, string>
    const where: Prisma.ExpenseWhereInput = {}
    if (vehicleId) where.vehicleId = vehicleId
    if (tripId) where.tripId = tripId
    if (type) where.type = type as ExpenseType
    const expenses = await prisma.expense.findMany({
      where,
      include: { vehicle: { select: { id: true, registrationNumber: true, name: true } } },
      orderBy: { date: 'desc' },
    })
    res.json({ data: expenses })
  }),
)

router.post(
  '/',
  authorize(...ROLE_GROUPS.financeManagers),
  asyncHandler(async (req, res) => {
    const data = createSchema.parse(req.body)
    const expense = await prisma.expense.create({
      data: {
        type: data.type ?? ExpenseType.OTHER,
        amount: data.amount,
        description: data.description ?? null,
        date: data.date ?? new Date(),
        vehicleId: data.vehicleId ?? null,
        tripId: data.tripId ?? null,
      },
    })
    res.status(201).json({ data: expense })
  }),
)

router.put(
  '/:id',
  authorize(...ROLE_GROUPS.financeManagers),
  asyncHandler(async (req, res) => {
    const data = updateSchema.parse(req.body)
    const existing = await prisma.expense.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Expense not found')
    const expense = await prisma.expense.update({ where: { id: (req.params.id as string) }, data })
    res.json({ data: expense })
  }),
)

router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.financeManagers),
  asyncHandler(async (req, res) => {
    const existing = await prisma.expense.findUnique({ where: { id: (req.params.id as string) } })
    if (!existing) throw notFound('Expense not found')
    await prisma.expense.delete({ where: { id: (req.params.id as string) } })
    res.status(204).send()
  }),
)

export default router
