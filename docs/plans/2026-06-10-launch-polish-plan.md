# Plan de implementación: Pulido de FECA para producción

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Nivelar todas las pantallas de consumo de FECA al estándar visual del home/onboarding para salir a producción: tokens cerrados, headers unificados, copy neutro y features beta ocultas.

**Architecture:** Primero se consolida el sistema (tokens en `theme/feca.ts`, variantes de `StackScreenHeader`, controles canónicos), luego se barren las pantallas adoptando esos componentes, y al final copy + QA. Cada inconsistencia se arregla una sola vez en el componente compartido.

**Tech Stack:** Expo / React Native, Expo Router, StyleSheet + tokens (`theme/feca.ts`), Reanimated, expo-blur/linear-gradient. No hay suite de tests: la verificación es `npx tsc --noEmit` + `npm run lint` + QA visual en simulador.

**Documento de diseño:** `docs/plans/2026-06-10-launch-polish-design.md`

**Regla general:** antes de modificar una pantalla que no esté citada con código en este plan, leerla completa primero. Cada task termina en commit.

---

## Fase 1 — Consolidación del sistema

### Task 1: Nuevos tokens en `theme/feca.ts`

**Files:**
- Modify: `theme/feca.ts`

- [ ] **Step 1: Agregar tokens de color faltantes**

En el objeto `colors` de `fecaTheme` (después de `openStatusOnDark`), agregar:

```ts
    /** Acciones destructivas (cerrar sesión, eliminar). */
    danger: "#B3261E",
    /** Borde sutil de inputs/chips idle (reemplaza rgba sueltos 0.14). */
    outlineSoft: hexToRgba("#323330", 0.14),
    /** Borde de marcas/checkbox sin seleccionar (reemplaza rgba 0.24). */
    outlineMark: hexToRgba("#323330", 0.24),
```

En el objeto `surfaces`, agregar:

```ts
    /** Fondo menta para estados “abierto ahora” (reemplaza #d4ede3/#d8ece1). */
    openStatusSoft: "#d4ede3",
```

Decisión tomada: el carbón suelto `#4d535e` (chip strong / botón publicar) se reemplaza
por `colors.primaryDim` (`#464B55`), no se crea token nuevo.

- [ ] **Step 2: Verificar tipos**

Run: `npx tsc --noEmit`
Expected: sin errores.

- [ ] **Step 3: Commit**

```bash
git add theme/feca.ts
git commit -m "feat(theme): tokens danger, outlineSoft/Mark y openStatusSoft"
```

---

### Task 2: Migrar colores sueltos a tokens

**Files:**
- Modify: `components/ui/chip.tsx`
- Modify: `components/explore/explore-quick-chip.tsx`
- Modify: `components/visit/write-review-editorial.tsx`
- Modify: `components/cards/plan-hero-card.tsx`
- Modify: `app/profile/edit.tsx`
- Modify: cualquier archivo con `#d4ede3` / `#d8ece1` (buscar con grep)

- [ ] **Step 1: `chip.tsx` — bordes y selected a tokens**

```ts
  idle: {
    backgroundColor: fecaTheme.colors.surfaceBright,
    borderColor: fecaTheme.colors.outlineSoft,
    borderWidth: 1,
  },
  selected: {
    backgroundColor: fecaTheme.surfaces.low,
    borderColor: fecaTheme.colors.secondaryDim,
    borderWidth: 1.5,
  },
  mark: {
    alignItems: "center",
    borderColor: fecaTheme.colors.outlineMark,
    borderRadius: fecaTheme.radii.pill,
    borderWidth: 1.5,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
```

(`#f3f1ee` → `surfaces.low` `#f6f3f0`, diferencia imperceptible y queda tokenizado.)

- [ ] **Step 2: `explore-quick-chip.tsx` — strong a primaryDim**

```ts
  strongSelected: {
    backgroundColor: fecaTheme.colors.primaryDim,
  },
```

