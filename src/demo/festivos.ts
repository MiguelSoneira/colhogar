// Festivos para el modo demo; la fuente es supabase/seed/festivos.json
import data from '../../supabase/seed/festivos.json'
export interface FestivoJson { fecha: string; nombre: string; ambito: string; confirmado: boolean; fuente?: string }
export default data as FestivoJson[]
