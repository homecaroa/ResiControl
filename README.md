# ResiControl

PWA móvil (Android) para las tareas logísticas de las 9 residencias (y otros puntos de entrega, como Casa Antonio Jefe) atendidas por la farmacia.
Sin backend, sin cuentas, sin datos de residentes.

## Comandos

```bash
npm install
npm run dev        # desarrollo
npm run build      # typecheck estricto + build de producción (dist/)
npm run preview    # servir dist/ (PWA + service worker activos)
npm test           # tests unitarios (recurrencia, edición, historial, duplicados, fechas)
npm run test:tz    # los mismos tests con el proceso en otras zonas horarias
npm run e2e        # e2e en navegador, e2e/app.cjs (requiere `npm run preview` activo y Playwright)
npm run build:artifact  # versión de prueba en un único HTML para el visor de artifacts de Claude
```

`build:artifact` genera `dist-artifact/resicontrol.html`: sin service worker ni manifest (el visor no los
admite) y con router en memoria. Solo sirve para probar la interfaz; no se instala como app.

Para instalarla en Android hay que servirla por **HTTPS** (requisito de PWA) y usar "Añadir a pantalla de inicio".

## Publicar en GitHub Pages

Uso personal (un solo usuario, sin servidor). El workflow `.github/workflows/deploy.yml` ejecuta los
tests, compila y publica `dist/` en cada push a `main`.

1. Crear el repositorio y subir el código a la rama `main`.
2. En GitHub: **Settings → Pages → Source: "GitHub Actions"** (solo la primera vez).
3. Tras el push, la app queda en `https://<usuario>.github.io/<repo>/`.
4. En el móvil: abrirla en Chrome → menú ⋮ → **Instalar aplicación**.

Las rutas son relativas (`base: './'`, `start_url`/`scope` `./`), así que funciona con cualquier nombre
de repositorio. Con HashRouter no hace falta el truco del `404.html`. Verificado sirviendo `dist/` bajo
`/resicontrol/`: e2e completo, service worker con ámbito correcto y arranque sin conexión.

Las tareas se guardan en el propio móvil (IndexedDB), no en GitHub: la caché del service worker guarda
la app, y la base de datos local guarda las tareas. Cada dispositivo tiene sus propios datos.

## Estructura

```
src/
  domain/types.ts         Modelo: Residence, Category, Task (solo del día en que se crea)
  data/                   Catálogos fijos: residencias/puntos de entrega (color + código) y 7 categorías (icono)
  domain/taskOps.ts       Estados, historial y edición de tareas (puro)
  domain/retention.ts     Historial de un mes: qué tareas terminadas caducan (puro)
  domain/route.ts         Ruta: orden de residencias, visitadas del día y estado de cada parada (puro)
  domain/routeShare.ts    Texto de la ruta del día para WhatsApp (puro)
  store/state.ts          Reducer puro de la app
  store/repository.ts     Contrato de persistencia (async, granular) + implementación en memoria (respaldo)
  store/dexieRepository.ts Implementación en IndexedDB (Dexie) + petición de almacenamiento persistente
  store/backup.ts         Formato y validación de la copia de seguridad (JSON versionado)
  store/DataContext.tsx   Estado, reloj ("hoy" en España), carga y persistencia por diferencias
  features/backup/        Exportar / restaurar copia (Configuración)
  features/task-forms/    Hojas de alta y edición de tarea (useTaskForms)
  components/             Componentes reutilizables (TaskItem, BottomSheet, BottomNav, Fab...)
  pages/                  Inicio, Ruta, Ficha, Todo pendiente, Configuración
  lib/                    Fechas en hora local, ordenaciones, agregados
```

## Decisiones (Fase 1)

