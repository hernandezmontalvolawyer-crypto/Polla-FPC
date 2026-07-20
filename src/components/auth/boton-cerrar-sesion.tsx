import { cerrarSesion } from "@/actions/participante/cerrar-sesion";
import { getUsuarioSesion } from "@/lib/auth/session";

// Botón "Salir" para las barras de navegación. Solo se muestra con sesión
// activa; el cierre revoca la sesión en el servidor (ambos modos de auth).
export async function BotonCerrarSesion() {
  const sesion = await getUsuarioSesion();
  if (!sesion) {
    return null;
  }

  return (
    <form action={cerrarSesion} className="compact-actions">
      <button type="submit" className="button secondary">
        Cerrar sesión
      </button>
    </form>
  );
}
