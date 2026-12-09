// Módulo Gimnasio: rutinas, entrenamiento en vivo, catálogo de ejercicios y progreso.
import { Navigate, Route, Routes } from 'react-router-dom'
import { Dumbbell, ClipboardList, BookOpen, TrendingUp } from 'lucide-react'
import { Page } from '../../ui'
import { GymProvider, HistoryProvider, PersonToggle } from './ctx'
import Entrenar from './Entrenar'
import EnVivo from './EnVivo'
import Rutinas from './Rutinas'
import Ejercicios from './Ejercicios'
import Progreso from './Progreso'
import './gimnasio.css'

const TABS = [
  { to: '/gimnasio', label: 'Entrenar', icon: Dumbbell, end: true },
  { to: '/gimnasio/rutinas', label: 'Rutinas', icon: ClipboardList },
  { to: '/gimnasio/ejercicios', label: 'Ejercicios', icon: BookOpen },
  { to: '/gimnasio/progreso', label: 'Progreso', icon: TrendingUp },
]

export default function Gimnasio() {
  return (
    <GymProvider>
      <Routes>
        <Route path="entreno/:id" element={<EnVivo />} />
        <Route path="*" element={<GymPage />} />
      </Routes>
    </GymProvider>
  )
}

function GymPage() {
  return (
    <HistoryProvider>
      <Page title="Gimnasio" actions={<PersonToggle />} tabs={TABS}>
        <Routes>
          <Route index element={<Entrenar />} />
          <Route path="rutinas" element={<Rutinas />} />
          <Route path="ejercicios" element={<Ejercicios />} />
          <Route path="progreso" element={<Progreso />} />
          <Route path="*" element={<Navigate to="/gimnasio" replace />} />
        </Routes>
      </Page>
    </HistoryProvider>
  )
}
