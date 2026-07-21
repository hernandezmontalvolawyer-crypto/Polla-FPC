import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { registrarKeepAlive } from "@/lib/observabilidad/estado-sistema";

// Keep-alive contra la pausa por inactividad de Supabase en capa gratuita
// (7 días sin actividad → proyecto pausado → indisponibilidad total).
// Invocado por la tarea programada de Vercel (vercel.json) una vez al día,
// muy por debajo del umbral de 7 días — ver docs/despliegue.md, sección
// "Keep-alive contra la pausa de Supabase" para el análisis de alternativas
// descartadas (disciplina humana, monitoreo externo de terceros).
//
// Protegido por CRON_SECRET: Vercel agrega automáticamente la cabecera
// `Authorization: Bearer $CRON_SECRET` a las peticiones que dispara desde
// vercel.json cuando esa variable de entorno existe; cualquier otra
// petición (anónima o con el secreto equivocado) recibe 401. Sin
// CRON_SECRET configurado, el endpoint se niega a operar (no hay forma de
// invocarlo "sin protección" por omisión de configuración).
export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  const autorizacion = request.headers.get("authorization");

  if (!secreto || autorizacion !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    return NextResponse.json(
      { estado: "error", detalle: (error as Error).message },
      { status: 500 }
    );
  }

  await registrarKeepAlive();

  return NextResponse.json({ estado: "ok", verificado_en: new Date().toISOString() });
}
