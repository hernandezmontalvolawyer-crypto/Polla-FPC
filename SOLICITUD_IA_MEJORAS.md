# Solicitud a una IA: ideas y plan de mejoras para Polla FPC

## Contexto del proyecto

Polla FPC es una plataforma privada de pronósticos para la Liga BetPlay
Dimayor II 2026. Está construida con Next.js (App Router), React,
TypeScript, Prisma/PostgreSQL y Supabase Auth. Incluye registro, acceso por
magic link, predicciones de torneo y partidos, motor de puntuación, tabla de
posiciones, pagos, calendario y panel administrativo.

El código actual compila, pasa lint, TypeScript, 19 pruebas del motor y la
auditoría de dependencias. La prioridad es conservar esa estabilidad: no
proponer cambios grandes sin justificar claramente su valor, riesgo y costo.

## Prompt para copiar en la IA

Analiza el proyecto adjunto **Polla FPC** y propón un plan realista de
mejoras. Primero comprende la arquitectura, los flujos de usuario y las
restricciones del producto. No inventes funcionalidades ya existentes ni
asumas que hay servicios externos configurados si no aparecen en los archivos.

Prioriza estabilidad, seguridad, accesibilidad, rendimiento, experiencia de
usuario y facilidad de mantenimiento. Evita añadir dependencias salvo que el
beneficio justifique claramente su peso y complejidad.

Entrega las recomendaciones en este formato:

1. **Resumen ejecutivo**: estado percibido del producto y las tres mejores
   oportunidades.
2. **Hallazgos**: separa problemas confirmados de hipótesis que requieran
   validación.
3. **Backlog priorizado**: para cada propuesta indica prioridad (P0, P1 o
   P2), valor para usuarios, esfuerzo (bajo/medio/alto), riesgo, dependencias,
   criterio de aceptación y primer paso concreto.
4. **Quick wins**: cambios seguros que puedan hacerse en menos de un día.
5. **Plan por fases**: orden óptimo de ejecución, sin romper las funciones ya
   implementadas.
6. **Preguntas abiertas**: decisiones de negocio o infraestructura que deba
   resolver el propietario antes de implementar.

No escribas código todavía. Si recomiendas una integración, migración o cambio
de arquitectura, explica alternativas más simples y por qué descartarlas.

## Archivos que debes adjuntar a la IA

Adjunta este archivo junto con los siguientes, en este orden:

1. `README.md`
2. `package.json`
3. `prisma/schema.prisma`
4. `docs/checklist-qa.md`
5. `docs/despliegue.md`
6. `docs/manual-participante.md`
7. `docs/manual-administrador.md`
8. La carpeta `src/` completa, si la IA permite adjuntar carpetas o un ZIP.

Si la IA admite pocos archivos, adjunta como mínimo los cinco primeros y las
carpetas `src/app/`, `src/actions/` y `src/lib/`.

## Seguridad al compartir contexto

No adjuntes `.env`, credenciales de Supabase, URLs de base de datos, llaves de
API, cookies, archivos de sesión ni `node_modules/`.
