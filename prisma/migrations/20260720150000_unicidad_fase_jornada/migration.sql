-- Un solo partido por fecha/jornada de cada fase: acota el fixture de la
-- polla a 19 + 6 + 2 = 27 registros e impide duplicados incluso por acceso
-- directo a la base de datos (cierre del hallazgo de integridad de la
-- bitácora de mejoras, 2026-07-20).

-- DropIndex
DROP INDEX "partido_fase_jornada_idx";

-- CreateIndex
CREATE UNIQUE INDEX "partido_fase_jornada_key" ON "partido"("fase", "jornada");