- [ ] **Step 3: `write-review-editorial.tsx` — botón publicar**

Buscar `#4d535e` en el archivo y reemplazar por `fecaTheme.colors.primaryDim`.

- [ ] **Step 4: `plan-hero-card.tsx` — eliminar azul Material**

```ts
  overflowBadge: {
    alignItems: "center",
    backgroundColor: fecaTheme.colors.primaryFixed,
    borderColor: fecaTheme.surfaces.lowest,
    borderRadius: fecaTheme.radii.md,
    borderWidth: 2,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  overflowText: {
    color: fecaTheme.colors.onPrimaryFixed,
    fontFamily: "PlusJakartaSans_600SemiBold",
    fontSize: 12,
  },
```

- [ ] **Step 5: `app/profile/edit.tsx` — danger a token**

Buscar `#B3261E` y reemplazar por `fecaTheme.colors.danger`.

- [ ] **Step 6: Verdes menta**

Run: `rg -l "#d4ede3|#d8ece1" app components`
En cada resultado, reemplazar por `fecaTheme.surfaces.openStatusSoft`.

- [ ] **Step 7: Verificar que no quedan los hex viejos**

Run: `rg "#4d535e|#3b5bdb|#B3261E|#d4ede3|#d8ece1|#f3f1ee" app components`
Expected: sin resultados (salvo `theme/feca.ts` para los valores canónicos).

- [ ] **Step 8: Typecheck + lint + commit**

```bash
npx tsc --noEmit && npm run lint
git add components app/profile/edit.tsx
git commit -m "refactor(theme): migrar colores hardcodeados a tokens"
```

---

### Task 3: Variantes de `StackScreenHeader`

**Files:**
- Modify: `components/ui/stack-screen-header.tsx`

El header actual solo soporta back + título + slot derecho. Se agregan tres capacidades
que hoy obligan a headers ad-hoc.

- [ ] **Step 1: Extender props y render**

Reemplazar el tipo de props y la lógica del botón por:

```ts
type StackScreenHeaderProps = {
  title: string;
  onPressBack?: () => void;
  /** Contenido a la derecha (p. ej. contador). Debe caber en ~40px o el título se trunca. */
  right?: ReactNode;
  /** `center`: título centrado. `leading`: título a la izquierda. */
  titleAlignment?: "center" | "leading";
  /** Ícono del botón izquierdo: chevron (push) o close (modal). */
  leadingIcon?: "back" | "close";
  /** `transparent`: sin fondo en el botón, para headers sobre hero/foto. */
  variant?: "default" | "transparent";
};
```

En el componente:

```ts
export function StackScreenHeader({
  title,
  onPressBack = () => router.back(),
  right,
  titleAlignment = "center",
  leadingIcon = "back",
  variant = "default",
}: StackScreenHeaderProps) {
  const insets = useSafeAreaInsets();

  const back = (
    <Pressable
      accessibilityLabel={leadingIcon === "close" ? "Cerrar" : "Volver"}
      accessibilityRole="button"
      hitSlop={12}
      onPress={onPressBack}
      style={[styles.backBtn, variant === "transparent" && styles.backBtnGlass]}
    >
      <Ionicons
        color={fecaTheme.colors.onSurface}
        name={leadingIcon === "close" ? "close" : "chevron-back"}
        size={22}
      />
    </Pressable>
  );
  // ... resto igual
}
```

Y en styles, agregar:

```ts
  backBtnGlass: {
    backgroundColor: fecaTheme.colors.glassMedium,
  },
```

Para acciones múltiples a la derecha (`user/[id]`) no hace falta prop nueva: `right`
ya acepta `ReactNode`; se pasa un `<View style={{ flexDirection: "row", gap: 8 }}>`.

- [ ] **Step 2: Typecheck + commit**

```bash
npx tsc --noEmit
git add components/ui/stack-screen-header.tsx
git commit -m "feat(ui): variantes close y transparent en StackScreenHeader"
```

