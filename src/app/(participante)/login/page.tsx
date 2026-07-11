import Link from "next/link";
import { FormularioLogin } from "@/components/auth/formulario-login";
import { modoLocalActivo } from "@/lib/auth/modo-local";
import { supabaseConfigurado } from "@/lib/supabase/server";

// HU-P02 - Inicio de sesion por magic link.
export default function PaginaLogin() {
  return (
    <main>
      <header className="page-header">
        <p className="eyebrow">Acceso seguro</p>
        <h1>Iniciar sesion</h1>
        <p>
          Ingresa el correo registrado y recibe un enlace de acceso de un solo
          uso. No necesitas administrar contrasenas.
        </p>
      </header>
      <section className="panel">
        <FormularioLogin
          supabaseConfigurado={supabaseConfigurado()}
          modoLocal={modoLocalActivo()}
        />
        <p>
          Aun no tienes cupo? <Link href="/registro">Registrate aqui</Link>.
        </p>
      </section>
    </main>
  );
}
