import { Routes, Route, Navigate } from 'react-router-dom'
import Resumen from './Resumen'
import Facturas from './Facturas'
import Gastos from './Gastos'
import Categorias from './Categorias'
import './dinero.css'

export default function Dinero() {
  return (
    <Routes>
      <Route index element={<Resumen />} />
      <Route path="facturas" element={<Facturas />} />
      <Route path="gastos" element={<Gastos />} />
      <Route path="categorias" element={<Categorias />} />
      <Route path="*" element={<Navigate to="/dinero" replace />} />
    </Routes>
  )
}
