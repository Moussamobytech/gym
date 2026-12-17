import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { createAndSendNotification } from '@/lib/pushNotifications';

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth || auth.role !== 'CLIENT') {
      return NextResponse.json({ message: 'Non autorise' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const managerQrCodeId = typeof body?.managerQrCodeId === 'string' ? body.managerQrCodeId.trim() : '';

    if (!managerQrCodeId) {
      return NextResponse.json({ message: 'QR Code de la salle requis' }, { status: 400 });
    }

    const [client, manager] = await Promise.all([
      prisma.user.findUnique({ where: { id: auth.userId } }),
      prisma.user.findUnique({ where: { qrCodeId: managerQrCodeId, role: 'MANAGER' } }),
    ]);

    if (!client || !manager) {
      return NextResponse.json({ message: 'Salle introuvable' }, { status: 404 });
    }

    if (client.managerId !== manager.id) {
      return NextResponse.json({ message: 'Ce QR Code ne correspond pas a votre salle' }, { status: 403 });
    }

    const now = new Date();
    const isExpired = client.subscriptionEndDate ? new Date(client.subscriptionEndDate) < now : true;

    if (client.paymentStatus !== 'PAID' || isExpired) {
      return NextResponse.json(
        { message: "Votre abonnement n'est pas actif ou est expire. Demandez un renouvellement." },
        { status: 403 }
      );
    }

    const checkIn = await prisma.checkIn.create({
      data: { userId: client.id },
    });

    await createAndSendNotification({
      userId: manager.id,
      title: '🏋️ Entrée enregistrée',
      message: `${client.firstName || 'Un adhérent'} ${client.lastName || ''} vient de pointer sa présence.`,
      data: { type: 'CHECK_IN', userId: client.id },
    }).catch((err) => console.error('Erreur notification check-in:', err));

    return NextResponse.json({
      message: 'Accès autorisé ! Bonne séance.',
      checkIn,
    });
  } catch (error) {
    console.error('Erreur client checkin:', error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
