import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { createAndSendNotification } from '@/lib/pushNotifications';

export async function POST(req: NextRequest, { params }: { params: Promise<{ qrCodeId: string }> }) {
  try {
    const auth = getAuthUser(req);
    if (!auth || auth.role !== 'MANAGER') {
      return NextResponse.json({ message: 'Non autorise' }, { status: 401 });
    }
    const { qrCodeId } = await params;
    const user = await prisma.user.findUnique({ where: { qrCodeId } });

    if (!user || user.role !== 'CLIENT') {
      return NextResponse.json({ message: 'QR Code client invalide !' }, { status: 400 });
    }

    if (user.managerId !== auth.userId) {
      return NextResponse.json({ message: 'Ce membre n’est pas inscrit dans votre salle.' }, { status: 403 });
    }

    const isExpired = user.subscriptionEndDate ? new Date(user.subscriptionEndDate) < new Date() : true;
    if (user.paymentStatus !== 'PAID' || isExpired) {
      return NextResponse.json(
        { message: `Accès refusé pour ${user.firstName || ''} ${user.lastName || ''} : abonnement ${user.paymentStatus === 'PENDING' ? 'en attente' : 'expiré'}.`.trim() },
        { status: 403 }
      );
    }

    await prisma.checkIn.create({ data: { userId: user.id } });

    await createAndSendNotification({
      userId: user.id,
      title: '✅ Accès Validé',
      message: `Bonjour ${user.firstName || 'Adhérent'}, votre entrée dans la salle a été enregistrée avec succès !`,
      data: { type: 'CHECK_IN', userId: user.id }
    }).catch(err => console.error('Erreur notification checkin:', err));

    return NextResponse.json({
      message: 'Check-in réussi pour : ' + (user.firstName || '') + ' ' + (user.lastName || ''),
      user
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
