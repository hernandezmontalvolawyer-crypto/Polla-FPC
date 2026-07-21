import { Users } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { EstadoVacio } from "@/components/ui/estado-vacio";
import { Podio } from "@/components/ui/podio";
import { getUsuarioSesion } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { obtenerEstadoSistema } from "@/lib/observabilidad/estado-sistema";
import {
  CATEGORIAS_ORDENADAS,
  obtenerTablaPosiciones,
} from "@/lib/scoring/tabla-general";
import { formatearEnCot } from "@/lib/time/cot";

// HU-P05 - Tabla de posiciones pública con desglose por categoría.
export const dynamic = "force-dynamic";

const ENCABEZADOS: Record<(typeof CATEGORIAS_ORDENADAS)[number], string> = {
  campeon: "Campeón",
  finalistas: "Finalistas",
  clasificados_cuadrangulares: "Clasificados",
  resultado_exacto: "Exacto",
  ganador_partido: "Ganador",
  goleador: "Goleador",
};

// Identifica la fila del visitante autenticado para resaltarla (la página
// sigue siendo pública: sin sesión simplemente no se resalta nada).
async function obtenerMiUsuarioId(): Promise<number | null> {
  try {
    const sesion = await getUsuarioSesion();
    if (!sesion?.email) {
      return null;
    }
    const usuario = await prisma.usuario.findUnique({
      where: { correo: sesion.email },
      select: { id: true },
    });
    return usuario?.id ?? null;
  } catch {
    return null;
  }
}

export default async function PaginaTablaPosiciones() {
  if (!process.env.DATABASE_URL) {
    return (
      <main>
        <header className="page-header">
          <p className="eyebrow">Ranking público</p>
          <h1>Tabla de posiciones</h1>
        </header>
        <p role="alert">
          La base de datos aún no está configurada: falta DATABASE_URL.
        </p>
      </main>
    );
  }

  const [filas, miUsuarioId, estadoSistema] = await Promise.all([
    obtenerTablaPosiciones(),
    obtenerMiUsuarioId(),
    obtenerEstadoSistema(),
  ]);

  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Ranking público</p>
        <h1>Tabla de posiciones</h1>
        <p>
          Clasificación general con desglose por categoría. Los empates se
          resuelven por el envío más temprano de la predicción inicial y, si
          persisten, por más aciertos de marcador exacto.
        </p>
        {/* Derivada del último resultado que realmente cambió la tabla
            (estado_sistema.tabla_posiciones_revalidada_en), no de la hora de
            renderizado — evita mostrar una fecha falsamente "reciente" si
            una revalidación quedó en caché vieja (Eslabón 4, tarea 6). */}
        <p>
          <span className="badge muted">
            {estadoSistema?.tabla_posiciones_revalidada_en
              ? `Última actualización: ${formatearEnCot(estadoSistema.tabla_posiciones_revalidada_en)} COT`
              : "Aún sin actualizaciones registradas"}
          </span>
        </p>
      </header>

      {filas.length === 0 ? (
        <section className="panel">
          <EstadoVacio
            icono={Users}
            titulo="La tabla arranca pronto"
            mensaje="Aún no hay participantes activos con pago validado. Cuando el administrador valide las inscripciones, el ranking aparecerá aquí."
            cta={{ href: "/registro", texto: "Quiero participar" }}
          />
        </section>
      ) : (
        <>
          <Podio
            primero={filas[0]}
            segundo={filas[1]}
            tercero={filas[2]}
          />

          <section aria-label="Clasificación completa">
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Participante</th>
                    {CATEGORIAS_ORDENADAS.map((categoria) => (
                      <th scope="col" key={categoria}>{ENCABEZADOS[categoria]}</th>
                    ))}
                    <th scope="col">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {filas.map((fila, indice) => {
                    const posicion = indice + 1;
                    const esMia = fila.usuarioId === miUsuarioId;
                    return (
                      <tr
                        key={fila.usuarioId}
                        className={esMia ? "fila-yo" : undefined}
                      >
                        <td>
                          <span
                            className={`pos${posicion <= 3 ? ` pos-${posicion}` : ""}`}
                          >
                            {posicion}
                          </span>
                        </td>
                        <td>
                          <span className="celda-participante">
                            <Avatar nombre={fila.nombre} />
                            <span className="quien">
                              <strong>{fila.nombre}</strong>
                              {esMia && <small>Tú</small>}
                            </span>
                          </span>
                        </td>
                        {CATEGORIAS_ORDENADAS.map((categoria) => (
                          <td key={categoria} className="numero">
                            {fila.puntos[categoria]}
                          </td>
                        ))}
                        <td className="total numero">{fila.total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </main>
  );
}
