import Link from "next/link";
import { FormularioLogin } from "@/components/auth/formulario-login";
import { modoLocalActivo } from "@/lib/auth/modo-local";
import { supabaseConfigurado } from "@/lib/supabase/server";

// HU-P02 - Inicio de sesión por magic link.
export default function PaginaLogin() {
  return (
    <main className="auth-shell">
      <header className="page-header">
        <p className="eyebrow">Acceso seguro</p>
        <h1>Iniciar sesión</h1>
        <p>
          Ingresa el correo registrado y recibe un enlace de acceso de un solo
          uso. No necesitas administrar contraseñas.
        </p>
      </header>
      <section className="panel">
        <FormularioLogin
          supabaseConfigurado={supabaseConfigurado()}
          modoLocal={modoLocalActivo()}
        />
        <p style={{ marginTop: "14px", textAlign: "center" }}>
          ¿Aún no tienes cupo? <Link href="/registro">Regístrate aquí</Link>.
        </p>
      </section>
    </main>
  );
}
