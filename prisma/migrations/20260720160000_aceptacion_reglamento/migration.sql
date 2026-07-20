-- Aceptación explícita del reglamento y del aviso de tratamiento de datos
-- por usuario (Eslabón 2 de la bitácora de mejoras, HU-P01). Nulas para
-- cuentas creadas antes de esta exigencia: no hay versión que atribuirles
-- retroactivamente.
--
-- NO APLICADA a ninguna base de datos todavía — declarada en el PLAN,
-- pendiente de autorización expresa antes de `prisma migrate deploy` /
-- `prisma migrate dev`. Ver docs/bitacora-mejoras.md, "Eslabón 2".

-- AlterTable
ALTER TABLE "usuario" ADD COLUMN "reglamento_version_aceptada" TEXT,
ADD COLUMN "aviso_datos_version_aceptada" TEXT,
ADD COLUMN "terminos_aceptados_en" TIMESTAMP(3);