- **`DataRepository` asíncrono y granular**, para cambiar el almacenamiento sin tocar la UI (ver Fase 4).
- **HashRouter**: funciona en cualquier hosting estático sin reglas de reescritura.
- **Fechas como `YYYY-MM-DD` en hora local** (no `toISOString`, que cambia de día de noche).
- **Colores**: cada residencia tiene `soft` (fondo), `strong` (acento) e `ink` (texto). El blanco sobre
  los acentos pastel no llega a 3:1, por eso el texto va siempre en `ink` (≥ 6:1 sobre `soft`).
- **Alta rápida**: residencia + categoría son obligatorias; si no se escribe descripción, la tarea
  toma el nombre de la categoría.
- **`useEffect` siempre con llaves**: en Chromium reciente `window.scrollTo()` devuelve una Promise y
  un efecto con cuerpo-expresión hace que React la trate como limpieza y rompa la navegación.

## Decisiones (Fase 2)

- **Una sola lista: "Tareas de hoy". Nada se repite.** La app se abre y gestiona a diario: cada tarea
  pertenece solo al día en que se crea (residencia, categoría, descripción). *A petición del usuario se
  eliminaron la frecuencia, la distinción encargo/habitual, las fechas futuras, la Agenda, el estado
  "Entregada" y finalmente "Repetir cada día" (plantillas + generador idempotente). Recuperable desde el
  historial git (commits 3e93fc9, a5d277b y 26b31ad).*
- **Arrastre de pendientes:** una tarea no terminada sigue en la lista los días siguientes como
  "Vencida · Ayer/fecha" hasta que se complete, cancele o borre. Nunca se borra sola ni se duplica.
- **Completadas/canceladas** salen de la lista y quedan en el "historial" plegado de la residencia,
  con su fecha si no son de hoy.
- **Estados:** pendiente, completada o cancelada. Cada cambio se añade a `statusHistory` (nunca se
  reescribe).
- **Prioridad y notas** se editan en la tarea (normal / urgente); el alta se mantiene mínima.
- **Fechas:** "hoy" se calcula en `Europe/Madrid` aunque el dispositivo tenga otra zona; la aritmética
  usa claves `YYYY-MM-DD` en UTC puro (sin problemas de horario de verano). El cambio de día se detecta
  cada 30 s y al volver a la app.
- **Persistencia:** ver Fase 4.

## Decisiones (Fase 4: guardado en el dispositivo)

- **Un solo usuario, sin servidor** (decisión del usuario). Las tareas y notas se guardan en IndexedDB
  mediante Dexie (BD `resicontrol`, v1: `tasks` por `id`, `notes` por `residenceId`). No salen del móvil.
  Para cambiar el esquema: añadir `version(2)` con `.upgrade()`; nunca modificar la v1.
- **Escritura por diferencias** (`persistDiff`): solo lo que cambia, en el orden en que ocurre.
  Si una escritura falla, aparece un aviso rojo permanente que recomienda exportar una copia.
- **La UI no se muestra hasta cargar** (milisegundos): evita editar antes de la carga y que las notas
  arranquen vacías.
- **Si el navegador no permite IndexedDB** (incógnito estricto, iframes aislados) la app funciona en
  memoria y lo avisa. El build de artifact usa memoria directamente.
- **Almacenamiento persistente:** se pide `navigator.storage.persist()` para que Chrome no borre los datos
  al quedarse sin espacio. No es una garantía absoluta.
- **Copia de seguridad** (Configuración): exporta un JSON versionado (`format`, `version`) y lo restaura
  tras validarlo campo a campo (residencias/categorías conocidas, estados, fechas, ids únicos) y tras
  confirmación explícita. Restaurar **sustituye** todo, en una transacción: si falla, no cambia nada.
  Es la única protección si se borran los datos de Chrome o se cambia de móvil.
- **Historial de un mes** (decisión del usuario, `domain/retention.ts`): las tareas completadas o
  canceladas se borran solas cuando su último cambio de estado fue hace más de 30 días (cerrada el día D:
  visible hasta D+30). Editar una tarea cerrada no alarga su vida. Las **pendientes no se borran nunca**.
  La limpieza se hace al abrir la app, al cambiar de día y al restaurar una copia.

