import 'dotenv/config'
import bcrypt from 'bcryptjs'
import { PrismaClient, UserRole } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Clearing existing data...')
  await prisma.expense.deleteMany()
  await prisma.fuelLog.deleteMany()
  await prisma.maintenanceLog.deleteMany()
  await prisma.trip.deleteMany()
  await prisma.driver.deleteMany()
  await prisma.vehicle.deleteMany()
  await prisma.user.deleteMany()

  // Only a single admin is seeded so there is an account to sign in with.
  // All other data (users + fleet) is added by the admin at runtime.
  console.log('Seeding admin user...')
  const password = await bcrypt.hash('password123', 10)
  await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@transitops.dev',
      role: UserRole.ADMIN,
      passwordHash: password,
    },
  })

  console.log('\nSeed complete!')
  console.log('Admin login:')
  console.log('  admin@transitops.dev  /  password123  (ADMIN)')
  console.log('Sign in as admin to create users and add fleet data.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
