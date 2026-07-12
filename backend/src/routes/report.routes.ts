import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import { asyncHandler } from '../utils/errors.js'
import { buildFleetSummary, buildVehicleReport, toCsv } from '../services/report.service.js'
import { streamReportPdf } from '../services/report.pdf.js'

const router = Router()
router.use(authenticate)

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const vehicles = await buildVehicleReport()
    const summary = await buildFleetSummary(vehicles)
    res.json({ data: { summary, vehicles } })
  }),
)

router.get(
  '/export.csv',
  asyncHandler(async (_req, res) => {
    const vehicles = await buildVehicleReport()
    const csv = toCsv(vehicles)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="transitops-vehicle-report.csv"')
    res.send(csv)
  }),
)

router.get(
  '/export.pdf',
  asyncHandler(async (_req, res) => {
    const vehicles = await buildVehicleReport()
    const summary = await buildFleetSummary(vehicles)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', 'attachment; filename="transitops-fleet-report.pdf"')
    streamReportPdf(res, summary, vehicles)
  }),
)

export default router
