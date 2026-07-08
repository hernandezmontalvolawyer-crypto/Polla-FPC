import Link from "next/link";

// Índice del panel administrativo.
export default function PaginaAdmin() {
  return (
    <main>
      <h1>Panel de administración</h1>
      <ul>
        <li>
          <Link href="/admin/pagos">Validación de pagos y cupos (HU-A02)</Link>
        </li>
        <li>
          <Link href="/admin/calendario">Calendario de partidos (HU-A03)</Link>
        </li>
        <li>
          <Link href="/admin/resultados">Resultados oficiales (HU-A04)</Link>
        </li>
        <li>
          <Link href="/admin/fases">
            Fases: clasificados, finalistas y campeón (HU-A05)
          </Link>
        </li>
        <li>
          <Link href="/admin/fondo-premios">Fondo de premios (HU-A06)</Link>
        </li>
        <li>
          <Link href="/admin/auditoria">Bitácora de auditoría (HU-A07)</Link>
        </li>
      </ul>
    </main>
  );
}