---

### Task 4: Controles canónicos en Explorar y Guardados

**Files:**
- Modify: `app/(tabs)/explore.tsx` (tabs custom Actividad/Lugares → `SegmentedControl`)
- Modify: `app/saved.tsx` (chips de filtro → `ExploreQuickChip`)

- [ ] **Step 1: Leer `app/(tabs)/explore.tsx` y localizar las tabs custom**

Identificar el bloque que renderiza los toggles "Actividad" / "Lugares" con estilos
propios.

- [ ] **Step 2: Reemplazar por `SegmentedControl`**

Importar el componente existente (`components/ui/segmented-control.tsx`), leerlo primero
para respetar su API (la usa `app/search.tsx` — usar ese archivo como referencia de uso).
Eliminar los estilos custom que queden huérfanos.

- [ ] **Step 3: Leer `app/saved.tsx` y migrar los chips de filtro**

Reemplazar las filas de chips con Ionicons propias por `ExploreQuickChip`
(`components/explore/explore-quick-chip.tsx`), que ya soporta `icon`, `selected` y
`tone`. `ExploreQuickChip` queda como el chip canónico de filtros; `Chip` queda solo
para selección en formularios (toggle con checkbox).

- [ ] **Step 4: Verificación visual + commit**

Probar en simulador ambas pantallas (filtros responden, estados seleccionados visibles).

```bash
npx tsc --noEmit && npm run lint
git add app/(tabs)/explore.tsx app/saved.tsx
git commit -m "refactor(ui): SegmentedControl y ExploreQuickChip canónicos en explorar/guardados"
```

---

## Fase 2 — Barrido de pantallas

### Task 5: Headers unificados en pantallas simples

**Files:**
- Modify: `app/user/[id].tsx` (topBar custom → `StackScreenHeader` con `right` de acciones)
- Modify: `app/diary/new.tsx` (topBar dual back/close → `StackScreenHeader` con `leadingIcon`)
- Modify: `app/visit/new.tsx` (header inline → `StackScreenHeader leadingIcon="close"`)

- [ ] **Step 1: `user/[id].tsx`**

Leer el archivo, localizar el topBar custom y reemplazarlo por:

```tsx
<StackScreenHeader
  title={profile?.displayName ?? "Perfil"}
  right={/* acciones existentes (compartir/seguir) en una fila con gap 8 */}
/>
```

Conservar exactamente los handlers existentes. Borrar estilos del topBar viejo.

- [ ] **Step 2: `diary/new.tsx`**

El modal usa back y close a la vez. Decisión: como es modal (`presentation`), queda solo
close: `<StackScreenHeader title="Nueva guía" leadingIcon="close" />`. Si el wizard
interno tiene pasos, el retroceso entre pasos se mantiene con el control interno que ya
exista, no en el header.

- [ ] **Step 3: `visit/new.tsx`**

Mismo criterio que diary/new: `leadingIcon="close"`. El wizard interno
(búsqueda → detalles → éxito) mantiene su navegación propia.

- [ ] **Step 4: Verificación + commit**

Probar las tres pantallas en simulador (abrir, volver, completar flujo).

```bash
npx tsc --noEmit && npm run lint
git add app/user app/diary/new.tsx app/visit/new.tsx
git commit -m "refactor(ui): StackScreenHeader unificado en perfil ajeno y modales de creación"
```

---

### Task 6: `place/[id]` — back flotante a variante transparent

**Files:**
- Modify: `app/place/[id].tsx`

- [ ] **Step 1: Localizar el back flotante sobre el hero**

Leer la zona del hero (foto + `LinearGradient`). Reemplazar el botón propio por
`<StackScreenHeader title="" variant="transparent" />` posicionado absoluto sobre el
hero, o —si el header completo no encaja por el layout absolute— reutilizar solo el
estilo `backBtnGlass` exportándolo. Criterio: cero estilos duplicados de botón back.

