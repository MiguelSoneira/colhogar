import { useNavigate } from 'react-router-dom'
import type { Routine, RoutineExercise } from '../../lib/types'
import { confirmar, intenta } from '../../ui'
import { useHist } from './ctx'
import { defaultName, startWorkout } from './lib'

/** Empezar un entrenamiento (vacío o desde rutina) sin pisar uno en curso. */
export function useStarter() {
  const nav = useNavigate()
  const { h } = useHist()
  return async (routine?: Routine, items: RoutineExercise[] = []) => {
    if (h?.current) {
      if (await confirmar('Ya tienes un entrenamiento en curso', { detail: `«${h.current.name ?? 'Entrenamiento'}» sigue abierto. Termínalo o descártalo antes de empezar otro.`, ok: 'Continuarlo' })) nav('/gimnasio/entreno/' + h.current.id)
      return
    }
    const w = await intenta(() => startWorkout({
      name: routine?.name ?? defaultName(),
      routine_id: routine?.id ?? null,
      items: [...items].sort((a, b) => a.sort - b.sort).map((x) => ({ exercise_id: x.exercise_id, sets: x.target_sets })),
    }))
    if (w) nav('/gimnasio/entreno/' + w.id)
  }
}
