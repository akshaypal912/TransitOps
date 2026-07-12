import PDFDocument from 'pdfkit'
import type { Response } from 'express'
import type { FleetSummary, VehicleReportRow } from './report.service.js'

// Palette matching the app's zinc/indigo theme.
const COLORS = {
  ink: '#18181b',
  muted: '#71717a',
  line: '#d4d4d8',
  headerFill: '#27272a',
  headerText: '#ffffff',
  stripe: '#f4f4f5',
  accent: '#6366f1',
}

const MARGIN = 40

const currency = (n: number) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 0 })
const num = (n: number, dp = 0) => n.toLocaleString('en-US', { maximumFractionDigits: dp })

interface Column {
  header: string
  width: number
  align: 'left' | 'right'
  value: (r: VehicleReportRow) => string
}

const COLUMNS: Column[] = [
  { header: 'Reg. No', width: 85, align: 'left', value: (r) => r.registrationNumber },
  { header: 'Vehicle', width: 115, align: 'left', value: (r) => r.name },
  { header: 'Type', width: 55, align: 'left', value: (r) => r.type },
  { header: 'Status', width: 65, align: 'left', value: (r) => r.status.replace('_', ' ') },
  { header: 'Trips', width: 45, align: 'right', value: (r) => num(r.completedTrips) },
  { header: 'Dist (km)', width: 70, align: 'right', value: (r) => num(r.totalDistance) },
  { header: 'Fuel (L)', width: 60, align: 'right', value: (r) => num(r.totalFuelLiters, 1) },
  {
    header: 'km/L',
    width: 60,
    align: 'right',
    value: (r) => (r.fuelEfficiency !== null ? num(r.fuelEfficiency, 2) : 'N/A'),
  },
  { header: 'Op. Cost', width: 75, align: 'right', value: (r) => currency(r.operationalCost) },
  { header: 'Revenue', width: 70, align: 'right', value: (r) => currency(r.revenue) },
  {
    header: 'ROI',
    width: 55,
    align: 'right',
    value: (r) => (r.roi !== null ? `${num(r.roi * 100, 1)}%` : 'N/A'),
  },
]

const TABLE_WIDTH = COLUMNS.reduce((s, c) => s + c.width, 0)
const ROW_HEIGHT = 22
const CELL_PADDING = 6

export function streamReportPdf(res: Response, summary: FleetSummary, rows: VehicleReportRow[]): void {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: MARGIN })
  doc.pipe(res)

  drawHeader(doc)
  drawSummary(doc, summary)
  drawTable(doc, rows)

  doc.end()
}

function drawHeader(doc: PDFKit.PDFDocument): void {
  const x = MARGIN
  doc.fillColor(COLORS.ink).font('Helvetica-Bold').fontSize(20).text('TransitOps', x, MARGIN)
  doc
    .fillColor(COLORS.muted)
    .font('Helvetica')
    .fontSize(11)
    .text('Fleet Reports & Analytics', x, doc.y + 2)
  doc
    .fontSize(9)
    .fillColor(COLORS.muted)
    .text(
      `Generated ${new Date().toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`,
      x,
      doc.y + 2,
    )

  // Accent rule under the title block.
  const ruleY = doc.y + 8
  doc.rect(x, ruleY, TABLE_WIDTH, 2).fill(COLORS.accent)
  doc.y = ruleY + 14
}

function drawSummary(doc: PDFKit.PDFDocument, summary: FleetSummary): void {
  const metrics: Array<[string, string]> = [
    ['Total Vehicles', num(summary.totalVehicles)],
    ['Fleet Utilization', `${num(summary.fleetUtilization, 1)}%`],
    ['Total Distance', `${num(summary.totalDistance)} km`],
    ['Total Fuel', `${num(summary.totalFuelLiters, 1)} L`],
    [
      'Avg Fuel Efficiency',
      summary.averageFuelEfficiency !== null ? `${num(summary.averageFuelEfficiency, 2)} km/L` : 'N/A',
    ],
    ['Operational Cost', currency(summary.totalOperationalCost)],
    ['Total Revenue', currency(summary.totalRevenue)],
    ['Overall ROI', summary.overallRoi !== null ? `${num(summary.overallRoi * 100, 1)}%` : 'N/A'],
  ]

  const cols = 4
  const gap = 10
  const cardW = (TABLE_WIDTH - gap * (cols - 1)) / cols
  const cardH = 46
  const startX = MARGIN
  let y = doc.y

  metrics.forEach(([label, value], i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    const x = startX + col * (cardW + gap)
    const cardY = y + row * (cardH + gap)

    doc.rect(x, cardY, cardW, cardH).lineWidth(1).stroke(COLORS.line)
    doc
      .fillColor(COLORS.muted)
      .font('Helvetica')
      .fontSize(8)
      .text(label.toUpperCase(), x + CELL_PADDING, cardY + 8, { width: cardW - CELL_PADDING * 2 })
    doc
      .fillColor(COLORS.ink)
      .font('Helvetica-Bold')
      .fontSize(14)
      .text(value, x + CELL_PADDING, cardY + 22, { width: cardW - CELL_PADDING * 2, lineBreak: false })
  })

  const rowsUsed = Math.ceil(metrics.length / cols)
  doc.y = y + rowsUsed * (cardH + gap) + 6
}

function drawTable(doc: PDFKit.PDFDocument, rows: VehicleReportRow[]): void {
  doc
    .fillColor(COLORS.ink)
    .font('Helvetica-Bold')
    .fontSize(12)
    .text('Per-Vehicle Breakdown', MARGIN, doc.y)
  doc.y += 6

  let y = doc.y
  drawTableHeader(doc, y)
  y += ROW_HEIGHT

  const bottomLimit = doc.page.height - MARGIN

  if (rows.length === 0) {
    drawCellText(doc, 'No vehicle data available.', MARGIN + CELL_PADDING, y + 6, TABLE_WIDTH, 'left', COLORS.muted)
    y += ROW_HEIGHT
  }

  rows.forEach((r, index) => {
    if (y + ROW_HEIGHT > bottomLimit) {
      doc.addPage()
      y = MARGIN
      drawTableHeader(doc, y)
      y += ROW_HEIGHT
    }

    if (index % 2 === 1) {
      doc.rect(MARGIN, y, TABLE_WIDTH, ROW_HEIGHT).fill(COLORS.stripe)
    }

    let x = MARGIN
    for (const col of COLUMNS) {
      doc.rect(x, y, col.width, ROW_HEIGHT).lineWidth(0.5).stroke(COLORS.line)
      drawCellText(doc, col.value(r), x, y + 6, col.width, col.align, COLORS.ink)
      x += col.width
    }
    y += ROW_HEIGHT
  })

  doc.y = y
}

function drawTableHeader(doc: PDFKit.PDFDocument, y: number): void {
  doc.rect(MARGIN, y, TABLE_WIDTH, ROW_HEIGHT).fill(COLORS.headerFill)
  let x = MARGIN
  for (const col of COLUMNS) {
    drawCellText(doc, col.header, x, y + 6, col.width, col.align, COLORS.headerText, true)
    x += col.width
  }
}

function drawCellText(
  doc: PDFKit.PDFDocument,
  text: string,
  x: number,
  y: number,
  width: number,
  align: 'left' | 'right',
  color: string,
  bold = false,
): void {
  doc
    .fillColor(color)
    .font(bold ? 'Helvetica-Bold' : 'Helvetica')
    .fontSize(9)
    .text(text, x + CELL_PADDING, y, {
      width: width - CELL_PADDING * 2,
      align,
      lineBreak: false,
      ellipsis: true,
    })
}
