// HU-P02 — Autenticación por magic link (Supabase Auth).
// TODO: formulario de correo → supabase.auth.signInWithOtp() con redirección
// a NEXT_PUBLIC_APP_URL (arquitectura, sección (b)).
export default function PaginaLogin() {
  return (
    <main>
      <h1>Iniciar sesión</h1>
      <p>
        El acceso será por enlace mágico enviado a tu correo (sin contraseña).
        Pendiente de implementación (HU-P02).
      </p>
    </main>
  );
}
