import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth || auth.role !== 'MANAGER') {
      return NextResponse.json({ message: 'Non autorise' }, { status: 401 });
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const [paidCount, pendingCount, expiredCount, todayCheckIns, unreadNotifications] = await Promise.all([
      prisma.user.count({ where: { managerId: auth.userId, role: 'CLIENT', paymentStatus: 'PAID' } }),
      prisma.user.count({ where: { managerId: auth.userId, role: 'CLIENT', paymentStatus: 'PENDING' } }),
      prisma.user.count({ where: { managerId: auth.userId, role: 'CLIENT', paymentStatus: 'EXPIRED' } }),
      prisma.checkIn.count({
        where: {
          timestamp: { gte: startOfDay },
          user: { managerId: auth.userId, role: 'CLIENT' },
        },
      }),
      prisma.notification.count({
        where: { userId: auth.userId, read: false },
      }),
    ]);

    return NextResponse.json({
      paidCount,
      pendingCount,
      expiredCount,
      totalMembers: paidCount + pendingCount + expiredCount,
      todayCheckIns,
      unreadNotifications,
    });
  } catch (error) {
    console.error('Erreur GET manager stats:', error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