- [ ] **Step 2: Verificación + commit**

```bash
npx tsc --noEmit
git add app/place
git commit -m "refactor(ui): back de ficha de lugar usa variante transparent del header"
```

---

### Task 7: `diary/[id]` — header + sheet de paradas + respiración

**Files:**
- Modify: `app/diary/[id].tsx`
- Possibly create: `components/diary/add-stop-sheet.tsx`

- [ ] **Step 1: Leer la pantalla completa**

- [ ] **Step 2: Header**

Reemplazar el topBar custom por `StackScreenHeader` (título = nombre de la guía,
`titleAlignment="leading"`, acciones de edición en `right`).

- [ ] **Step 3: Modal "agregar parada" → sheet**

Extraer el modal crudo a `components/diary/add-stop-sheet.tsx` siguiendo el patrón
exacto de `components/ui/add-to-diary-sheet.tsx` (leerlo como referencia: scrim
`colors.scrim`, card inferior `surfaces.lowest`, radio `radii.lg` superior, handle).
La lógica de búsqueda/selección se mueve tal cual, solo cambia el contenedor.

- [ ] **Step 4: Espaciados**

Pasar márgenes/paddings numéricos sueltos a `fecaTheme.spacing` (secciones con `lg`/`xl`
como en `app/(tabs)/index.tsx`). No cambiar la estructura de la información.

- [ ] **Step 5: Verificación + commit**

Probar: abrir guía, agregar parada, editar, volver.

```bash
npx tsc --noEmit && npm run lint
git add app/diary components/diary
git commit -m "refactor(diary): header unificado, sheet de paradas y espaciados del theme"
```

---

### Task 8: `group/[id]` — romper el monolito y nivelar

**Files:**
- Modify: `app/group/[id].tsx` (~2100 líneas)
- Create: `components/groups/group-events-section.tsx`
- Create: `components/groups/group-members-section.tsx`
- Create: `components/groups/group-proposals-section.tsx`
- Create: `components/groups/propose-place-sheet.tsx` (si el modal de proponer lugar es crudo)

Es la task más grande; hacerla en sub-commits por sección.

- [ ] **Step 1: Leer la pantalla completa y mapear secciones**

Identificar bloques: header, eventos, miembros, propuestas de lugar, modales.

- [ ] **Step 2: Header unificado**

`StackScreenHeader` con título del plan (`titleAlignment="leading"`) y acciones en
`right`. Commit: `refactor(group): header unificado en detalle de plan`.

- [ ] **Step 3: Extraer sección de eventos**

Mover el JSX + estilos a `components/groups/group-events-section.tsx`, envolviendo cada
bloque visual en `SurfaceCard` (`components/ui/surface-card.tsx`). Props = datos +
callbacks que ya recibe el bloque; no cambiar lógica ni estado (quedan en la pantalla).
Commit por sección extraída.

- [ ] **Step 4: Extraer miembros y propuestas igual**

Mismo criterio. Espaciados con `fecaTheme.spacing`, tipografía con
`fecaTheme.typography`.

- [ ] **Step 5: Modales crudos → sheets**

Cada `Modal` ad-hoc se reescribe siguiendo el patrón de
`components/ui/add-to-plan-sheet.tsx` (leerlo como referencia). La lógica interna se
mueve sin cambios.

- [ ] **Step 6: Verificación + commit final**

Probar el flujo completo: ver plan, proponer lugar, confirmar evento, invitar miembro.

```bash
npx tsc --noEmit && npm run lint
git add app/group components/groups
git commit -m "refactor(group): secciones extraídas, sheets y nivelación visual"
```

---

### Task 9: Onboarding — primera reseña dentro del shell

**Files:**
- Modify: `app/(onboarding)/onboarding-first-review.tsx`

- [ ] **Step 1: Leer la pantalla y `components/onboarding/onboarding-shell.tsx`**

Hoy usa `StackScreenHeader` + `OnboardingProgressBar` por fuera del shell.

