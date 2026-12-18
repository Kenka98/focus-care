# Contexto del proyecto: focus-care

App móvil personal para el cuidado y mantenimiento de un **Ford Focus 2015 SE Hatchback (motor 2.0L)**.

## Stack técnico
- React Native + Expo (Expo Router con pestañas inferiores)
- TypeScript estricto
- Persistencia local actual: `expo-sqlite` (sin backend por ahora)
- Cámara/galería: `expo-image-picker`
- Audio: `expo-audio`
- Recordatorios locales: `expo-notifications`
- Generación de UUIDs: `expo-crypto` (`randomUUID()`)

## Arquitectura preparada para Supabase (futuro)
- **Patrón Repositorio obligatorio:** Toda lectura y escritura pasa por `services/carRepository.ts`.
- Las pantallas (`src/app/`) **nunca** importan `expo-sqlite` directamente; solo consumen `services/carRepository.ts`.
- **Compatibilidad PostgreSQL:** Usar IDs tipo `UUID` (string) y fechas en formato ISO-8601 (`YYYY-MM-DDTHH:mm:ssZ`) en todas las tablas (`mantenimientos`, `cargas_gasolina`, `checklists`).

## Convenciones y datos reales
- Idioma: español (México).
- Unidades: kilómetros (km), litros (L) y pesos mexicanos (MXN).
- Vehículo: Ford Focus 2015 SE Hatchback.
- Batería instalada: Duralast Gold (noviembre 2026).
- Gasolinera frecuente: Costco Gas (valor sugerido/por defecto en cargas).

## Estructura de carpetas
- `src/app/` -> Rutas de Expo Router (plantilla con `src/`; NO crear `app/` en la raíz).
  - `_layout.tsx`: layout raíz, inicializa SQLite con `initDb()` y monta la barra de pestañas.
  - La barra de pestañas (NativeTabs) se define en `src/components/app-tabs.tsx` (y `app-tabs.web.tsx` para web).
  - Iconos: usar `expo-symbols` / iconos nativos de NativeTabs (`sf` en iOS, `md` Material en Android). `@expo/vector-icons` NO está instalado.
- Las 5 pestañas son archivos planos en `src/app/` (sin grupo `(tabs)`):
  1. `index.tsx`: Resumen general (km actual, próximo servicio, estado).
  2. `mantenimiento.tsx`: Historial, alertas por km/fecha y garantía de batería.
  3. `gasolina.tsx`: Registro de cargas (odómetro, litros, total MXN) y cálculo de km/L.
  4. `triaje.tsx`: Árbol de decisión de síntomas/ruidos + catálogo de testigos del tablero.
  5. `checklist.tsx`: Revisión visual rápida de 5 minutos.
- `data/` -> Catálogos JSON estáticos (`focus2015.json`, `testigos.json`, `triaje.json`, `checklist.json`).
- `db/` -> Esquema SQLite y conexión (`database.ts`).
- `services/` -> Capa de acceso a datos (`carRepository.ts`) y lógica pura sobre catálogos (`mantenimientoService.ts`, `triajeService.ts`, `checklistService.ts`).

## Sistema de diseño ("tablero de auto")
- Siempre modo oscuro: grafito (`Tema.fondo` #0E1013) + acento ámbar (`Tema.acento` #F5A524). Semáforo: `Tema.verde`, `Tema.amarillo`, `Tema.rojo`.
- Tokens en `src/constants/theme.ts`: `Tema` (colores), `Tipo` (escala tipográfica), `Radio`, `Spacing`. `Colors`/`Palette` son alias de compatibilidad; en código nuevo usar `Tema`.
- Componentes base en `src/components/ui/`: `Pantalla` (estructura de cada pestaña), `Texto`, `Tarjeta`, `Stat`, `Medidor` y `BarraSegmentos` (tacómetro/LED sin SVG), `Hoja` (formularios modales), `BotonFlotante`, `Segmento`, `form.tsx` (`Campo`, `Boton`, `Chip`, `Interruptor`), `Icono`.
- Formularios: en `Hoja` abierta con `BotonFlotante` "+" o al tocar un registro (edición). Reiniciar la hoja cambiando su `key`.
- Ícono y splash: `scripts/generar-icono.swift` (CoreGraphics, sin dependencias). Ver comentario del script para regenerar.

## Gestor de paquetes
- Usar **pnpm** (`pnpm-lock.yaml`). No usar npm/yarn ni crear `package-lock.json`.
- Instalar dependencias de Expo con `pnpm expo install <paquete>`.
- Verificar con `pnpm exec tsc --noEmit` y `pnpm expo lint`.
- Se prueba en Android (POCO X7 Pro) con Expo Go.

## Reglas para editar código
- No agregar librerías externas sin confirmar antes.
- Diseño limpio, legible en modo oscuro y con botones grandes para uso rápido.