// Contrato de datos de ColHogar: una interfaz por tabla de la base.
// Todas las filas del hogar llevan household_id (lo pone la base sola).
// Fechas: 'YYYY-MM-DD' (date) o ISO (timestamptz).

export type UUID = string
export type DateStr = string // 'YYYY-MM-DD'
export type Iso = string

export interface Household { id: UUID; name: string; invite_code: string; tmdb_api_key: string | null; created_at: Iso }
export interface Profile {
  id: UUID; household_id: UUID | null; display_name: string; color: string; avatar_emoji: string | null
  palette: string; theme_mode: 'auto' | 'claro' | 'oscuro'; holiday_region: 'madrid' | 'guadalajara'; works_office: boolean; created_at: Iso
}

export interface Notification {
  id: UUID; household_id: UUID; to_user: UUID | null; from_user: UUID | null
  type: 'info' | 'pelicula' | 'plan' | 'evento' | 'aviso' | 'recordatorio'
  title: string; body: string | null; link: string | null; entity_type: string | null; entity_id: UUID | null
  read_at: Iso | null; created_at: Iso
}
export interface Reminder {
  id: UUID; household_id: UUID; user_id: UUID | null; title: string; body: string | null; due_date: DateStr
  remind_days_before: number; entity_type: string | null; entity_id: UUID | null; done: boolean; created_by: UUID | null; created_at: Iso
}
export interface Attachment {
  id: UUID; household_id: UUID; entity_type: string; entity_id: UUID; kind: 'foto' | 'audio' | 'archivo'
  storage_path: string; mime: string | null; caption: string | null; size_bytes: number | null; duration_s: number | null; created_by: UUID | null; created_at: Iso
}

// Calendario
export interface EventCategory { id: UUID; household_id: UUID; name: string; color: string; icon: string; sort: number }
export interface CalEvent {
  id: UUID; household_id: UUID; created_by: UUID | null
  scope: 'personal' | 'compartido'; owner_id: UUID | null; is_secret: boolean
  title: string; description: string | null; category_id: UUID | null
  start_at: Iso; end_at: Iso | null; all_day: boolean; location: string | null
  recurrence: 'anual' | 'mensual' | 'semanal' | null; remind_days_before: number | null
  story: string | null; created_at: Iso; updated_at: Iso
}
export interface Holiday {
  id: UUID; household_id: UUID | null; date: DateStr; name: string
  scope: 'nacional' | 'madrid_cm' | 'madrid_capital' | 'clm' | 'guadalajara_capital' | 'propio'; confirmed: boolean; source: string | null
}
export interface VacationAllowance { id: UUID; household_id: UUID; user_id: UUID; year: number; days_total: number; carry_over: number; count_mode: 'laborables' | 'naturales' }
export interface VacationDay { id: UUID; household_id: UUID; user_id: UUID; date: DateStr; half_day: boolean; status: 'solicitada' | 'aprobada'; note: string | null }
export interface OfficeDay { id: UUID; household_id: UUID; user_id: UUID; date: DateStr; kind: 'oficina' | 'teletrabajo' | 'viaje'; note: string | null }

// Casa
export interface Chore {
  id: UUID; household_id: UUID; title: string; room: string | null; assigned_to: UUID | null
  frequency_days: number | null; next_due: DateStr | null; last_done: DateStr | null; is_cleaning: boolean; notes: string | null; created_at: Iso
}
export interface ChoreLog { id: UUID; household_id: UUID; chore_id: UUID; done_by: UUID | null; done_on: DateStr }
// Insertar en chore_log mueve sola la siguiente fecha de la tarea (last_done y next_due).
export interface Task {
  id: UUID; household_id: UUID; title: string; notes: string | null; assigned_to: UUID | null; due_date: DateStr | null
  priority: 1 | 2 | 3; category: string | null; done: boolean; done_at: Iso | null; created_by: UUID | null; created_at: Iso
}
export interface Product { id: UUID; household_id: UUID; name: string; category: string; default_unit: string; last_price: number | null }
export interface ShoppingList { id: UUID; household_id: UUID; name: string; store: string | null; archived: boolean; created_at: Iso }
export interface ShoppingItem {
  id: UUID; household_id: UUID; list_id: UUID; product_id: UUID | null; name: string; quantity: number; unit: string
  category: string; price: number | null; note: string | null; checked: boolean; checked_by: UUID | null
  added_by: UUID | null; source: 'manual' | 'menu'; created_at: Iso
}
export interface PantryItem {
  id: UUID; household_id: UUID; name: string; quantity: number; unit: string
  location: 'Despensa' | 'Nevera' | 'Congelador'; expires_on: DateStr | null; updated_at: Iso
}

