-- CreateTable
CREATE TABLE "estado_sistema" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "tabla_posiciones_revalidada_en" TIMESTAMP(3),
    "ultimo_keep_alive_en" TIMESTAMP(3),
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "estado_sistema_pkey" PRIMARY KEY ("id")
);
