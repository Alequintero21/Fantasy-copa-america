# Fantasy Copa América (MVP)

Aplicación web de **Fantasy Copa América** construida con Next.js (App Router), TypeScript y Tailwind CSS.

## Funcionalidades del MVP

- **Mi Equipo (Cancha interactiva + Mercado):**
  - Presupuesto de **100.0M** y límite de máximo **3 jugadores por selección**.
  - Selector de formaciones (`4-3-3`, `4-4-2`, `3-5-2`, `3-4-3`) con ajuste automático de plantilla.
  - Selección de **Capitán (x2 puntos)**, botón **Autocompletar**, **Limpiar** y nombre de equipo editable.
  - Mercado de 32 jugadores con búsqueda, filtro por posición y país, y ordenamiento por puntos, precio o forma.
  - Persistencia local automática en `localStorage`.
- **Partidos y Reglas:** Calendario de ejemplo con estado (`En vivo`, `Finalizado`, `Próximo`) y tabla del sistema de puntuación.
- **Clasificación:** Tabla de liga *"Liga Amigos CONMEBOL"* actualizada dinámicamente con los puntos de tu equipo.

## Comandos locales

```bash
# Instalar dependencias
npm install

# Ejecutar servidor de desarrollo
npm run dev

# Verificar tipos de TypeScript
npm run typecheck

# Compilar para producción
npm run build
```

Luego abre [http://localhost:3000](http://localhost:3000) en tu navegador.
