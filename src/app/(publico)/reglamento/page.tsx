import type { Metadata } from "next";
import {
  CalendarClock,
  Coins,
  FileText,
  Scale,
  ShieldCheck,
  Target,
  Trophy,
  Users,
} from "lucide-react";
import { VERSION_AVISO_DATOS, VERSION_REGLAMENTO } from "@/lib/legal/version-reglamento";
import { formatearEnCot } from "@/lib/time/cot";
import { FECHA_LIMITE_INSCRIPCION_UTC } from "@/lib/time/plazos";
import { CUPO_MAXIMO } from "@/lib/validaciones/cupos";
import { VALOR_INSCRIPCION } from "@/lib/scoring/recalcular-fondo-premios";
import { formatearCOP } from "@/lib/presentacion/etiquetas";

export const metadata: Metadata = {
  title: "Reglamento — Polla FPC",
};

// Documento versionado (Eslabón 2, HU-P01): el autorregistro exige aceptar
// esta versión antes de crear la cuenta (usuario.reglamento_version_aceptada
// / usuario.aviso_datos_version_aceptada). Contenido tomado exclusivamente
// de las reglas ya implementadas en el código y del README — ninguna regla
// de esta página se inventó para la ocasión. Donde la decisión del
// propietario no consta en el código, queda marcada [COMPLETAR].
export default function PaginaReglamento() {
  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Documento versionado</p>
        <h1>Reglamento de la Polla FPC</h1>
        <p>
          Reglamento — versión <strong>{VERSION_REGLAMENTO}</strong> · Aviso de
          tratamiento de datos — versión <strong>{VERSION_AVISO_DATOS}</strong>.
          Al registrarte aceptas expresamente estas dos versiones; si se
          publica una nueva, sube el número de versión.
        </p>
      </header>

      <section aria-labelledby="titulo-categorias">
        <h2 id="titulo-categorias">
          <Trophy
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          1. Las 7 categorías de puntaje
        </h2>
        <div className="grid-cards">
          <article className="card">
            <h3>1. Campeón — 25 pts</h3>
            <p>
              Acierta el campeón del torneo en tu predicción inicial. Se
              puntúa cuando el administrador marca el campeón oficial.
            </p>
          </article>
          <article className="card">
            <h3>2. Finalistas — 20 pts</h3>
            <p>
              Acierta el par exacto de finalistas (sin importar el orden).
              Todo o nada: los dos o ninguno — no hay puntaje parcial.
            </p>
          </article>
          <article className="card">
            <h3>3. Clasificados — 10 pts c/u</h3>
            <p>
              Marca los 8 equipos que clasifican a cuadrangulares. 10 puntos
              por cada acierto: hasta 80 puntos.
            </p>
          </article>
          <article className="card">
            <h3>
              <Target
                size={17}
                aria-hidden="true"
                style={{ verticalAlign: "-3px", marginRight: "6px" }}
              />
              5. Resultado exacto — 5 pts
            </h3>
            <p>
              Marcador exacto de un partido. Se acumula con la categoría de
              ganador (5 + 3 = 8 pts por partido perfecto).
            </p>
          </article>
          <article className="card">
            <h3>6. Ganador o empate — 3 pts</h3>
            <p>
              Acierta quién gana el partido (o el empate), aunque falles el
              marcador exacto.
            </p>
          </article>
          <article className="card">
            <h3>7. Goleador — 2 pts</h3>
            <p>
              Acierta un jugador que marque gol en el partido. Los autogoles
              no cuentan para esta categoría.
            </p>
          </article>
        </div>
      </section>

      <section className="panel" aria-labelledby="titulo-plazos">
        <h2 id="titulo-plazos">
          <CalendarClock
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          2. Plazos (D.1, D.2 y D.3)
        </h2>
        <ul style={{ margin: 0, paddingLeft: "20px", color: "var(--graderia)" }}>
          <li>
            <strong>Cierre de inscripciones (D.3):</strong>{" "}
            {formatearEnCot(FECHA_LIMITE_INSCRIPCION_UTC)} (COT). No se admiten
            registros posteriores.
          </li>
          <li>
            <strong>Predicción inicial (D.1):</strong> cierra 24 horas antes
            del inicio de la Fecha 1, <em>o en el cierre de inscripciones si
            este es posterior</em> — rige lo que ocurra más tarde. Esta
            corrección existe para que un participante inscrito a último
            minuto siempre pueda enviar su predicción inicial; el cierre de
            inscripciones nunca deja a nadie sin poder predecir. Puedes
            editarla hasta el cierre; cada edición actualiza tu marca de
            tiempo de desempate.
          </li>
          <li>
            <strong>Pronóstico por partido (D.2):</strong> cierra 1 hora antes
            del inicio de cada partido. El cierre de un partido no afecta a
            los demás.
          </li>
          <li>
            <strong>Sin envío:</strong> si no envías antes del cierre
            correspondiente, quedas con 0 puntos en esas categorías. No hay
            excepciones — el reloj de referencia es siempre el del servidor,
            en hora Colombia (COT), nunca el de tu dispositivo.
          </li>
        </ul>
      </section>

      <section className="panel" aria-labelledby="titulo-cupo">
        <h2 id="titulo-cupo">
          <Users
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          3. Cupo máximo
        </h2>
        <p>
          La polla admite un máximo de <strong>{CUPO_MAXIMO} participantes</strong>.
          El registro 51 en adelante se rechaza, salvo autorización expresa
          del administrador desde su panel.
        </p>
      </section>

      <section className="panel" aria-labelledby="titulo-desempate">
        <h2 id="titulo-desempate">
          <Scale
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          4. Desempate de la tabla (D.6)
        </h2>
        <ol style={{ margin: 0, paddingLeft: "20px", color: "var(--graderia)" }}>
          <li>Más puntos totales.</li>
          <li>
            Envío más temprano de la predicción inicial (quien se la jugó
            primero, gana el empate; quien no envió queda al final).
          </li>
          <li>
            Desempate subsidiario: más aciertos de marcador exacto (categoría
            5).
          </li>
        </ol>
      </section>

      <section className="panel" aria-labelledby="titulo-fondo">
        <h2 id="titulo-fondo">
          <Coins
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          5. Fondo de premios
        </h2>
        <div className="metric-grid">
          <article className="metric">
            <strong className="numero">{formatearCOP(VALOR_INSCRIPCION)}</strong>
            <span>Valor de la inscripción</span>
          </article>
          <article className="metric metric-oro">
            <strong className="numero">90%</strong>
            <span>Del recaudo va al fondo de premios (10% administración)</span>
          </article>
          <article className="metric">
            <strong className="numero">50/30/20</strong>
            <span>Reparto entre 1.º, 2.º y 3.er puesto</span>
          </article>
        </div>
        <p style={{ marginTop: "14px" }}>
          El pago se valida manualmente por el administrador. El reparto
          final se calcula sobre la tabla definitiva al cierre del torneo.
        </p>
      </section>

      <section className="panel" aria-labelledby="titulo-elegibilidad">
        <h2 id="titulo-elegibilidad">
          <FileText
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          6. Elegibilidad al premio con pago pendiente
        </h2>
        <p>
          Un pago pendiente de validación <strong>no te bloquea</strong>: puedes
          enviar y editar tus predicciones con normalidad mientras el
          administrador lo valida. Sin embargo, solo los participantes con
          pago <strong>validado</strong> aparecen en la tabla de posiciones y
          son elegibles para el podio de premios. Mientras tu pago esté
          pendiente, tus predicciones quedan guardadas, pero no compites por
          el premio hasta que el administrador valide el pago.
        </p>
      </section>

      <section className="panel" aria-labelledby="titulo-datos">
        <h2 id="titulo-datos">
          <ShieldCheck
            size={19}
            aria-hidden="true"
            style={{ verticalAlign: "-3px", marginRight: "6px" }}
          />
          7. Aviso de tratamiento de datos personales
        </h2>
        <p>
          Para inscribirte recaudamos: nombre completo, correo (tu llave de
          acceso, usada para el enlace de inicio de sesión), teléfono y
          documento de identidad (opcionales), y el comprobante de pago que
          subas para la validación de tu inscripción.
        </p>
        <p>
          Usamos estos datos exclusivamente para: gestionar tu inscripción y
          participación en la polla, autenticarte, validar tu pago, calcular
          y publicar la tabla de posiciones pública (que muestra tu nombre) y
          llevar la bitácora de auditoría de las acciones administrativas
          sobre tu cuenta, tus pagos y tus resultados.
        </p>
        <p role="alert" style={{ marginTop: "10px" }}>
          [COMPLETAR]: falta la decisión del propietario sobre el canal de
          contacto para ejercer tus derechos de acceso, rectificación o
          eliminación de datos, y sobre el tiempo de conservación de tus
          datos después de terminado el torneo. Este aviso se actualizará (con
          nueva versión) en cuanto esa decisión exista.
        </p>
      </section>
    </main>
  );
}
