// Grupo de rutas del participante (arquitectura, sección (c)).
// El guard de sesión se aplica por página vía getParticipanteActual()
// (prediccion-inicial, partidos, mi-historial): /login y /registro viven en
// este grupo y deben permanecer accesibles sin sesión.
export default function LayoutParticipante({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
