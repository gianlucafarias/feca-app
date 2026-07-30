# Curación admin de lugares — Spec UI (feca-app)

Documento para el equipo mobile. **Solo visible para usuarios con `user.isAdmin === true`** (flag en `GET /v1/me`; backend valida email en `FECA_ADMIN_EMAILS`).

**Base URL:** `EXPO_PUBLIC_API_BASE_URL`  
**Auth:** `Authorization: Bearer <access_token>`

---

## Objetivo de producto

Permitir al equipo editorial **empujar lugares** en el carrusel **Cerca** del home sin monopolizar el feed:

- Los curados viven en nuestra DB (`Place` + `PlaceCuration`), igual que los reseñados.
- El home sigue mezclando candidatos de **Google** (novedad) + **DB** (confianza).
- **Anti-repetición (backend):** máx. 2 city picks forzados, máx. 3 lugares curados en el top 7 del carrusel.

El usuario final **no ve** UI de admin. El efecto es el orden del carrusel (badge editorial = v2 opcional).

---

## Principios de diseño

| Principio | Implicación en UI |
|-----------|-------------------|
| Curación ≠ borrar lugar | **Desactivar** quita el boost; el lugar puede seguir apareciendo por Google/ranking orgánico |
| **Eliminar curación** | Borra el registro `PlaceCuration`; el `Place` sigue en FECA |
| Persistencia | Al curar, el backend hace `resolve` si hace falta → **1 llamada Google**, luego solo DB |
| Expiración | `expiresAt` pasado = misma UX que desactivado para ranking |
| No aburrir el home | No mostrar 7 picks; el backend capea slots curados |

---

## Acceso en la app

### Gate

```typescript
if (user.isAdmin === true) {
  // mostrar herramientas de curación
}
```

### Puntos de entrada (v1)

1. **Perfil de lugar** (`GET /v1/places/:googlePlaceId`) — acción “Curar lugar” / badge si ya está curado.
2. **Búsqueda / autocomplete** — en resultados, acción admin “Agregar a curación”.
3. **Lista central** — pantalla “Curación” (desde perfil admin o menú oculto): todos los lugares curados de una ciudad.

---

## Flujos UX

### A) Curar desde perfil de lugar

```mermaid
flowchart TD
  A[Admin abre lugar] --> B{Ya curado?}
  B -->|no| C[Sheet: ranking boost pick label expiracion]
  B -->|si| D[Sheet edicion o desactivar]
  C --> E[POST /v1/admin/curations]
  D --> F[PATCH /v1/admin/curations/:id]
```

1. Admin abre detalle del lugar.
2. Si no hay curación activa → botón **“Curar para recomendaciones”**.
3. Sheet con:
   - **Ranking (boost):** slider 0–100 (sugerir default 20–30; efectivo en home máx +30).
   - **City pick:** toggle — destacar en top del carrusel si está en radio (máx 2 por ciudad recomendado editorial).
   - **Badge público:** toggle `showRecommendedBadge` — muestra chip **"Recomendado por FECA"** en cards del home para todos los usuarios (máx. 2 por carrusel; requiere curación activa y no expirada).
   - **Etiqueta interna:** opcional, max 120 chars (solo admin; no se muestra al usuario final).
   - **Expira:** fecha opcional (`expiresAt` ISO) o presets (7 días / 30 días / sin expiración).
   - **Ciudad:** prefill `user.cityId`; editable si curan para otra ciudad.
4. Confirmar → `POST` con `googlePlaceId` del lugar (no hace falta `placeId` manual).

### B) Curar desde búsqueda

1. Misma sheet que (A).
2. `POST` con `googlePlaceId` tras elegir resultado de autocomplete.

### C) Lista de curaciones

Pantalla **Curación — {ciudad}**:

- Filtro por ciudad (default: ciudad del admin).
- Segmentos o filtros: **Activas** | **Inactivas** | **Expiradas**.
- Cada fila:
  - Foto, nombre, dirección.
  - Boost, badge “Pick”, estado (activa / inactiva / expirada).
  - Fecha de expiración si existe.
  - Última edición.
- Tap → pantalla de edición.

### D) Editar curación

Campos editables:

| Campo | Control | Notas |
|-------|---------|-------|
| `boostScore` | Slider 0–100 | “Ranking” en copy UI |
| `isCityPick` | Toggle | “Destacar en carrusel Cerca” |
| `label` | Texto | Nota interna editorial |
| `expiresAt` | Date picker | `null` = sin vencimiento |
| `active` | Toggle | Desactivar sin borrar |
| `cityId` | Selector ciudad | Opcional |

Acciones:

- **Guardar** → `PATCH /v1/admin/curations/:id`
- **Desactivar** → `PATCH` con `{ active: false }` — copy: *“Dejará de priorizarse en recomendaciones; puede seguir apareciendo en búsqueda y mapas.”*
- **Eliminar de curación** → `DELETE` — confirmación: *“¿Quitar de la lista curada? El lugar no se borra de FECA.”*

