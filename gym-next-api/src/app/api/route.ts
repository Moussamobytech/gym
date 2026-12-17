import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export async function GET() {
  const dbConfigured = Boolean(process.env.DATABASE_URL);
  const jwtConfigured = Boolean(process.env.JWT_SECRET);
  let dbConnected = false;
  let dbError: string | null = null;

  if (dbConfigured) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbConnected = true;
    } catch (e: any) {
      dbError = e?.code ? `${e.name || 'Error'} (${e.code})` : (e?.name || 'Database connection failed');
    }
  } else {
    dbError = 'DATABASE_URL manquante dans les variables d’environnement';
  }

  return NextResponse.json({
    status: dbConnected ? 'ok' : 'degraded',
    message: 'GYM API est opérationnelle 🚀',
    version: '1.1.0',
    dbConfigured,
    jwtConfigured,
    dbConnected,
    ...(dbError ? { dbError } : {}),
    timestamp: new Date().toISOString(),
  });
}
