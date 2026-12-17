import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getAuthUser } from '@/lib/auth';
import { createAndSendNotification } from '@/lib/pushNotifications';

export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = getAuthUser(req);
    if (!auth || auth.role !== 'MANAGER') {
      return NextResponse.json({ message: 'Non autorise' }, { status: 401 });
    }
    const { id } = await params;
    const memberId = parseInt(id, 10);
    if (Number.isNaN(memberId)) {
      return NextResponse.json({ message: 'ID invalide' }, { status: 400 });
    }

    const existingMember = await prisma.user.findFirst({
      where: { id: memberId, managerId: auth.userId, role: 'CLIENT' },
    });
    if (!existingMember) {
      return NextResponse.json({ message: 'Membre introuvable' }, { status: 404 });
    }

    const body = await req.json();
    const status = body?.status;
    if (!['PAID', 'EXPIRED', 'PENDING'].includes(status)) {
      return NextResponse.json({ message: 'Statut invalide' }, { status: 400 });
    }

    const durationDays = typeof body?.durationDays === 'number' && body.durationDays > 0
      ? Math.min(body.durationDays, 3650)
      : 30;

    const baseTime =
      status === 'PAID' &&
      existingMember.subscriptionEndDate &&
      new Date(existingMember.subscriptionEndDate).getTime() > Date.now()
        ? new Date(existingMember.subscriptionEndDate).getTime()
        : Date.now();

    const endDate = status === 'PAID'
      ? new Date(baseTime + durationDays * 24 * 60 * 60 * 1000)
      : status === 'EXPIRED'
        ? new Date(Date.now() - 86400000)
        : new Date();

    const member = await prisma.user.update({
      where: { id: memberId },
      data: {
        paymentStatus: status,
        subscriptionEndDate: endDate,
      },
    });

    const statusLabel =
      status === 'PAID'
        ? `Payé (Actif ${durationDays} jours)`
        : status === 'EXPIRED'
          ? 'Expiré'
          : 'En attente';

    await createAndSendNotification({
      userId: memberId,
      title: "💳 Statut d'Abonnement",
      message: `Votre statut d'abonnement à la salle a été mis à jour : ${statusLabel}`,
      data: { type: 'SUBSCRIPTION_UPDATE', status: member.paymentStatus },
    }).catch((err) => console.error('Erreur notification abonnement:', err));

    return NextResponse.json(member);
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = getAuthUser(req);
    if (!auth || auth.role !== 'MANAGER') {
      return NextResponse.json({ message: 'Non autorise' }, { status: 401 });
    }
    const { id } = await params;
    const memberId = parseInt(id, 10);
    if (Number.isNaN(memberId)) {
      return NextResponse.json({ message: 'ID invalide' }, { status: 400 });
    }

    const existingMember = await prisma.user.findFirst({
      where: { id: memberId, managerId: auth.userId, role: 'CLIENT' },
    });
    if (!existingMember) {
      return NextResponse.json({ message: 'Membre introuvable' }, { status: 404 });
    }

    await prisma.checkIn.deleteMany({ where: { userId: memberId } });
    await prisma.user.delete({ where: { id: memberId } });

    return NextResponse.json({ message: 'Membre supprime avec succes' });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ message: 'Erreur serveur' }, { status: 500 });
  }
}
