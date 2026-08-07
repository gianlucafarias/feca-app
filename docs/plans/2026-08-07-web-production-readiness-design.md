# FECA web production readiness design

**Fecha:** 2026-08-07

**Estado:** aprobado para implementación

**Producto de referencia:** app nativa, `DESIGN.md` y contratos actuales de `feca-backend`

## Objetivo

Dejar la experiencia web de FECA preparada para producción sin convertirla en un producto distinto de la app. La intervención conserva la identidad editorial actual y corrige fallos funcionales, inconsistencias responsive, datos hardcodeados, estados engañosos y gates de entrega insuficientes.

## Límites de producto

- La web permite descubrir lugares, buscar, guardar, crear y gestionar planes, crear y consultar guías, seguir personas y administrar el perfil.
- Registrar una visita, una nota o una reseña continúa en la app móvil. La web debe explicarlo y degradar correctamente si no existe una URL pública de App Store configurada.
- La landing sigue derivando al registro antes de mostrar contenido protegido.
- Este trabajo deja código, assets y pipeline preparados para publicar; no autoriza por sí solo un despliegue a producción.

## Decisión de implementación

Se hará una estabilización incremental. No se reescribirá toda la SPA ni se cambiará de router/framework durante esta entrega. Se extraerán utilidades y componentes pequeños donde reduzcan hardcodes o permitan pruebas reales, manteniendo el diff compatible con el trabajo visual ya presente en el worktree.

## Contratos y datos

- `fetchNearby` expondrá tipos exhaustivos para los intents y variants aceptados por el backend. Los valores inválidos deben fallar durante `typecheck`.
- Los flujos de creación de planes y guías usarán intents válidos y mostrarán estados de error diferenciados de un resultado vacío.
- Las etiquetas de tipos de lugar vivirán en una utilidad común y tendrán un fallback neutral para tipos desconocidos.
- Las fotos reales serán opcionales. Si faltan o fallan, se mostrará un fallback gráfico neutral de FECA, nunca la foto aleatoria de otro establecimiento.
- Los contratos se validarán contra el backend actual, no contra supuestos de la interfaz.

## Navegación y responsive

- Escritorio conserva el header editorial y navegación principal.
- En pantallas móviles, la navegación principal adopta el patrón flotante inferior de la app con Inicio, Explorar, Planes y Perfil.
- Buscar y Guardados permanecen disponibles desde acciones secundarias y páginas relevantes, evitando una barra horizontal recortada.
- La navegación usará enlaces web con URL compartible, `aria-current` y estados de foco visibles.
- El contenido reservará espacio para la barra inferior y safe areas sin ocultar acciones ni depender de `overflow-x: hidden` para disimular errores.

## Routing, estados y accesibilidad

- Los segmentos dinámicos se decodificarán de forma segura; una URL malformada no podrá derribar toda la app.
- Las rutas desconocidas tendrán una página 404 explícita en lugar de caer silenciosamente en la landing.
- La aplicación tendrá error boundary global, enlace para saltar al contenido y un único landmark principal por pantalla.
- Los cambios de ruta actualizarán título, foco y política de indexación.
- Carga, error, vacío y éxito serán estados distintos. Los errores de red no se convertirán en listas vacías ni en mensajes que culpen erróneamente a la ciudad del usuario.
- Controles, nombres accesibles, targets táctiles, contraste y reducción de movimiento seguirán las reglas del sistema existente.

## Sistema visual y componentes

- Se conservan Newsreader, Plus Jakarta Sans, superficies cálidas, formas orgánicas, capas tonales e iconos lineales.
- Se consolidarán sólo las capas CSS afectadas por esta intervención para evitar más overrides apilados.
- Imágenes de marketing y contenido de producto tendrán responsabilidades separadas.
- Los componentes reutilizables cubrirán media de lugares, navegación, estados de error/vacío y metadatos repetidos.

## Rendimiento, SEO y release

- Las imágenes fuera del primer viewport usarán carga diferida, decodificación asíncrona y dimensiones estables.
- Se revisarán tamaños y fuentes externas para reducir trabajo crítico sin degradar la identidad.
- `robots.txt` excluirá todas las superficies autenticadas y permitirá landing/documentos legales.
- Rutas desconocidas o privadas tendrán `noindex` en runtime.
- El workflow ejecutará lint, verificadores, typecheck y build antes de empaquetar, y tendrá smoke checks posteriores al despliegue cuando el job de deploy se ejecute.
- La ausencia de `VITE_IOS_APP_STORE_URL` tendrá una experiencia honesta y no un enlace de instalación roto.

## Estrategia de pruebas

1. Pruebas de unidades puras para routing seguro, etiquetas de lugares y contratos de parámetros.
2. Verificadores estáticos con alcance explícito, sin presentarlos como pruebas renderizadas.
3. Matriz autenticada con fixtures representativos para todas las rutas protegidas.
4. QA renderizado en 320, 390, 768, 1024 y 1440 px.
5. Revisión de navegación por teclado, landmarks, nombres accesibles, consola y requests fallidos.
6. Gates finales: `npm run lint`, `npm test`, `npm run typecheck`, `npm run build`, `git diff --check` y auditoría de dependencias de producción.

## Criterios de salida

- Los flujos de planes y guías cargan lugares con contratos válidos y errores visibles.
- Ninguna navegación principal queda recortada o inaccesible en los anchos definidos.
- No se usan fotos aleatorias ni etiquetas binarias engañosas para lugares.
- Rutas válidas, inválidas y malformadas se resuelven sin crash ni soft 404.
- No quedan errores de consola o requests inesperados en la matriz verificada.
- Los checks automáticos y el QA renderizado pasan sobre el artefacto de producción.
- La configuración faltante se reporta como pendiente; no se afirma que una integración externa está terminada sin evidencia.

## Coordinación

El trabajo se divide en contratos API, componentes de media/dominio, hardening de producción e integración de shell/routing. Cada worker tiene ownership de archivos no solapados. El coordinador integra, revisa diffs completos y ejecuta la verificación final sobre el estado combinado.
