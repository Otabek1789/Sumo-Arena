import { defineConfig } from 'prisma/config';

// DATABASE_URL faqat tashqi PostgreSQL ishlatilganda kerak (masalan, Vercel + Neon).
// Lokal ishlab chiqishda ilova o'rnatilgan PGlite bazasidan foydalanadi (.data/ papkasi).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/sumoarena' },
});
