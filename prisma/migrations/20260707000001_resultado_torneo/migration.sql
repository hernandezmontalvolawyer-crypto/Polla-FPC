-- CreateTable
CREATE TABLE "resultado_torneo" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "campeon_equipo_id" INTEGER,
    "finalista_1_equipo_id" INTEGER,
    "finalista_2_equipo_id" INTEGER,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resultado_torneo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clasificado_oficial" (
    "id" SERIAL NOT NULL,
    "equipo_id" INTEGER NOT NULL,

    CONSTRAINT "clasificado_oficial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clasificado_oficial_equipo_id_key" ON "clasificado_oficial"("equipo_id");

-- AddForeignKey
ALTER TABLE "resultado_torneo" ADD CONSTRAINT "resultado_torneo_campeon_equipo_id_fkey" FOREIGN KEY ("campeon_equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_torneo" ADD CONSTRAINT "resultado_torneo_finalista_1_equipo_id_fkey" FOREIGN KEY ("finalista_1_equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_torneo" ADD CONSTRAINT "resultado_torneo_finalista_2_equipo_id_fkey" FOREIGN KEY ("finalista_2_equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clasificado_oficial" ADD CONSTRAINT "clasificado_oficial_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

