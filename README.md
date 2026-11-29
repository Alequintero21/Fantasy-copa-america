# Fantasy Copa América

Aplicación web de **Fantasy Copa América** construida con Next.js (App Router), React, TypeScript y Tailwind CSS, inspirada en el formato de reglas de **UEFA EURO Fantasy**.

## Funcionalidades principales

- **Mi Equipo (Cancha interactiva + Banco + Cambios intra-jornada):**
  - Plantel de **15 jugadores** (`2 POR`, `5 DEF`, `5 MED`, `3 DEL`) con presupuesto de **100.0M** en fase de grupos y **105.0M** desde eliminatorias.
  - Designación de **Capitán (x2)** y **Vicecapitán** (hereda el `x2` si el capitán no suma minutos), además de prioridad configurable del banco de suplentes antes de la jornada.
  - Cambios manuales de suplentes y capitán entre días de una misma jornada, y sustituciones automáticas al cierre si no hubo cambios manuales.
- **Transferencias y Comodines:**
  - Mercado ampliado con búsqueda sin tildes, filtros por posición, selección, presupuesto y selecciones en competencia.
  - Reajuste automático de formación, vista previa antes de confirmar, cálculo de hits (`-4 pts`) y comodines **Wildcard** y **Limitless** con validación en servidor.
- **Partidos, Reglas y Panel de Comisionado:**
  - Sincronización en tiempo real mediante **Server-Sent Events (SSE)** y persistencia atómica en servidor (`data/league-state.json`).
  - Tres modos de operación: **Replay en vivo** (Jornadas 1 a 6 con 3er puesto opcional), **API-Football v3** y **Comisionado manual** (marcador, estado, minuto y editor completo de estadísticas por jugador).
- **Liga de amigos:**
  - Múltiples directores técnicos con PIN opcional protegido en servidor, tabla con criterios de desempate, inspección de planteles rivales, historial por jornada y exportación/importación `.json`.

## Comandos locales

```bash
# Instalar dependencias
npm install

# Ejecutar servidor de desarrollo
npm run dev

# Verificar tipos de TypeScript
npm run typecheck

# Ejecutar pruebas unitarias
npm test

# Compilar para producción
npm run build
```

Luego abre [http://localhost:3000](http://localhost:3000) en tu navegador.
