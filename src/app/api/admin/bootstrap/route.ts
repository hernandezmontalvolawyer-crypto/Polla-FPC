import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { registrarEvento } from "@/lib/auditoria/registrar-evento";

// Bootstrap administrativo de un solo uso (Eslabón 1, hallazgo de la
// bitácora: el primer administrador exigía editar la tabla `usuario`
// directamente en producción). Sustituye esa manipulación manual por un
// endpoint autenticado por token, auditado y que se autoinhabilita en
// cuanto existe un administrador. NO forma parte del flujo normal de la
// aplicación: se usa una vez tras el despliegue y luego se revoca
// eliminando BOOTSTRAP_ADMIN_TOKEN de Vercel (docs/despliegue.md).
//
// Condiciones acumulativas, todas obligatorias:
//   a. BOOTSTRAP_ADMIN_TOKEN debe existir en el entorno y el llamador debe
//      presentarlo correctamente (encabezado x-bootstrap-token).
//   b. Solo promueve un correo que ya esté en ADMIN_EMAILS y que ya exista
//      como usuario registrado.
//   c. Idempotente: si el usuario ya es administrador, responde éxito sin
//      escribir.
//   d. Se autoinhabilita: si ya existe cualquier usuario administrador,
//      responde 409 y no escribe.
//   e. Registra la operación en bitacora_auditoria con valor anterior y
//      nuevo.
//   f. La respuesta no expone información del usuario más allá del estado.
//
// Sin BOOTSTRAP_ADMIN_TOKEN configurado, el endpoint responde 404 para no
// revelar su existencia (no hay nada que autenticar: la ruta está
// efectivamente apagada).

const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function tokenValido(tokenEsperado: string, tokenRecibido: string | null): boolean {
  if (!tokenRecibido) {
    return false;
  }
  const a = Buffer.from(tokenRecibido);
  const b = Buffer.from(tokenEsperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

function correoEnAdminEmails(correo: string): boolean {
  const adminEmails = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return adminEmails.includes(correo);
}

export async function POST(request: Request) {
  const tokenEsperado = process.env.BOOTSTRAP_ADMIN_TOKEN;
  if (!tokenEsperado) {
    return NextResponse.json({ error: "No encontrado" }, { status: 404 });
  }

  const tokenRecibido = request.headers.get("x-bootstrap-token");
  if (!tokenValido(tokenEsperado, tokenRecibido)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  let cuerpo: unknown;
  try {
    cuerpo = await request.json();
  } catch {
    return NextResponse.json({ error: "Cuerpo JSON inválido" }, { status: 400 });
  }

  const correoCrudo =
    cuerpo && typeof cuerpo === "object" && "correo" in cuerpo
      ? (cuerpo as { correo: unknown }).correo
      : null;
  const correo =
    typeof correoCrudo === "string" ? correoCrudo.trim().toLowerCase() : null;

  if (!correo || !CORREO_VALIDO.test(correo)) {
    return NextResponse.json({ error: "correo inválido" }, { status: 400 });
  }

  if (!correoEnAdminEmails(correo)) {
    return NextResponse.json({ error: "correo fuera de ADMIN_EMAILS" }, { status: 403 });
  }

  const usuario = await prisma.usuario.findUnique({
    where: { correo },
    include: { rol: true },
  });

  if (!usuario) {
    return NextResponse.json({ error: "correo no registrado" }, { status: 404 });
  }

  if (usuario.rol.nombre === "administrador") {
    return NextResponse.json({ estado: "ya_administrador" }, { status: 200 });
  }

  try {
    await prisma.$transaction(
      async (tx) => {
        const yaExisteAdmin = await tx.usuario.count({
          where: { rol: { nombre: "administrador" } },
        });
        if (yaExisteAdmin > 0) {
          throw new Error("ADMIN_YA_EXISTE");
        }

        const rolAnterior = usuario.rol.nombre;
        await tx.usuario.update({
          where: { id: usuario.id },
          data: {
            rol: {
              connectOrCreate: {
                where: { nombre: "administrador" },
                create: { nombre: "administrador" },
              },
            },
          },
        });

        await registrarEvento(
          {
            usuario_admin_id: usuario.id,
            accion: "bootstrap_admin",
            entidad_afectada: "usuario",
            entidad_id: usuario.id,
            valor_anterior: { rol: rolAnterior },
            valor_nuevo: { rol: "administrador" },
          },
          tx
        );
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }
    );
  } catch (error) {
    if (error instanceof Error && error.message === "ADMIN_YA_EXISTE") {
      return NextResponse.json({ estado: "ya_existe_administrador" }, { status: 409 });
    }
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2034"
    ) {
      return NextResponse.json({ error: "Reintenta la operación" }, { status: 409 });
    }
    throw error;
  }

  return NextResponse.json({ estado: "promovido" }, { status: 200 });
}
