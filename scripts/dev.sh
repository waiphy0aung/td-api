#!/bin/bash
set -e

echo "🚀 Starting development environment..."

# Start Docker services
docker-compose -f docker/docker-compose.yml up -d db redis

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 5

# Run migrations
echo "📦 Running database migrations..."
npx prisma migrate dev

# Generate Prisma client
npx prisma generate

# Seed database
echo "🌱 Seeding database..."
npm run seed

# Start dev server
echo "🎬 Starting dev server..."
npm run dev
*/

// ============================================
// scripts/seed.sh
// ============================================
/*
#!/bin/bash
set -e

echo "🌱 Seeding database..."

# Ensure Prisma client is generated
npx prisma generate

# Run seed
npx tsx prisma/seed.ts

echo "✅ Seeding completed!"
*/
