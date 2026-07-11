// Promoción de administradores (HU-A01, defensa en profundidad): asigna el
// rol `administrador` en la tabla `usuario` a cada correo de ADMIN_EMAILS.
// Sustituye la edición manual del rol en el editor de tablas descrita en el
// README. La pertenencia a ADMIN_EMAILS sigue siendo requisito en runtime
// (guard requireAdmin), así que ejecutar esto NO basta para dar acceso admin
// a un correo fuera de esa lista.
//
// Ejecutar: npm run admin:promover
import { prisma } from "@/lib/db/prisma";

async function main() {
  const correos = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);

  if (correos.length === 0) {
    console.error(
      "ADMIN_EMAILS está vacío: define la lista de correos administradores en .env."
    );
    process.exit(1);
  }

  for (const correo of correos) {
    const usuario = await prisma.usuario.upsert({
      where: { correo },
      update: {
        rol: {
          connectOrCreate: {
            where: { nombre: "administrador" },
            create: { nombre: "administrador" },
          },
        },
      },
      create: {
        nombre_completo: "Administrador",
        correo,
        // El administrador no ocupa cupo de participante (el conteo D.3
        // filtra por rol participante) ni requiere validación de pago.
        estado_pago: "validado",
        activo: true,
        rol: {
          connectOrCreate: {
            where: { nombre: "administrador" },
            create: { nombre: "administrador" },
          },
        },
      },
    });
    console.log(
      `  ✔ ${correo} → rol administrador (usuario id ${usuario.id})`
    );
  }

  console.log(`\n${correos.length} administrador(es) al día.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
