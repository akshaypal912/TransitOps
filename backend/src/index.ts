import express from 'express'
import cors from 'cors'
import { env } from './config/env.js'
import { errorHandler, notFoundHandler } from './middleware/error.js'
import authRoutes from './routes/auth.routes.js'
import userRoutes from './routes/user.routes.js'
import vehicleRoutes from './routes/vehicle.routes.js'
import driverRoutes from './routes/driver.routes.js'
import tripRoutes from './routes/trip.routes.js'
import maintenanceRoutes from './routes/maintenance.routes.js'
import fuelRoutes from './routes/fuel.routes.js'
import expenseRoutes from './routes/expense.routes.js'
import documentRoutes from './routes/document.routes.js'
import dashboardRoutes from './routes/dashboard.routes.js'
import reportRoutes from './routes/report.routes.js'

const app = express()

app.use(cors({ origin: env.corsOrigin }))
app.use(express.json())

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'transitops-backend', timestamp: new Date().toISOString() })
})

app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/vehicles', vehicleRoutes)
app.use('/api/drivers', driverRoutes)
app.use('/api/trips', tripRoutes)
app.use('/api/maintenance', maintenanceRoutes)
app.use('/api/fuel-logs', fuelRoutes)
app.use('/api/expenses', expenseRoutes)
app.use('/api/documents', documentRoutes)
app.use('/api/dashboard', dashboardRoutes)
app.use('/api/reports', reportRoutes)

app.use(notFoundHandler)
app.use(errorHandler)

app.listen(env.port, () => {
  console.log(`TransitOps backend listening on http://localhost:${env.port}`)
})
