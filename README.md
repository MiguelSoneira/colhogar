# ColHogar

App privada para dos: calendario (vuestro, suyo y compartido), festivos de Madrid y Guadalajara, vacaciones y oficina, compra, despensa, tareas y limpieza, menús y recetas, facturas y gastos, coche y avisos, pelis y series, planes y recuerdos, gimnasio, alimentación, peso y medidas.

## Arrancar en el portátil

```
npm install
npm run dev
```

Sin `.env` arranca en **modo demo** (datos de ejemplo en el navegador). Con base de datos, crea `.env.local`:

```
VITE_SUPABASE_URL=https://pdyfirrfpnutpwbypspg.supabase.co
VITE_SUPABASE_KEY=<clave publicable>
```

## Piezas

- `src/lib/types.ts`: una interfaz por tabla (el contrato con la base).
- `src/lib/api.ts`: única puerta a los datos; `backend-supabase.ts` y `backend-demo.ts` la implementan.
- `src/ui`: kit de interfaz; `src/index.css`: las 5 paletas (claro y oscuro).
- `src/modules/*`: un módulo por sección; `docs/GUIA-MODULOS.md` explica cómo se construyen.
- `supabase/`: esquema, festivos oficiales 2026–2027 (BOE, BOCM, BOP Guadalajara), ejercicios de wger y alimentos base.
