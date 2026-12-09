import { Route, Routes } from 'react-router-dom'
import CalendarioPage from './Calendario'
import Vacaciones from './Vacaciones'
import Oficina from './Oficina'
import './calendario.css'

export default function Calendario() {
  return (
    <Routes>
      <Route index element={<CalendarioPage />} />
      <Route path="vacaciones" element={<Vacaciones />} />
      <Route path="oficina" element={<Oficina />} />
      <Route path="*" element={<CalendarioPage />} />
    </Routes>
  )
}
