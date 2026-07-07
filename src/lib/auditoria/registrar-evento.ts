import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

// Escritura en bitacora_auditoria (HU-A07): toda acción administrativa con
// efecto sobre puntajes, pagos o cupos queda registrada con usuario, entidad,
// valor anterior y valor nuevo.
export async function registrarEvento(evento: {
  usuario_admin_id: number;
  accion: string;
  entidad_afectada: string;
  entidad_id: number;
  valor_anterior?: Prisma.InputJsonValue;
  valor_nuevo?: Prisma.InputJsonValue;
}) {
  return prisma.bitacoraAuditoria.create({ data: evento });
}
