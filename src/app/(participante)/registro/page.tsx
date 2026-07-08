import { FormularioRegistro } from "@/components/auth/formulario-registro";
import { formatearEnCot } from "@/lib/time/cot";
import {
  estaAbiertaInscripcion,
  FECHA_LIMITE_INSCRIPCION_UTC,
} from "@/lib/validaciones/cupos";

// HU-P01 — Registro e inscripción. El estado abierto/cerrado se evalúa en el
// servidor en cada petición; la Server Action vuelve a validar al enviar.
export const dynamic = "force-dynamic";

export default function PaginaRegistro() {
  const abierta = estaAbiertaInscripcion();

  return (
    <main>
      <h1>Registro</h1>
      <p>
        Inscripción: <strong>$50.000</strong> · Cupo máximo: 50 participantes ·
        Cierre: <strong>{formatearEnCot(FECHA_LIMITE_INSCRIPCION_UTC)} COT</strong>
      </p>
      {abierta ? (
        <FormularioRegistro />
      ) : (
        <p role="alert">
          Las inscripciones cerraron el{" "}
          {formatearEnCot(FECHA_LIMITE_INSCRIPCION_UTC)} (COT). No se admiten
          registros posteriores (D.3).
        </p>
      )}
    </main>
  );
}
