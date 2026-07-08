import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type ClienteDb = PrismaClient | Prisma.TransactionClient;

// Escritura en bitacora_auditoria (HU-A07): toda acción administrativa con
// efecto sobre puntajes, pagos o cupos queda registrada con usuario, entidad,
// valor anterior y valor nuevo. Acepta el cliente de transacción del llamador
// para que el evento se registre atómicamente junto con el cambio que audita.
export async function registrarEvento(
  evento: {
    usuario_admin_id: number;
    accion: string;
    entidad_afectada: string;
    entidad_id: number;
    valor_anterior?: Prisma.InputJsonValue;
    valor_nuevo?: Prisma.InputJsonValue;
  },
  db: ClienteDb = prisma
) {
  return db.bitacoraAuditoria.create({ data: evento });
}
