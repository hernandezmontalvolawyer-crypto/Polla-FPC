// Rutas públicas: no requieren sesión.
export default function LayoutPublico({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <>{children}</>;
}
