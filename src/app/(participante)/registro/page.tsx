import { FormularioRegistro } from "@/components/auth/formulario-registro";
import { formatearEnCot } from "@/lib/time/cot";
import {
  estaAbiertaInscripcion,
  FECHA_LIMITE_INSCRIPCION_UTC,
} from "@/lib/validaciones/cupos";

// HU-P01 - Registro e inscripción. El estado abierto/cerrado se evalúa en el
// servidor en cada petición; la Server Action vuelve a validar al enviar.
export const dynamic = "force-dynamic";

export default function PaginaRegistro() {
  const abierta = estaAbiertaInscripcion();

  return (
    <main className="auth-shell">
      <header className="page-header">
        <p className="eyebrow">Inscripción</p>
        <h1>Registro de participante</h1>
        <p>
          Valor: <strong>$50.000</strong> · cupo máximo:{" "}
          <strong>50 participantes</strong> · cierre:{" "}
          <strong>{formatearEnCot(FECHA_LIMITE_INSCRIPCION_UTC)} COT</strong>
        </p>
      </header>
      <section className="panel">
        {abierta ? (
          <FormularioRegistro />
        ) : (
          <p role="alert">
            Las inscripciones cerraron el{" "}
            {formatearEnCot(FECHA_LIMITE_INSCRIPCION_UTC)} COT. No se admiten
            registros posteriores.
          </p>
        )}
      </section>
    </main>
  );
}