// Dinero
export interface ExpenseCategory { id: UUID; household_id: UUID; name: string; color: string; icon: string; monthly_budget: number | null; is_supply: boolean; sort: number }
export interface Bill {
  id: UUID; household_id: UUID; category_id: UUID | null; supplier: string | null; concept: string | null; amount: number
  issue_date: DateStr; period_start: DateStr | null; period_end: DateStr | null; due_date: DateStr | null
  consumption: number | null; consumption_unit: string | null; paid: boolean; paid_by: UUID | null; notes: string | null
  created_by: UUID | null; created_at: Iso
}
export interface Expense {
  id: UUID; household_id: UUID; category_id: UUID | null; amount: number; date: DateStr; description: string
  paid_by: UUID | null; split: 'compartido' | 'personal'; is_adjustment: boolean; bill_id: UUID | null; created_by: UUID | null; created_at: Iso
}

// Coche
export interface Vehicle {
  id: UUID; household_id: UUID; name: string; plate: string | null; brand: string | null; model: string | null; year: number | null
  fuel_type: string; initial_km: number; notes: string | null; created_at: Iso
}
export interface FuelLog {
  id: UUID; household_id: UUID; vehicle_id: UUID; date: DateStr; km: number; liters: number; price_per_liter: number | null
  total: number; full_tank: boolean; station: string | null; reason: string | null; filled_by: UUID | null; created_at: Iso
}
export interface VehicleService {
  id: UUID; household_id: UUID; vehicle_id: UUID; date: DateStr; km: number | null
  type: 'revision' | 'itv' | 'reparacion' | 'neumaticos' | 'otro'; cost: number | null; workshop: string | null; notes: string | null
  next_date: DateStr | null; next_km: number | null; created_at: Iso
}
// Guardar una revisión con next_date crea sola su recordatorio (reminders, entity_type 'servicio').
export interface VehiclePolicy {
  id: UUID; household_id: UUID; vehicle_id: UUID; type: 'seguro' | 'itv' | 'impuesto' | 'garantia'; provider: string | null
  policy_number: string | null; start_date: DateStr | null; end_date: DateStr; cost: number | null; remind_days_before: number; notes: string | null; created_at: Iso
}
// Guardar una póliza crea sola su recordatorio (reminders, entity_type 'poliza').

// Ocio
export interface MediaItem {
  id: UUID; household_id: UUID; tmdb_id: number | null; media_type: 'movie' | 'tv'; title: string; original_title: string | null
  year: number | null; poster_url: string | null; overview: string | null; genres: string[] | null; runtime: number | null; seasons: number | null
  providers: string[] | null; filmaffinity_url: string | null
  status: 'propuesta' | 'pendiente' | 'viendo' | 'vista' | 'descartada'; added_by: UUID | null
  partner_response: 'si' | 'luego' | 'no' | null; responded_at: Iso | null; planned_for: DateStr | null; watched_on: DateStr | null
  note: string | null; created_at: Iso
}
// Insertar un media_item avisa sola a la otra persona (notifications, type 'pelicula').
export interface MediaRating { id: UUID; household_id: UUID; media_id: UUID; user_id: UUID; rating: number | null; comment: string | null }
export interface Memory {
  id: UUID; household_id: UUID; kind: 'propuesta' | 'recuerdo'; title: string; description: string | null; date: DateStr | null
  location: string | null; category: string | null; status: 'pendiente' | 'aceptada' | 'hecha' | 'descartada'
  rating: number | null; cost: number | null; url: string | null; event_id: UUID | null; created_by: UUID | null; created_at: Iso
}
// Insertar una memory kind 'propuesta' avisa a la otra persona. Un evento compartido, también.

