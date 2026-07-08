import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type ClienteDb = PrismaClient | Prisma.TransactionClient;

export const VALOR_INSCRIPCION = 50000;

export type CalculoFondo = {
  pagosValidados: number;
  totalRecaudado: number;
  montoFondoPremios: number;
  montoAdministracion: number;
  montoPrimerPuesto: number;
  montoSegundoPuesto: number;
  montoTercerPuesto: number;
};

// Cálculo puro del fondo de premios (D.7):
//   total = pagos validados × $50.000
//   90 % premios / 10 % administración
//   premios: 50 % / 30 % / 20 % entre 1.°, 2.° y 3.° puesto
// Reproducible en cualquier momento para transparencia (HU-A06).
export function calcularFondoPremios(pagosValidados: number): CalculoFondo {
  const totalRecaudado = pagosValidados * VALOR_INSCRIPCION;
  const montoFondoPremios = totalRecaudado * 0.9;
  const montoAdministracion = totalRecaudado * 0.1;
  return {
    pagosValidados,
    totalRecaudado,
    montoFondoPremios,
    montoAdministracion,
    montoPrimerPuesto: montoFondoPremios * 0.5,
    montoSegundoPuesto: montoFondoPremios * 0.3,
    montoTercerPuesto: montoFondoPremios * 0.2,
  };
}

// Persiste una instantánea del cálculo en fondo_premios (se invoca al validar
// o rechazar un pago). El historial de instantáneas documenta la evolución
// del recaudo frente a los participantes.
export async function recalcularFondoPremios(
  db: ClienteDb = prisma
): Promise<CalculoFondo> {
  const pagosValidados = await db.pago.count({
    where: { estado: "validado" },
  });
  const calculo = calcularFondoPremios(pagosValidados);

  await db.fondoPremios.create({
    data: {
      total_recaudado: calculo.totalRecaudado,
      monto_fondo_premios: calculo.montoFondoPremios,
      monto_administracion: calculo.montoAdministracion,
      monto_primer_puesto: calculo.montoPrimerPuesto,
      monto_segundo_puesto: calculo.montoSegundoPuesto,
      monto_tercer_puesto: calculo.montoTercerPuesto,
    },
  });

  return calculo;
}
