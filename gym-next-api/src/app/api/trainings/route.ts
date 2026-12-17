import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthUser } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth) return NextResponse.json({ message: "Non autorise" }, { status: 401 });

    const trainings = await prisma.training.findMany({
      orderBy: { id: "asc" },
    });
    return NextResponse.json(trainings);
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "Erreur serveur" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = getAuthUser(req);
    if (!auth || auth.role !== "MANAGER") {
      return NextResponse.json({ message: "Non autorise" }, { status: 401 });
    }

    const { name, description, imageUrl, active } = await req.json();
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json({ message: "Nom de l'activité requis" }, { status: 400 });
    }

    const created = await prisma.training.create({
      data: {
        name: name.trim(),
        description: typeof description === "string" ? description.trim() : null,
        imageUrl: typeof imageUrl === "string" && imageUrl.trim() ? imageUrl.trim() : null,
        active: typeof active === "boolean" ? active : true,
      },
    });

    return NextResponse.json(created, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ message: "Erreur serveur" }, { status: 500 });
  }
}
