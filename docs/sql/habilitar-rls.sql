-- Row Level Security — ejecutar en Supabase (SQL Editor) ANTES de publicar.
--
-- Por qué: Supabase expone una API REST (PostgREST) sobre el esquema public
-- usando la anon key, que es pública por diseño. Sin RLS, cualquiera con esa
-- key podría leer/escribir las tablas. Esta aplicación accede a los datos
-- exclusivamente vía Prisma (rol postgres, que omite RLS), así que habilitar
-- RLS sin políticas = denegar todo por la API pública sin afectar la app.
--
-- Si en el futuro se quiere leer datos con la anon key desde el cliente,
-- se agregarán políticas explícitas por tabla.
--
-- Verificación de cobertura (Eslabón 1, 2026-07-20): se comparó cada
-- @@map(...) de prisma/schema.prisma (16 tablas) contra esta lista. Las 16
-- ya estaban cubiertas; no faltaba ninguna. Repetir esta comparación si se
-- agregan modelos nuevos al esquema.

ALTER TABLE public.rol                    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuario                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipo                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jugador                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partido                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediccion_inicial     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediccion_clasificado ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prediccion_partido     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resultado_oficial      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resultado_goleador     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.puntaje                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pago                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fondo_premios          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bitacora_auditoria     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resultado_torneo       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clasificado_oficial    ENABLE ROW LEVEL SECURITY;
