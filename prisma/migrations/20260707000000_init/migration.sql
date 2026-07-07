-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "NombreRol" AS ENUM ('participante', 'administrador');

-- CreateEnum
CREATE TYPE "EstadoPago" AS ENUM ('pendiente', 'validado', 'rechazado');

-- CreateEnum
CREATE TYPE "Fase" AS ENUM ('fase_1', 'fase_2', 'fase_3');

-- CreateEnum
CREATE TYPE "Grupo" AS ENUM ('A', 'B');

-- CreateEnum
CREATE TYPE "EstadoPartido" AS ENUM ('programado', 'predicciones_abiertas', 'predicciones_cerradas', 'resultado_pendiente', 'resultado_cargado', 'puntaje_calculado');

-- CreateEnum
CREATE TYPE "EstadoPrediccionInicial" AS ENUM ('no_enviada', 'enviada', 'cerrada_sin_envio');

-- CreateEnum
CREATE TYPE "EstadoPrediccionPartido" AS ENUM ('enviada', 'cerrada_sin_envio');

-- CreateEnum
CREATE TYPE "CategoriaPuntaje" AS ENUM ('campeon', 'finalistas', 'clasificados_cuadrangulares', 'resultado_exacto', 'ganador_partido', 'goleador');

-- CreateTable
CREATE TABLE "rol" (
    "id" SERIAL NOT NULL,
    "nombre" "NombreRol" NOT NULL,

    CONSTRAINT "rol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuario" (
    "id" SERIAL NOT NULL,
    "auth_user_id" UUID,
    "nombre_completo" TEXT NOT NULL,
    "documento_identidad" TEXT,
    "correo" TEXT NOT NULL,
    "telefono" TEXT,
    "rol_id" INTEGER NOT NULL,
    "fecha_registro" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "estado_pago" "EstadoPago" NOT NULL DEFAULT 'pendiente',
    "cupo_autorizado_extra" BOOLEAN NOT NULL DEFAULT false,
    "activo" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "equipo" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "escudo_url" TEXT,

    CONSTRAINT "equipo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jugador" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "equipo_id" INTEGER NOT NULL,

    CONSTRAINT "jugador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "partido" (
    "id" SERIAL NOT NULL,
    "fase" "Fase" NOT NULL,
    "jornada" INTEGER NOT NULL,
    "grupo" "Grupo",
    "equipo_local_id" INTEGER NOT NULL,
    "equipo_visitante_id" INTEGER NOT NULL,
    "fecha_hora_partido" TIMESTAMP(3) NOT NULL,
    "estado" "EstadoPartido" NOT NULL DEFAULT 'programado',
    "hora_cierre_predicciones" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "partido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prediccion_inicial" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "campeon_equipo_id" INTEGER,
    "finalista_1_equipo_id" INTEGER,
    "finalista_2_equipo_id" INTEGER,
    "timestamp_envio" TIMESTAMP(3),
    "estado" "EstadoPrediccionInicial" NOT NULL DEFAULT 'no_enviada',

    CONSTRAINT "prediccion_inicial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prediccion_clasificado" (
    "id" SERIAL NOT NULL,
    "prediccion_inicial_id" INTEGER NOT NULL,
    "equipo_id" INTEGER NOT NULL,

    CONSTRAINT "prediccion_clasificado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "prediccion_partido" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "partido_id" INTEGER NOT NULL,
    "goles_local_predicho" INTEGER NOT NULL,
    "goles_visitante_predicho" INTEGER NOT NULL,
    "jugador_goleador_predicho_id" INTEGER,
    "timestamp_envio" TIMESTAMP(3) NOT NULL,
    "estado" "EstadoPrediccionPartido" NOT NULL DEFAULT 'enviada',

    CONSTRAINT "prediccion_partido_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resultado_oficial" (
    "id" SERIAL NOT NULL,
    "partido_id" INTEGER NOT NULL,
    "goles_local_real" INTEGER NOT NULL,
    "goles_visitante_real" INTEGER NOT NULL,
    "equipo_ganador_id" INTEGER,
    "ingresado_por_usuario_id" INTEGER NOT NULL,
    "timestamp_ingreso" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "resultado_oficial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resultado_goleador" (
    "id" SERIAL NOT NULL,
    "resultado_oficial_id" INTEGER NOT NULL,
    "jugador_id" INTEGER,
    "es_autogol" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "resultado_goleador_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "puntaje" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "categoria" "CategoriaPuntaje" NOT NULL,
    "partido_id" INTEGER,
    "puntos_obtenidos" INTEGER NOT NULL,
    "timestamp_calculo" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "puntaje_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pago" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL DEFAULT 50000,
    "fecha_pago" TIMESTAMP(3),
    "medio_pago" TEXT,
    "comprobante_url" TEXT,
    "estado" "EstadoPago" NOT NULL DEFAULT 'pendiente',
    "validado_por_usuario_id" INTEGER,
    "fecha_validacion" TIMESTAMP(3),

    CONSTRAINT "pago_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fondo_premios" (
    "id" SERIAL NOT NULL,
    "total_recaudado" DECIMAL(14,2) NOT NULL,
    "monto_fondo_premios" DECIMAL(14,2) NOT NULL,
    "monto_administracion" DECIMAL(14,2) NOT NULL,
    "monto_primer_puesto" DECIMAL(14,2) NOT NULL,
    "monto_segundo_puesto" DECIMAL(14,2) NOT NULL,
    "monto_tercer_puesto" DECIMAL(14,2) NOT NULL,
    "fecha_calculo" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fondo_premios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bitacora_auditoria" (
    "id" SERIAL NOT NULL,
    "usuario_admin_id" INTEGER NOT NULL,
    "accion" TEXT NOT NULL,
    "entidad_afectada" TEXT NOT NULL,
    "entidad_id" INTEGER NOT NULL,
    "valor_anterior" JSONB,
    "valor_nuevo" JSONB,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bitacora_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "rol_nombre_key" ON "rol"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_auth_user_id_key" ON "usuario"("auth_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "usuario_correo_key" ON "usuario"("correo");

-- CreateIndex
CREATE INDEX "usuario_rol_id_idx" ON "usuario"("rol_id");

-- CreateIndex
CREATE UNIQUE INDEX "equipo_nombre_key" ON "equipo"("nombre");

-- CreateIndex
CREATE INDEX "jugador_equipo_id_idx" ON "jugador"("equipo_id");

-- CreateIndex
CREATE INDEX "partido_equipo_local_id_idx" ON "partido"("equipo_local_id");

-- CreateIndex
CREATE INDEX "partido_equipo_visitante_id_idx" ON "partido"("equipo_visitante_id");

-- CreateIndex
CREATE INDEX "partido_fase_jornada_idx" ON "partido"("fase", "jornada");

-- CreateIndex
CREATE UNIQUE INDEX "prediccion_inicial_usuario_id_key" ON "prediccion_inicial"("usuario_id");

-- CreateIndex
CREATE INDEX "prediccion_clasificado_equipo_id_idx" ON "prediccion_clasificado"("equipo_id");

-- CreateIndex
CREATE UNIQUE INDEX "prediccion_clasificado_prediccion_inicial_id_equipo_id_key" ON "prediccion_clasificado"("prediccion_inicial_id", "equipo_id");

-- CreateIndex
CREATE INDEX "prediccion_partido_partido_id_idx" ON "prediccion_partido"("partido_id");

-- CreateIndex
CREATE INDEX "prediccion_partido_jugador_goleador_predicho_id_idx" ON "prediccion_partido"("jugador_goleador_predicho_id");

-- CreateIndex
CREATE UNIQUE INDEX "prediccion_partido_usuario_id_partido_id_key" ON "prediccion_partido"("usuario_id", "partido_id");

-- CreateIndex
CREATE UNIQUE INDEX "resultado_oficial_partido_id_key" ON "resultado_oficial"("partido_id");

-- CreateIndex
CREATE INDEX "resultado_oficial_equipo_ganador_id_idx" ON "resultado_oficial"("equipo_ganador_id");

-- CreateIndex
CREATE INDEX "resultado_oficial_ingresado_por_usuario_id_idx" ON "resultado_oficial"("ingresado_por_usuario_id");

-- CreateIndex
CREATE INDEX "resultado_goleador_resultado_oficial_id_idx" ON "resultado_goleador"("resultado_oficial_id");

-- CreateIndex
CREATE INDEX "resultado_goleador_jugador_id_idx" ON "resultado_goleador"("jugador_id");

-- CreateIndex
CREATE INDEX "puntaje_usuario_id_idx" ON "puntaje"("usuario_id");

-- CreateIndex
CREATE INDEX "puntaje_partido_id_idx" ON "puntaje"("partido_id");

-- CreateIndex
CREATE INDEX "pago_usuario_id_idx" ON "pago"("usuario_id");

-- CreateIndex
CREATE INDEX "pago_validado_por_usuario_id_idx" ON "pago"("validado_por_usuario_id");

-- CreateIndex
CREATE INDEX "bitacora_auditoria_usuario_admin_id_idx" ON "bitacora_auditoria"("usuario_admin_id");

-- CreateIndex
CREATE INDEX "bitacora_auditoria_entidad_afectada_entidad_id_idx" ON "bitacora_auditoria"("entidad_afectada", "entidad_id");

-- AddForeignKey
ALTER TABLE "usuario" ADD CONSTRAINT "usuario_rol_id_fkey" FOREIGN KEY ("rol_id") REFERENCES "rol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jugador" ADD CONSTRAINT "jugador_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partido" ADD CONSTRAINT "partido_equipo_local_id_fkey" FOREIGN KEY ("equipo_local_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "partido" ADD CONSTRAINT "partido_equipo_visitante_id_fkey" FOREIGN KEY ("equipo_visitante_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_inicial" ADD CONSTRAINT "prediccion_inicial_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_inicial" ADD CONSTRAINT "prediccion_inicial_campeon_equipo_id_fkey" FOREIGN KEY ("campeon_equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_inicial" ADD CONSTRAINT "prediccion_inicial_finalista_1_equipo_id_fkey" FOREIGN KEY ("finalista_1_equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_inicial" ADD CONSTRAINT "prediccion_inicial_finalista_2_equipo_id_fkey" FOREIGN KEY ("finalista_2_equipo_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_clasificado" ADD CONSTRAINT "prediccion_clasificado_prediccion_inicial_id_fkey" FOREIGN KEY ("prediccion_inicial_id") REFERENCES "prediccion_inicial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_clasificado" ADD CONSTRAINT "prediccion_clasificado_equipo_id_fkey" FOREIGN KEY ("equipo_id") REFERENCES "equipo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_partido" ADD CONSTRAINT "prediccion_partido_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_partido" ADD CONSTRAINT "prediccion_partido_partido_id_fkey" FOREIGN KEY ("partido_id") REFERENCES "partido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prediccion_partido" ADD CONSTRAINT "prediccion_partido_jugador_goleador_predicho_id_fkey" FOREIGN KEY ("jugador_goleador_predicho_id") REFERENCES "jugador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_oficial" ADD CONSTRAINT "resultado_oficial_partido_id_fkey" FOREIGN KEY ("partido_id") REFERENCES "partido"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_oficial" ADD CONSTRAINT "resultado_oficial_equipo_ganador_id_fkey" FOREIGN KEY ("equipo_ganador_id") REFERENCES "equipo"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_oficial" ADD CONSTRAINT "resultado_oficial_ingresado_por_usuario_id_fkey" FOREIGN KEY ("ingresado_por_usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_goleador" ADD CONSTRAINT "resultado_goleador_resultado_oficial_id_fkey" FOREIGN KEY ("resultado_oficial_id") REFERENCES "resultado_oficial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resultado_goleador" ADD CONSTRAINT "resultado_goleador_jugador_id_fkey" FOREIGN KEY ("jugador_id") REFERENCES "jugador"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "puntaje" ADD CONSTRAINT "puntaje_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "puntaje" ADD CONSTRAINT "puntaje_partido_id_fkey" FOREIGN KEY ("partido_id") REFERENCES "partido"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pago" ADD CONSTRAINT "pago_validado_por_usuario_id_fkey" FOREIGN KEY ("validado_por_usuario_id") REFERENCES "usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bitacora_auditoria" ADD CONSTRAINT "bitacora_auditoria_usuario_admin_id_fkey" FOREIGN KEY ("usuario_admin_id") REFERENCES "usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

