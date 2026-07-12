import { existsSync, mkdirSync, createReadStream } from 'node:fs'
import { unlink } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { Router, type NextFunction, type Request, type Response } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { DocumentType } from '@transitops/database'
import { prisma } from '../lib/prisma.js'
import { env } from '../config/env.js'
import { asyncHandler, badRequest, notFound } from '../utils/errors.js'
import { authenticate, authorize } from '../middleware/auth.js'
import { ROLE_GROUPS } from '../config/roles.js'

// Ensure the upload directory exists.
if (!existsSync(env.uploadDir)) {
  mkdirSync(env.uploadDir, { recursive: true })
}

const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
])

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname)
    cb(null, `${randomUUID()}${ext}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) return cb(null, true)
    cb(badRequest('Unsupported file type. Allowed: PDF, PNG, JPG, WEBP.'))
  },
})

// Wrap multer so its errors become clean 400s.
function uploadSingle(req: Request, res: Response, next: NextFunction) {
  upload.single('file')(req, res, (err: unknown) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        const msg =
          err.code === 'LIMIT_FILE_SIZE'
            ? `File too large (max ${Math.round(env.maxUploadBytes / (1024 * 1024))}MB)`
            : err.message
        return next(badRequest(msg))
      }
      return next(err)
    }
    next()
  })
}

const router = Router()
router.use(authenticate)

const metaSchema = z.object({
  vehicleId: z.string().min(1),
  type: z.nativeEnum(DocumentType).optional(),
  documentNumber: z.string().trim().optional(),
  issueDate: z.string().datetime().optional().or(z.literal('')),
  expiryDate: z.string().datetime().optional().or(z.literal('')),
})

function parseDate(value: string | undefined): Date | null {
  if (!value) return null
  const d = new Date(value)
  return Number.isNaN(d.getTime()) ? null : d
}

// List documents for a vehicle.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const vehicleId = req.query.vehicleId as string | undefined
    if (!vehicleId) throw badRequest('vehicleId query parameter is required')
    const documents = await prisma.vehicleDocument.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' },
      include: { uploadedBy: { select: { id: true, name: true, email: true } } },
    })
    res.json({ data: documents })
  }),
)

// Upload a document.
router.post(
  '/',
  authorize(...ROLE_GROUPS.vehicleManagers),
  uploadSingle,
  asyncHandler(async (req, res) => {
    if (!req.file) throw badRequest('A file is required')

    let data: z.infer<typeof metaSchema>
    try {
      data = metaSchema.parse(req.body)
    } catch (err) {
      // Remove the orphaned upload if validation fails.
      await unlink(req.file.path).catch(() => {})
      throw err
    }

    const vehicle = await prisma.vehicle.findUnique({ where: { id: data.vehicleId } })
    if (!vehicle) {
      await unlink(req.file.path).catch(() => {})
      throw notFound('Vehicle not found')
    }

    const document = await prisma.vehicleDocument.create({
      data: {
        vehicleId: data.vehicleId,
        type: data.type ?? DocumentType.OTHER,
        documentNumber: data.documentNumber || null,
        issueDate: parseDate(data.issueDate || undefined),
        expiryDate: parseDate(data.expiryDate || undefined),
        fileName: req.file.originalname,
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        fileSize: req.file.size,
        uploadedById: req.user!.sub,
      },
      include: { uploadedBy: { select: { id: true, name: true, email: true } } },
    })

    res.status(201).json({ data: document })
  }),
)

// Download a document file.
router.get(
  '/:id/download',
  asyncHandler(async (req, res) => {
    const document = await prisma.vehicleDocument.findUnique({ where: { id: req.params.id as string } })
    if (!document) throw notFound('Document not found')

    const filePath = path.join(env.uploadDir, document.storedName)
    if (!existsSync(filePath)) throw notFound('File is missing on the server')

    res.setHeader('Content-Type', document.mimeType)
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${document.fileName.replace(/"/g, '')}"`,
    )
    createReadStream(filePath).pipe(res)
  }),
)

// Delete a document (record + file).
router.delete(
  '/:id',
  authorize(...ROLE_GROUPS.vehicleManagers),
  asyncHandler(async (req, res) => {
    const document = await prisma.vehicleDocument.findUnique({ where: { id: req.params.id as string } })
    if (!document) throw notFound('Document not found')

    await prisma.vehicleDocument.delete({ where: { id: document.id } })
    await unlink(path.join(env.uploadDir, document.storedName)).catch(() => {})
    res.status(204).send()
  }),
)

export default router
