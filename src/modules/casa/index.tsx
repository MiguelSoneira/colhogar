import { Routes, Route, Navigate } from 'react-router-dom'
import Compra from './Compra'
import Tareas from './Tareas'
import Despensa from './Despensa'
import './casa.css'

export default function Casa() {
  return (
    <Routes>
      <Route index element={<Compra />} />
      <Route path="tareas" element={<Tareas />} />
      <Route path="despensa" element={<Despensa />} />
      <Route path="*" element={<Navigate to="/casa" replace />} />
    </Routes>
  )
}