---

## API (contrato)

Todos los endpoints: prefijo `/v1/admin`, guards `AccessToken` + `Admin`.  
`403` si no es admin: `{ "message": "Solo administradores de la app." }`

### `GET /v1/admin/curations?cityId={cityId}`

Lista todas las curaciones (incluye inactivas y expiradas para gestión).

```typescript
type ApiPlaceCuration = {
  id: string;
  placeId: string;
  cityId: string | null;
  boostScore: number;        // 0–100
  isCityPick: boolean;
  showRecommendedBadge: boolean;
  label: string | null;
  active: boolean;
  expiresAt: string | null;  // ISO 8601
  isExpired: boolean;          // calculado: expiresAt <= now
  createdById: string;
  createdAt: string;
  updatedAt: string;
  cityName: string | null;
  place: {
    id: string;
    name: string;
    address: string;
    googlePlaceId: string | null;
    photoUrl: string | null;
  };
};
```

Respuesta: `ApiPlaceCuration[]`

### `POST /v1/admin/curations`

```typescript
{
  placeId?: string;          // ID interno FECA
  googlePlaceId?: string;    // alternativa: backend resolve + guarda en DB
  cityId?: string;
  boostScore?: number;       // default 0
  isCityPick?: boolean;      // default false
  showRecommendedBadge?: boolean; // default false — badge público en cards
  label?: string;
  expiresAt?: string;        // ISO 8601, opcional
}
```

Requiere **uno de** `placeId` o `googlePlaceId`.  
`404` si lugar no existe. `400` si faltan IDs o fecha inválida.

### `PATCH /v1/admin/curations/:id`

Body parcial: mismos campos + `active`, `expiresAt: null` para quitar vencimiento.

### `DELETE /v1/admin/curations/:id`

Respuesta: `{ ok: true }`

---

## Tipos sugeridos (`types/api.ts`)

```typescript
export type ApiPlaceCuration = { /* ver arriba */ };

export type CreatePlaceCurationInput = {
  placeId?: string;
  googlePlaceId?: string;
  cityId?: string;
  boostScore?: number;
  isCityPick?: boolean;
  label?: string;
  expiresAt?: string;
};

export type UpdatePlaceCurationInput = {
  cityId?: string | null;
  boostScore?: number;
  isCityPick?: boolean;
  showRecommendedBadge?: boolean;
  label?: string | null;
  active?: boolean;
  expiresAt?: string | null;
};
```

Cliente sugerido: `lib/api/admin-curations.ts` con `listCurations`, `createCuration`, `updateCuration`, `deleteCuration`.

---

## Estados visuales en lista

| Estado | Condición | UI |
|--------|-----------|-----|
| Activa | `active && !isExpired` | Verde / “Activa” |
| Inactiva | `!active` | Gris / “Pausada” |
| Expirada | `isExpired` | Ámbar / “Expirada” (aunque `active` sea true) |

Acción rápida en fila expirada: “Renovar” → PATCH con nueva `expiresAt` + `active: true`.

---

## Copy recomendado (español)

- **Curar:** “Priorizar en recomendaciones”
- **City pick:** “Destacar en Cerca (máx. 2 por ciudad)”
- **Boost:** “Fuerza en ranking (0–100)”
- **Desactivar:** “Pausar curación” — *No elimina el lugar; solo deja de priorizarlo.*
- **Eliminar:** “Quitar de curación” — *El lugar sigue en FECA y Google.*

---

## Criterios de aceptación

- [ ] Usuario sin `isAdmin` no ve acciones ni pantallas de curación.
- [ ] Curar desde perfil de lugar con `googlePlaceId` (sin paso manual de resolve).
- [ ] Lista por ciudad con estados activa / pausada / expirada.
- [ ] Editar boost, pick, label, expiración, ciudad.
- [ ] Desactivar ≠ eliminar (copy y comportamiento claros).
- [ ] Eliminar curación con confirmación; lugar sigue abrible en la app.
- [ ] Tras curar un pick activo en radio, el lugar sube en carrusel **Cerca** (QA con pull-to-refresh).
- [ ] El carrusel no muestra más de ~3 curados en top 7 (validar con `debugScores=1` en backend).

---

## QA / debug

```
GET /v1/places/nearby?variant=home_nearby&limit=7&debugScores=1
```

Lugares curados deberían mostrar `adminBoost > 0` en `debugScores`. No más de 3 entradas con boost curado en el top 7.

---

## Fuera de scope v1 (v2)

- Badge “Nuestro favorito” visible al usuario en cards del home (`label` en nearby).
- Panel web admin separado.
- Métricas de impacto (CTR por curación).
- Notificación a admins cuando expira una curación.

---

## Dependencias backend

- Migraciones: `PlaceCuration` + `expiresAt`
- Variable `FECA_ADMIN_EMAILS` en el entorno del API
- Deploy del backend antes de mergear la UI