// Gimnasio
export interface Exercise {
  id: UUID; household_id: UUID | null; wger_id: number | null; name: string; name_en: string | null; category: string | null
  muscles: string[]; muscles_secondary: string[]; equipment: string[]; description: string | null; image_url: string | null
  license: string | null; source: string
}
export interface Routine { id: UUID; household_id: UUID; user_id: UUID; name: string; folder: string | null; notes: string | null; sort: number; created_at: Iso }
export interface RoutineExercise {
  id: UUID; household_id: UUID; routine_id: UUID; exercise_id: UUID; sort: number; target_sets: number; target_reps: string
  target_weight: number | null; rest_seconds: number; notes: string | null
}
export interface Workout { id: UUID; household_id: UUID; user_id: UUID; routine_id: UUID | null; name: string | null; started_at: Iso; ended_at: Iso | null; calories: number | null; notes: string | null }
export interface WorkoutSet {
  id: UUID; household_id: UUID; workout_id: UUID; exercise_id: UUID; set_index: number
  set_type: 'normal' | 'calentamiento' | 'dropset' | 'fallo'; reps: number | null; weight: number | null
  duration_s: number | null; distance_m: number | null; rpe: number | null; done: boolean
}

// Cuerpo y alimentación
export interface HealthProfile {
  user_id: UUID; household_id: UUID; sex: 'hombre' | 'mujer' | null; birth_date: DateStr | null; height_cm: number | null
  activity_level: 'sedentario' | 'ligero' | 'moderado' | 'alto' | 'muy_alto'; goal: 'perder' | 'mantener' | 'ganar'
  goal_rate_kg_week: number; target_weight: number | null; kcal_override: number | null; protein_g_per_kg: number; fat_pct: number
}
export interface BodyMetric {
  id: UUID; household_id: UUID; user_id: UUID; date: DateStr; weight_kg: number | null; body_fat_pct: number | null
  waist_cm: number | null; chest_cm: number | null; hip_cm: number | null; arm_cm: number | null; thigh_cm: number | null; neck_cm: number | null; notes: string | null
}
export interface Food {
  id: UUID; household_id: UUID | null; name: string; brand: string | null; barcode: string | null
  kcal_100: number; protein_100: number; carbs_100: number; fat_100: number; fiber_100: number | null
  portion_g: number | null; portion_name: string | null; source: 'base' | 'openfoodfacts' | 'manual'
}
export type Meal = 'desayuno' | 'almuerzo' | 'comida' | 'merienda' | 'cena' | 'snack'
export interface FoodLog {
  id: UUID; household_id: UUID; user_id: UUID; date: DateStr; meal: Meal; food_id: UUID | null; name: string
  grams: number; kcal: number; protein: number; carbs: number; fat: number
}
export interface Recipe {
  id: UUID; household_id: UUID; name: string; servings: number; prep_minutes: number | null; instructions: string | null
  tags: string[]; kcal_per_serving: number | null; created_by: UUID | null; created_at: Iso
}
export interface RecipeIngredient {
  id: UUID; household_id: UUID; recipe_id: UUID; name: string; quantity: number; unit: string; food_id: UUID | null; grams: number | null
}
export interface MealPlan {
  id: UUID; household_id: UUID; date: DateStr; meal: Meal; recipe_id: UUID | null; title: string | null
  for_user: UUID | null; servings: number; cooked: boolean; created_at: Iso
}

// Mapa tabla → tipo de fila (lo usa la capa de datos)
export interface Tables {
  households: Household; profiles: Profile; notifications: Notification; reminders: Reminder; attachments: Attachment
  event_categories: EventCategory; events: CalEvent; holidays: Holiday; vacation_allowances: VacationAllowance
  vacation_days: VacationDay; office_days: OfficeDay; chores: Chore; chore_log: ChoreLog; tasks: Task; products: Product
  shopping_lists: ShoppingList; shopping_items: ShoppingItem; pantry_items: PantryItem; expense_categories: ExpenseCategory
  bills: Bill; expenses: Expense; vehicles: Vehicle; fuel_logs: FuelLog; vehicle_services: VehicleService
  vehicle_policies: VehiclePolicy; media_items: MediaItem; media_ratings: MediaRating; memories: Memory
  exercises: Exercise; routines: Routine; routine_exercises: RoutineExercise; workouts: Workout; workout_sets: WorkoutSet
  health_profiles: HealthProfile; body_metrics: BodyMetric; foods: Food; food_logs: FoodLog; recipes: Recipe
  recipe_ingredients: RecipeIngredient; meal_plan: MealPlan
}
export type TableName = keyof Tables
