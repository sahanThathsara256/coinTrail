import { Router } from 'express'
import { todayDateOnly } from '../../shared/date-only.js'
import { prisma } from '../../shared/prisma.js'
import { errorResponse, registry, successResponse } from '../../openapi/registry.js'
import { requireAuth, requireUser } from '../auth/auth.middleware.js'
import { buildReportPdf } from './reports.pdf.js'
import { reportQuerySchema, reportSchema } from './reports.schema.js'
import { getReport } from './reports.service.js'

export const reportsRouter = Router()

reportsRouter.get('/', requireAuth, async (req, res) => {
  const query = reportQuerySchema.parse(req.query)
  const report = await getReport(requireUser(req).id, query)

  res.json({ data: report })
})

reportsRouter.get('/pdf', requireAuth, async (req, res) => {
  const query = reportQuerySchema.parse(req.query)
  const userId = requireUser(req).id
  const report = await getReport(userId, query)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { currency: true },
  })
  const pdf = await buildReportPdf(report, user?.currency ?? 'USD')
  const filename = `cointrail-report-${report.period.end ?? todayDateOnly()}.pdf`

  res.setHeader('Content-Type', 'application/pdf')
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
  res.send(pdf)
})

registry.registerPath({
  method: 'get',
  path: '/api/reports',
  tags: ['Reports'],
  summary: 'Get totals, category spending, daily totals, and the previous-period comparison',
  security: [{ cookieAuth: [] }],
  request: { query: reportQuerySchema },
  responses: {
    200: successResponse('The report for the requested date range', reportSchema),
    400: errorResponse('The date range failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})

registry.registerPath({
  method: 'get',
  path: '/api/reports/pdf',
  tags: ['Reports'],
  summary: 'Download the report as a PDF for the requested date range',
  security: [{ cookieAuth: [] }],
  request: { query: reportQuerySchema },
  responses: {
    200: {
      description: 'The report PDF',
      content: {
        'application/pdf': {
          schema: { type: 'string', format: 'binary' },
        },
      },
    },
    400: errorResponse('The date range failed validation'),
    401: errorResponse('Not signed in or the access token expired'),
  },
})
