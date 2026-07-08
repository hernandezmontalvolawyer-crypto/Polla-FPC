import { FormularioLogin } from "@/components/auth/formulario-login";
import { supabaseConfigurado } from "@/lib/supabase/server";

// HU-P02 — Inicio de sesión por magic link.
export default function PaginaLogin() {
  return (
    <main>
      <h1>Iniciar sesión</h1>
      <p>
        Ingresa el correo con el que te registraste y te enviaremos un enlace
        de acceso de un solo uso (sin contraseña).
      </p>
      <FormularioLogin supabaseConfigurado={supabaseConfigurado()} />
      <p>
        ¿Aún no tienes cupo? <a href="/registro">Regístrate aquí</a>.
      </p>
    </main>
  );
}
