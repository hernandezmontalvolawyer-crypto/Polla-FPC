import { requireAdmin } from "@/lib/auth/guards";

// El guard consulta sesión y base de datos en cada petición.
export const dynamic = "force-dynamic";

// HU-A01 — Panel exclusivo de administración. La autorización se valida en el
// servidor (rol en BD + ADMIN_EMAILS), nunca solo en el frontend.
export default async function LayoutAdmin({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  await requireAdmin();
  return <section>{children}</section>;
}
