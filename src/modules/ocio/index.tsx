import { Navigate, Route, Routes } from 'react-router-dom'
import Pelis from './Pelis'
import Planes from './Planes'
import Recuerdos from './Recuerdos'

export default function Ocio() {
  return (
    <Routes>
      <Route index element={<Navigate to="/ocio/pelis" replace />} />
      <Route path="pelis" element={<Pelis />} />
      <Route path="planes" element={<Planes />} />
      <Route path="recuerdos" element={<Recuerdos />} />
      <Route path="*" element={<Navigate to="/ocio/pelis" replace />} />
    </Routes>
  )
}
