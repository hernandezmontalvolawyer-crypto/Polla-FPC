// Grupo de rutas del participante (arquitectura, sección (c)).
// TODO: aplicar requireParticipante() de src/lib/auth/guards.ts a las rutas
// autenticadas (prediccion-inicial, partidos, mi-historial). /login y /registro
// viven en este grupo pero deben permanecer accesibles sin sesión, por lo que
// el guard se aplicará por página (o moviendo login/registro de grupo) cuando
// se implementen los formularios.
export default function LayoutParticipante({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