- [ ] **Step 2: Envolver en `OnboardingShell`**

Usar `app/(onboarding)/onboarding-past-places.tsx` como referencia de integración
(kicker, título, progreso). `WriteReviewEditorial` queda como contenido del shell.
Si el shell no soporta contenido con teclado/scroll propio, usar su modo `bare`
(como hace `onboarding-preferences.tsx`).

- [ ] **Step 3: Verificación + commit**

Completar el onboarding entero en simulador.

```bash
npx tsc --noEmit
git add app/(onboarding)/onboarding-first-review.tsx
git commit -m "fix(onboarding): primera reseña dentro del OnboardingShell"
```

---

### Task 10: Reintegrar sugerencias de seguir como paso final

**Files:**
- Modify: `app/(onboarding)/onboarding-follow-suggestions.tsx`
- Modify: `lib/auth/onboarding-navigation.ts`
- Modify: `lib/auth/onboarding-route.ts`
- Modify: la navegación de salida de `app/(onboarding)/onboarding-first-review.tsx`

Orden final del flujo: usuario → ciudad → preferencias → lugares → reseña → **seguir gente** → tabs.

- [ ] **Step 1: `onboarding-navigation.ts` — progreso a 6 pasos**

Reemplazar el bloque de índices por:

```ts
  let index0 = 0;
  if (p.includes("username")) {
    index0 = 0;
  } else if (p.includes("city")) {
    index0 = 1;
  } else if (p.includes("onboarding-preferences")) {
    index0 = 2;
  } else if (p.includes("onboarding-past-places")) {
    index0 = 3;
  } else if (p.includes("onboarding-first-review")) {
    index0 = 4;
  } else if (p.includes("onboarding-follow-suggestions")) {
    index0 = 5;
  }

  return { stepNumber: index0 + 1, totalSteps: 6 };
```

Y en `getPreviousOnboardingHref`, el caso follow-suggestions pasa a:

```ts
  if (p.includes("onboarding-follow-suggestions")) {
    return "/(onboarding)/onboarding-first-review";
  }
```

- [ ] **Step 2: `onboarding-route.ts` — el paso `social` apunta a la pantalla**

```ts
    case "social": {
      return "/(onboarding)/onboarding-follow-suggestions";
    }
```

Verificar en `types/auth.ts` qué valores tiene `ExtendedOnboardingStep` y en qué punto
el backend (o el cliente) avanza el step a `social`; si el step `social` se marca
después de la reseña, este cambio alcanza. Si el backend nunca emite `social`,
la salida de `onboarding-first-review` debe navegar explícitamente
(`router.replace("/(onboarding)/onboarding-follow-suggestions")` en lugar de
`router.replace("/(tabs)")`), y la pantalla de follow al terminar/saltar hace
`router.replace("/(tabs)")`. Confirmar contra `docs/backend-api-contract.md`.

- [ ] **Step 3: Alinear la pantalla al shell**

`onboarding-follow-suggestions.tsx` hoy usa `PageBackground` + `StackScreenHeader`.
Envolver en `OnboardingShell` como el resto, con botón primario "Listo" y
`TextLinkButton` "Saltar por ahora" — ambos navegan a tabs.

- [ ] **Step 4: Verificación + commit**

Onboarding completo de punta a punta: la barra debe decir "Paso 6 de 6" en la nueva
pantalla y "Saltar" debe llevar a tabs.

```bash
npx tsc --noEmit && npm run lint
git add app/(onboarding) lib/auth
git commit -m "feat(onboarding): sugerencias de seguir como paso 6 del flujo"
```

---

## Fase 3 — Copy, beta y salida

### Task 11: Copy a español neutro