## Decisiones (Ruta de reparto)

- **La pestaña "Residencias" pasa a ser "Ruta"**: las 9 residencias en el orden elegido por el usuario,
  reordenables arrastrando el asa ⋮⋮ (@dnd-kit: ratón, dedo y teclado; solo desde el asa para que el
  resto de la lista haga scroll). Ese orden se usa en toda la app (Inicio, filtros de Pendiente).
- **Estado de cada parada** (`stopStatus`): ver "elegir el reparto del día" (v0.8).
- **Las marcas de visitada son del día** (se guardan con su fecha y dejan de contar a medianoche). El orden
  es permanente. Marcar una residencia **no** completa sus tareas.
- **Almacenamiento:** BD Dexie v2 añade la tabla `meta` (clave `route`); tareas y notas no se tocan.
  Verificado actualizando desde la v1 publicada con datos reales de prueba. La copia de seguridad incluye
  la ruta; las copias anteriores (sin ruta) se restauran con el orden por defecto.
- **Enviar la ruta por WhatsApp** (botón en Ruta, solo si hay encargos): texto con formato de WhatsApp con
  las residencias que tienen encargos pendientes, en el orden de la ruta y numeradas como paradas (la
  numeración cuenta solo esas paradas), y sus encargos (urgentes marcados, atrasadas con fecha). Se ve antes de enviarlo; se envía con `wa.me/?text=` (WhatsApp elige el chat), se copia
  o se comparte con otras apps (Web Share, si el móvil lo ofrece). El texto solo sale del móvil al pulsar.
- **Notas de residencia en la ruta:** cada tarjeta de la ruta muestra la nota de la residencia (📝, hasta
  2 líneas) también tras marcarla como visitada. La nota no cambia el color.
- **"Entregado" en la app** (v0.10.1, decisión del usuario): el ✓ y los estados dicen "Entregado"
  ("Entregado · queda N" en naranja), "Por entregar" si no tiene encargos, igual que el WhatsApp.
- **✕ Quitar y ✓ Entregado separados** (v0.11.1): antes "Quitar" era un texto pequeño pegado bajo el ✓
  y parecía su rótulo, así que se marcaba entregado sin querer. Ahora ✕ es un botón propio (40 px) a la
  izquierda y el rótulo "Entregar/Entregado" va dentro del botón del ✓.
- **Entregadas en el WhatsApp** (v0.10): las paradas marcadas con ✓ salen con ✅ y "_entregado_"
  (", queda N" si aún tienen encargos pendientes, que se siguen listando); el total suma "· N entregadas".
- **El WhatsApp no lleva notas** (v0.9, decisión del usuario; revierte la v0.6): ni la de la residencia
  ni las de los encargos. Son de uso personal y el texto sale del móvil.
  La ✕ junto a la nota la vacía desde la ruta con doble toque (el primero pide confirmación y caduca a
  los 3 s, como el borrado de tareas). Las notas no se borran solas.

## Decisiones (elegir el reparto del día, v0.8)

Decisión del usuario: tener encargos o una nota **no** significa que se reparta. Se elige.
- **Cada día empieza sin nada elegido.** En la Ruta, "Añadir" mete una residencia en el reparto de hoy;
  "Quitar" la saca (y borra su visita). Se elige por residencia: van todos sus encargos.
- **Solo las elegidas** tienen color (rojo por visitar, naranja visitada con encargos, verde repartida),
  cuentan en el resumen y salen en el WhatsApp. Una elegida sin encargos sale solo con su nombre.
- **Las no elegidas** se ven atenuadas (solo distintivo y nombre: el aviso "N encargos · hoy no" mantiene
  contraste) y su nota sigue visible.
- **Datos:** `route.selected` (ids + fecha). Las rutas guardadas o copias de v0.7 no lo tienen: se conserva
  el orden y selección y visitas empiezan de cero (`normalizeRoute`, `parseRoute`). Verificado actualizando
  desde la v0.7 publicada.
