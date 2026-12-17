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

    const client = await prisma.user.findUnique({ where: { id: auth.userId } });
    if (!client) {
      return NextResponse.json({ message: 'Client introuvable' }, { status: 404 });
    }

    const manager = managerQrCodeId
      ? await prisma.user.findUnique({ where: { qrCodeId: managerQrCodeId, role: 'MANAGER' } })
      : client.managerId
        ? await prisma.user.findUnique({ where: { id: client.managerId, role: 'MANAGER' } })
        : null;

    if (!manager) {
      return NextResponse.json({ message: 'Salle introuvable' }, { status: 404 });
    }

    if (client.managerId !== manager.id) {
      return NextResponse.json({ message: 'Ce QR Code ne correspond pas a votre salle' }, { status: 403 });
    }

    if (client.paymentStatus === 'PENDING') {
      return NextResponse.json({ message: 'Une demande de renouvellement est deja en attente' }, { status: 409 });
    }

    const updatedClient = await prisma.user.update({
      where: { id: client.id },
      data: {
        paymentStatus: 'PENDING',
        subscriptionEndDate: client.subscriptionEndDate || new Date(),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        qrCodeId: true,
        role: true,
        managerId: true,
        subscriptionEndDate: true,
        paymentStatus: true,
        createdAt: true,
      },
    });

    await createAndSendNotification({
      userId: manager.id,
      title: '📋 Nouvelle demande de renouvellement',
      message: `${client.firstName || 'Un client'} ${client.lastName || ''} demande le renouvellement de son abonnement.`,
      data: { type: 'RENEWAL_REQUEST', userId: client.id },
    }).catch((error) => console.error('Erreur notification renouvellement:', error));

    return NextResponse.json({
      message: 'Demande de renouvellement envoyee au gerant.',
      user: updatedClient,
    });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