**Files (lista por grep, re-verificar):** `app/(onboarding)/city.tsx`,
`app/(tabs)/explore.tsx`, `components/admin/add-curation-place-sheet.tsx`,
`components/visit/write-review-editorial.tsx`, `app/search.tsx`, `app/group/[id].tsx`,
`app/notifications.tsx`, `app/saved.tsx`, `app/(onboarding)/onboarding-first-review.tsx`,
`hooks/use-city-location-picker.ts`, `app/(onboarding)/onboarding-past-places.tsx`,
`app/diary/[id].tsx`, `components/onboarding/outing-preferences-form.tsx`,
`components/onboarding/onboarding-preferences-wizard.tsx`,
`components/ui/change-city-sheet.tsx`, `app/(tabs)/index.tsx`

- [ ] **Step 1: Listar todas las ocurrencias**

Run: `rg -n "Tenés|Tenes\b|Agregá|Probá|Elegí|Sumá|Escribí|Decidí|Contanos|Mostranos|empezo|guardá|tocá" app components hooks lib`

- [ ] **Step 2: Reemplazar voseo por tuteo, archivo por archivo**

Mapa: "Tenés"→"Tienes", "Agregá"→"Agrega", "Probá"→"Prueba", "Elegí"→"Elige",
"Sumá"→"Suma", "Escribí"→"Escribe", "Decidí"→"Decide", "Contanos"→"Cuéntanos",
"empezo"→"empezó". Revisar cada string en contexto (no sed masivo: hay falsos
positivos como "Elegí" pasado vs imperativo).

- [ ] **Step 3: Pasada de tildes/ortografía**

Leer los strings de `app/notifications.tsx` completos (reportado con varios errores).

- [ ] **Step 4: Re-grep para confirmar cero ocurrencias + commit**

```bash
git add -A app components hooks lib
git commit -m "fix(copy): español neutro informal y corrección ortográfica"
```

---

### Task 12: Ocultar "Descubrir con match"

**Files:**
- Modify: `app/(tabs)/index.tsx` (líneas ~160-181 y estilos `matchCard*` ~346-380)

- [ ] **Step 1: Quitar la card del render**

Eliminar el `<Pressable accessibilityLabel="Descubrir con match" …>` completo y los
estilos `matchCard`, `matchCardIconWrap`, `matchCardTextCol`, `matchCardTitle`,
`matchCardBody`. La ruta `app/discover-swipe.tsx` y `lib/discover/` quedan intactas
(sin entrada visible).

- [ ] **Step 2: Verificar que no quedan referencias rotas**

Run: `rg "matchCard|discover-swipe" app components` — la única referencia a
`discover-swipe` restante debe ser la propia ruta y su registro en `app/_layout.tsx`.

- [ ] **Step 3: Typecheck + commit**

```bash
npx tsc --noEmit && npm run lint
git add app/(tabs)/index.tsx
git commit -m "feat(home): ocultar modo descubrir con match para el lanzamiento"
```

---

### Task 13: QA final de producción

- [ ] **Step 1: Auditoría de hex fuera de tokens**

Run: `rg -n "#[0-9a-fA-F]{6}\b" app components --glob '!**/theme/**'`
Cada resultado debe ser intencional y documentado (p. ej. blanco/negro sobre fotos en
welcome). Migrar lo que no lo sea.

- [ ] **Step 2: Typecheck y lint en verde**

Run: `npx tsc --noEmit && npm run lint`
Expected: cero errores.

- [ ] **Step 3: QA visual guiado (simulador iOS + Android)**

Recorrido completo: onboarding (6 pasos) → home → explorar (ambas vistas) → ficha de
lugar → guardar en lista → crear plan → detalle de plan → crear guía → detalle de guía →
perfil propio → perfil ajeno → notificaciones → búsqueda → editar perfil.
Checklist por pantalla: header correcto, sin colores fuera de paleta, estados
vacíos/carga presentes, clearance del tab bar, safe areas, copy neutro.

- [ ] **Step 4: Commit final de ajustes de QA**

```bash
git add -A
git commit -m "chore: ajustes finales de QA visual pre-producción"
```
