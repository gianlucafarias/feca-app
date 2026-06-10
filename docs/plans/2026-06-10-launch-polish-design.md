# Diseño: Pulido de FECA para salida a producción

**Fecha:** 2026-06-10
**Estado:** Aprobado

## Contexto y diagnóstico

FECA tiene una identidad visual fuerte y original (crema editorial `#fcf9f6` + serif
Newsreader + acento pizarra, tab bar flotante con blur, pastels semánticos) que conecta
bien con el público objetivo de 18-35 años. El veredicto de la auditoría es: **atractiva,
no básica**, pero con desniveles que delatan que está "en obra":

1. Headers inconsistentes: 6+ pantallas stack inventan su propio header en vez de usar
   `StackScreenHeader` (`group/[id]`, `diary/[id]`, `diary/new`, `user/[id]`, `visit/new`).
2. `group/[id]` (~2100 líneas) y `diary/[id]` son monolitos densos sin la respiración
   editorial del resto.
3. Colores fugados del theme: azul Material `#3b5bdb` en `plan-hero-card.tsx`, gris
   `#4d535e` en publicar/chips, verdes menta hardcodeados, danger sin token.
4. Copy desparejo: voseo mezclado con neutro, errores de tilde ("empezo").
5. El paso final del onboarding (primera reseña) rompe el `OnboardingShell`; la pantalla
   de sugerencias de seguir está programada pero desconectada del flujo.
6. "Descubrir con match" (swipe) está en beta: feedback solo local y header nativo que
   rompe el estilo.

## Decisiones tomadas

- **Prioridad:** salir a producción pronto; pulir y corregir inconsistencias, no rediseñar.
- **Alcance:** todas las pantallas de consumo, incluyendo planes y guías a fondo.
  El panel admin queda fuera.
- **Swipe:** se oculta del home para el lanzamiento; el código queda para madurarlo después.
- **Copy:** español neutro informal (tú), corrigiendo voseo y ortografía.
- **Follow suggestions:** se reintegra como paso final del onboarding.
- **Enfoque elegido:** consolidar primero el sistema (componentes/tokens compartidos) y
  luego barrer pantalla por pantalla. Cada inconsistencia se arregla una sola vez.

## Fase 1 — Consolidación del sistema

### 1.1 Tokens de color (`theme/feca.ts`)

- Nuevo token semántico `danger` (reemplaza `#B3261E` en `profile/edit.tsx`).
- Token para acento fuerte de chips/publicar (reemplaza `#4d535e` en
  `write-review-editorial.tsx` y `explore-quick-chip.tsx`); evaluar reutilizar `primaryDim`.
- Eliminar azul `#3b5bdb` del badge de `plan-hero-card.tsx`; usar paleta pizarra/pastel.
- Migrar verdes menta hardcodeados (`#d4ede3`, `#d8ece1`) a tokens junto a `openStatus`.
- Pastels fijos de `editorial-carousel-card.tsx`: mover a `surfaces` o documentar como
  intencionales.

### 1.2 Headers unificados

`StackScreenHeader` pasa a ser el header obligatorio de toda pantalla stack/modal.
Variantes nuevas necesarias:

- Modo dual back/close (para `diary/new`).
- Slot de acciones múltiples (para `user/[id]`).
- Modo transparente/flotante sobre hero (para `place/[id]`).

Pantallas a migrar: `user/[id]`, `diary/new`, `diary/[id]`, `group/[id]`, `visit/new`.

### 1.3 Controles segmentados y chips

- Tabs custom de `explore.tsx` (Actividad/Lugares) → `SegmentedControl`.
- Chips de filtro de `saved.tsx` → componente de chip canónico (decidir entre
  `ExploreQuickChip` y `Chip`).
- `chip.tsx` adopta tokens (eliminar `#f3f1ee` y rgba sueltos).

## Fase 2 — Barrido de pantallas de consumo + onboarding

### 2.1 Planes y guías (prioridad alta)

- `group/[id]`: reorganizar con patrones existentes — secciones sobre `SurfaceCard`,
  modales crudos → sheets al estilo `AddToPlanSheet`, header unificado, espaciados del
  theme. Extraer subcomponentes a `components/groups/` para romper el monolito.
- `diary/[id]`: header unificado, modal "agregar parada" → sheet, espaciados `lg`/`xl`
  como en home.
- `plan-hero-card.tsx`: adopta la paleta del theme.

### 2.2 Resto del camino de consumo

- `visit/new` y `diary/new`: adoptan `StackScreenHeader` con las variantes nuevas.
- `user/[id]`: header unificado.
- `place/[id]`: migrar back flotante a la variante transparente del header.
- `saved.tsx` y `explore.tsx`: adoptan los controles canónicos de la Fase 1.

### 2.3 Onboarding

- `onboarding-first-review`: envolver en `OnboardingShell`.
- `onboarding-follow-suggestions`: reintegrar como paso final (después de la primera
  reseña, antes de tabs), alinear a `OnboardingShell`, con opción "Saltar" visible.
- Actualizar contador de progreso de 5 a 6 pasos en `lib/auth/onboarding-navigation.ts`.

## Fase 3 — Copy, beta y checklist de salida

### 3.1 Copy neutro

- Voseo → tuteo en toda la UI ("Tenés" → "Tienes", "Agregá" → "Agrega").
- Corrección de tildes y ortografía ("empezo" → "empezó").
- Tono: informal, cercano, editorial, neutro.

### 3.2 Ocultar swipe

- Quitar la card CTA `matchCard` del home (`app/(tabs)/index.tsx`). La ruta
  `discover-swipe` y componentes quedan sin entrada visible.

### 3.3 Checklist de producción

- QA visual pantalla por pantalla contra `DESIGN.md`: sin hex fuera de tokens
  (verificable con grep en `app/` y `components/`), headers unificados, espaciados del
  theme.
- Estados vacíos y de carga en todas las listas.
- Safe areas y clearance del tab bar flotante en pantallas con scroll.
- TypeScript y linter en verde.

## Fuera de alcance

- Rediseño conceptual de planes/guías (solo nivelación visual).
- Panel admin (`app/admin/curations.tsx`).
- Persistencia backend del feedback de swipe.
- Dark mode.
