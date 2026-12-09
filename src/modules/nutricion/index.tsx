import { Routes, Route, Navigate } from 'react-router-dom'
import { CalendarDays, BookOpen, ShoppingCart, NotebookPen, Scale, Target } from 'lucide-react'
import { Page } from '../../ui'
import Menu from './Menu'
import Recetas from './Recetas'
import Falta from './Falta'
import Diario from './Diario'
import Cuerpo from './Cuerpo'
import Objetivos from './Objetivos'
import './nutricion.css'

/** /comidas/* — menús, recetas y lo que falta comprar */
export function Comidas() {
  return (
    <Page title="Comidas" tabs={[
      { to: '/comidas', label: 'Menú', icon: CalendarDays, end: true },
      { to: '/comidas/recetas', label: 'Recetas', icon: BookOpen },
      { to: '/comidas/falta', label: 'Qué falta', icon: ShoppingCart },
    ]}>
      <Routes>
        <Route index element={<Menu />} />
        <Route path="recetas" element={<Recetas />} />
        <Route path="falta" element={<Falta />} />
        <Route path="*" element={<Navigate to="/comidas" replace />} />
      </Routes>
    </Page>
  )
}

/** /salud/* — alimentación (diario de calorías) y cuerpo (peso y medidas) */
export function Salud() {
  return (
    <Page title="Salud" tabs={[
      { to: '/salud', label: 'Diario', icon: NotebookPen, end: true },
      { to: '/salud/cuerpo', label: 'Cuerpo', icon: Scale },
      { to: '/salud/objetivos', label: 'Objetivos', icon: Target },
    ]}>
      <Routes>
        <Route index element={<Diario />} />
        <Route path="cuerpo" element={<Cuerpo />} />
        <Route path="objetivos" element={<Objetivos />} />
        <Route path="*" element={<Navigate to="/salud" replace />} />
      </Routes>
    </Page>
  )
}
