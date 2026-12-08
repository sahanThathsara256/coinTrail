import PDFDocument from 'pdfkit'
import type { ReportResponse } from './reports.schema.js'

export function formatMoney(minorUnits: number, currency: string): string {
  const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency })
  const digits = formatter.resolvedOptions().maximumFractionDigits ?? 2

  return formatter.format(minorUnits / 10 ** digits)
}

function formatChange(minorUnits: number, currency: string): string {
  const sign = minorUnits > 0 ? '+' : minorUnits < 0 ? '-' : ''
  return `${sign}${formatMoney(Math.abs(minorUnits), currency)}`
}

function ensureSpace(doc: PDFKit.PDFDocument, needed: number) {
  if (doc.y + needed > 740) {
    doc.addPage()
  }
}

function heading(doc: PDFKit.PDFDocument, text: string) {
  ensureSpace(doc, 40)
  doc.font('Helvetica-Bold').fontSize(14).fillColor('#1B2433').text(text)
  doc.moveDown(0.4)
}

export function buildReportPdf(report: ReportResponse, currency: string): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 50 })
  const chunks: Buffer[] = []
  const completed = new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)
  })

  doc.font('Helvetica-Bold').fontSize(22).fillColor('#1B2433').text('CoinTrail report')
  doc.moveDown(0.3)
  doc.font('Helvetica').fontSize(10).fillColor('#586274')
  doc.text(
    report.period.start && report.period.end
      ? `Period: ${report.period.start} to ${report.period.end}`
      : 'Period: All time',
  )
  doc.text(`Generated: ${new Date().toISOString().slice(0, 10)}`)
  doc.text(`Currency: ${currency}`)
  doc.moveDown(1)

  heading(doc, 'Summary')
  doc
    .font('Helvetica')
    .fontSize(11)
    .fillColor('#1B2433')
    .text(`Income: ${formatMoney(report.totals.income, currency)}`)
    .text(`Expenses: ${formatMoney(report.totals.expenses, currency)}`)
    .text(`Net: ${formatMoney(report.totals.net, currency)}`)
    .text(`Records: ${report.totals.recordCount}`)

  if (report.comparison && report.previousPeriod) {
    heading(doc, 'Compare with the previous period')
    doc
      .font('Helvetica')
      .fontSize(10)
      .fillColor('#586274')
      .text(`Previous period: ${report.previousPeriod.start} to ${report.previousPeriod.end}`)
    doc.moveDown(0.3).fillColor('#1B2433').fontSize(11)

    for (const [label, metric] of [
      ['Income', report.comparison.income],
      ['Expenses', report.comparison.expenses],
      ['Net', report.comparison.net],
    ] as const) {
      const percent =
        metric.percentChange === null
          ? 'no previous amount'
          : `${metric.percentChange > 0 ? '+' : ''}${metric.percentChange}%`
      doc.text(
        `${label}: ${formatMoney(metric.current, currency)} (previous ${formatMoney(
          metric.previous,
          currency,
        )}, ${formatChange(metric.change, currency)}, ${percent})`,
      )
    }
  }

  heading(doc, 'Spending by category')

  if (report.byCategory.length === 0) {
    doc.font('Helvetica').fontSize(11).fillColor('#586274').text('No expenses in this period.')
  } else {
    for (const category of report.byCategory) {
      ensureSpace(doc, 22)
      doc
        .font('Helvetica')
        .fontSize(11)
        .fillColor('#1B2433')
        .text(
          `${category.name}: ${formatMoney(category.amount, currency)} (${category.percent}% of expenses)`,
        )
    }
  }

  doc.end()
  return completed
}
