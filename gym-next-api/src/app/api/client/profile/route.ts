import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return NextResponse.json({ message: "Non autorise" }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        qrCodeId: true,
        profileImageUrl: true,
        role: true,
        managerId: true,
        subscriptionEndDate: true,
        paymentStatus: true,
        createdAt: true,
        checkIns: {
          orderBy: { timestamp: "desc" },
          take: 10,
          select: { id: true, timestamp: true },
        },
      },
    });
    if (!user) return NextResponse.json({ message: "Introuvable" }, { status: 404 });

    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const [monthlyCheckIns, totalCheckIns, manager] = await Promise.all([
      prisma.checkIn.count({
        where: { userId: user.id, timestamp: { gte: startOfMonth } },
      }),
      prisma.checkIn.count({
        where: { userId: user.id },
      }),
      user.managerId
        ? prisma.user.findUnique({
            where: { id: user.managerId },
            select: { firstName: true, lastName: true, phoneNumber: true },
          })
        : Promise.resolve(null),
    ]);

    return NextResponse.json({
      ...user,
      monthlyCheckIns,
      totalCheckIns,
      manager,
    });
  } catch (error) {
    console.error("Erreur GET client profile:", error);
    return NextResponse.json({ message: "Erreur serveur" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return NextResponse.json({ message: "Non autorise" }, { status: 401 });

    const { firstName, lastName, phoneNumber, profileImageUrl } = await req.json();

    if (phoneNumber) {
      const existing = await prisma.user.findFirst({
        where: { phoneNumber: phoneNumber.trim(), NOT: { id: auth.userId } },
      });
      if (existing) {
        return NextResponse.json({ message: "Ce numero est deja utilise" }, { status: 400 });
      }
    }

    const user = await prisma.user.update({
      where: { id: auth.userId },
      data: {
        ...(firstName && { firstName: firstName.trim() }),
        ...(lastName && { lastName: lastName.trim() }),
        ...(phoneNumber && { phoneNumber: phoneNumber.trim() }),
        ...(profileImageUrl !== undefined && { profileImageUrl }),
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        phoneNumber: true,
        qrCodeId: true,
        profileImageUrl: true,
        role: true,
        managerId: true,
        subscriptionEndDate: true,
        paymentStatus: true,
        createdAt: true,
      },
    });
    return NextResponse.json(user);
  } catch (error) {
    console.error("Erreur PUT client profile:", error);
    return NextResponse.json({ message: "Erreur serveur" }, { status: 500 });
  }
}
