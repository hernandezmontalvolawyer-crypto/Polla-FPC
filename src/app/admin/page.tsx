// Índice del panel administrativo.
export default function PaginaAdmin() {
  return (
    <main>
      <h1>Panel de administración</h1>
      <ul>
        <li>
          <a href="/admin/pagos">Validación de pagos y cupos (HU-A02)</a>
        </li>
        <li>
          <a href="/admin/calendario">Calendario de partidos (HU-A03)</a>
        </li>
        <li>
          <a href="/admin/fases">Fases: clasificados, finalistas y campeón (HU-A05)</a>
        </li>
        <li>
          <a href="/admin/fondo-premios">Fondo de premios (HU-A06)</a>
        </li>
        <li>
          <a href="/admin/auditoria">Bitácora de auditoría (HU-A07)</a>
        </li>
      </ul>
    </main>
  );
}
