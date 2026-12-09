-- ColHogar · esquema completo (v1, 09/12/2026)
-- Un hogar con dos personas. Todo cuelga de household_id y lo protege RLS.
-- Recursos gratuitos de Supabase: 500 MB de base y 1 GB de ficheros → límites de adjuntos al final.

create extension if not exists pgcrypto;

-- ───────────────────────── Hogar y personas ─────────────────────────
create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Nuestro hogar',
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(6),'hex'),1,6)),
  tmdb_api_key text,
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid references public.households(id) on delete set null,
  display_name text not null default 'Yo',
  color text not null default '#2563eb',
  avatar_emoji text default '🙂',
  palette text not null default 'salvia',
  theme_mode text not null default 'auto' check (theme_mode in ('auto','claro','oscuro')),
  holiday_region text not null default 'madrid' check (holiday_region in ('madrid','guadalajara')),
  works_office boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function public.my_household() returns uuid
language sql stable security definer set search_path = public as $$
  select household_id from public.profiles where id = auth.uid()
$$;

-- Solo dos cuentas en total, y sin correo de confirmación pendiente
create or replace function public.guard_signup() returns trigger
language plpgsql security definer set search_path = public, auth as $$
begin
  if (select count(*) from auth.users) >= 2 then
    raise exception 'ColHogar es solo para dos personas';
  end if;
  new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
  return new;
end $$;
create trigger guard_signup before insert on auth.users for each row execute function public.guard_signup();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(new.raw_user_meta_data->>'display_name',''), split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ───────────────────────── Avisos y adjuntos ─────────────────────────
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  to_user uuid references auth.users(id) on delete cascade,
  from_user uuid references auth.users(id) on delete set null,
  type text not null default 'info',
  title text not null,
  body text,
  link text,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.reminders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  title text not null,
  body text,
  due_date date not null,
  remind_days_before int not null default 30,
  entity_type text,
  entity_id uuid,
  done boolean not null default false,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  entity_type text not null,
  entity_id uuid not null,
  kind text not null check (kind in ('foto','audio','archivo')),
  storage_path text not null,
  mime text,
  caption text,
  size_bytes bigint,
  duration_s int,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.attachments(entity_type, entity_id);

-- ───────────────────────── Calendario ─────────────────────────
create table public.event_categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  icon text not null default 'calendar',
  sort int not null default 0
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  scope text not null default 'compartido' check (scope in ('personal','compartido')),
  owner_id uuid references auth.users(id) on delete cascade,
  is_secret boolean not null default false,
  title text not null,
  description text,
  category_id uuid references public.event_categories(id) on delete set null,
  start_at timestamptz not null,
  end_at timestamptz,
  all_day boolean not null default false,
  location text,
  recurrence text check (recurrence in ('anual','mensual','semanal')),
  remind_days_before int,
  story text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.events(household_id, start_at);

create table public.holidays (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  date date not null,
  name text not null,
  scope text not null,
  confirmed boolean not null default true,
  source text
);
create index on public.holidays(date);

create table public.vacation_allowances (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  year int not null,
  days_total numeric(5,1) not null default 23,
  carry_over numeric(5,1) not null default 0,
  count_mode text not null default 'laborables' check (count_mode in ('laborables','naturales')),
  unique (user_id, year)
);

create table public.vacation_days (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  half_day boolean not null default false,
  status text not null default 'aprobada' check (status in ('solicitada','aprobada')),
  note text,
  unique (user_id, date)
);

create table public.office_days (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  kind text not null default 'oficina' check (kind in ('oficina','teletrabajo','viaje')),
  note text,
  unique (user_id, date)
);

-- ───────────────────────── Casa ─────────────────────────
create table public.chores (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  room text,
  assigned_to uuid references auth.users(id) on delete set null,
  frequency_days int,
  next_due date,
  last_done date,
  is_cleaning boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table public.chore_log (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  chore_id uuid not null references public.chores(id) on delete cascade,
  done_by uuid default auth.uid() references auth.users(id) on delete set null,
  done_on date not null default current_date
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  title text not null,
  notes text,
  assigned_to uuid references auth.users(id) on delete set null,
  due_date date,
  priority int not null default 2 check (priority between 1 and 3),
  category text,
  done boolean not null default false,
  done_at timestamptz,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  category text not null default 'Otros',
  default_unit text not null default 'ud',
  last_price numeric(10,2),
  unique (household_id, name)
);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  store text,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  list_id uuid not null references public.shopping_lists(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  name text not null,
  quantity numeric(10,2) not null default 1,
  unit text not null default 'ud',
  category text not null default 'Otros',
  price numeric(10,2),
  note text,
  checked boolean not null default false,
  checked_by uuid references auth.users(id) on delete set null,
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  source text not null default 'manual',
  created_at timestamptz not null default now()
);

create table public.pantry_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  quantity numeric(10,2) not null default 1,
  unit text not null default 'ud',
  location text not null default 'Despensa',
  expires_on date,
  updated_at timestamptz not null default now()
);

-- ───────────────────────── Dinero ─────────────────────────
create table public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  color text not null default '#64748b',
  icon text not null default 'wallet',
  monthly_budget numeric(10,2),
  is_supply boolean not null default false,
  sort int not null default 0
);

create table public.bills (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category_id uuid references public.expense_categories(id) on delete set null,
  supplier text,
  concept text,
  amount numeric(10,2) not null,
  issue_date date not null default current_date,
  period_start date,
  period_end date,
  due_date date,
  consumption numeric(12,3),
  consumption_unit text,
  paid boolean not null default true,
  paid_by uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  category_id uuid references public.expense_categories(id) on delete set null,
  amount numeric(10,2) not null,
  date date not null default current_date,
  description text not null,
  paid_by uuid references auth.users(id) on delete set null,
  split text not null default 'compartido' check (split in ('compartido','personal')),
  is_adjustment boolean not null default false,
  bill_id uuid references public.bills(id) on delete cascade,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index on public.expenses(household_id, date);

-- ───────────────────────── Coche ─────────────────────────
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  plate text,
  brand text,
  model text,
  year int,
  fuel_type text not null default 'gasolina',
  initial_km int not null default 0,
  notes text,
  created_at timestamptz not null default now()
);

create table public.fuel_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null default current_date,
  km int not null,
  liters numeric(8,2) not null,
  price_per_liter numeric(6,3),
  total numeric(10,2) not null,
  full_tank boolean not null default true,
  station text,
  reason text,
  filled_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.vehicle_services (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  date date not null default current_date,
  km int,
  type text not null default 'revision',
  cost numeric(10,2),
  workshop text,
  notes text,
  next_date date,
  next_km int,
  created_at timestamptz not null default now()
);

create table public.vehicle_policies (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  type text not null default 'seguro',
  provider text,
  policy_number text,
  start_date date,
  end_date date not null,
  cost numeric(10,2),
  remind_days_before int not null default 30,
  notes text,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Ocio y recuerdos ─────────────────────────
create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  tmdb_id int,
  media_type text not null default 'movie' check (media_type in ('movie','tv')),
  title text not null,
  original_title text,
  year int,
  poster_url text,
  overview text,
  genres text[],
  runtime int,
  seasons int,
  providers text[],
  filmaffinity_url text,
  status text not null default 'propuesta' check (status in ('propuesta','pendiente','viendo','vista','descartada')),
  added_by uuid default auth.uid() references auth.users(id) on delete set null,
  partner_response text check (partner_response in ('si','luego','no')),
  responded_at timestamptz,
  planned_for date,
  watched_on date,
  note text,
  created_at timestamptz not null default now()
);

create table public.media_ratings (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  media_id uuid not null references public.media_items(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rating numeric(3,1) check (rating between 0 and 10),
  comment text,
  unique (media_id, user_id)
);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  kind text not null default 'recuerdo' check (kind in ('propuesta','recuerdo')),
  title text not null,
  description text,
  date date,
  location text,
  category text,
  status text not null default 'pendiente' check (status in ('pendiente','aceptada','hecha','descartada')),
  rating int check (rating between 1 and 5),
  cost numeric(10,2),
  url text,
  event_id uuid references public.events(id) on delete set null,
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ───────────────────────── Gimnasio ─────────────────────────
create table public.exercises (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  wger_id int unique,
  name text not null,
  name_en text,
  category text,
  muscles text[] default '{}',
  muscles_secondary text[] default '{}',
  equipment text[] default '{}',
  description text,
  image_url text,
  license text,
  source text not null default 'wger'
);
create index on public.exercises(category);

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  folder text,
  notes text,
  sort int not null default 0,
  created_at timestamptz not null default now()
);

create table public.routine_exercises (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  routine_id uuid not null references public.routines(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  sort int not null default 0,
  target_sets int not null default 3,
  target_reps text not null default '8-12',
  target_weight numeric(6,2),
  rest_seconds int not null default 90,
  notes text
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  routine_id uuid references public.routines(id) on delete set null,
  name text,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  calories numeric(7,1),
  notes text
);

create table public.workout_sets (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  workout_id uuid not null references public.workouts(id) on delete cascade,
  exercise_id uuid not null references public.exercises(id) on delete cascade,
  set_index int not null default 1,
  set_type text not null default 'normal' check (set_type in ('normal','calentamiento','dropset','fallo')),
  reps int,
  weight numeric(6,2),
  duration_s int,
  distance_m numeric(8,1),
  rpe numeric(3,1),
  done boolean not null default true
);

-- ───────────────────────── Cuerpo y alimentación ─────────────────────────
create table public.health_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  sex text check (sex in ('hombre','mujer')),
  birth_date date,
  height_cm numeric(5,1),
  activity_level text not null default 'moderado' check (activity_level in ('sedentario','ligero','moderado','alto','muy_alto')),
  goal text not null default 'mantener' check (goal in ('perder','mantener','ganar')),
  goal_rate_kg_week numeric(3,2) not null default 0.5,
  target_weight numeric(5,1),
  kcal_override int,
  protein_g_per_kg numeric(3,1) not null default 1.8,
  fat_pct numeric(4,1) not null default 30
);

create table public.body_metrics (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null default current_date,
  weight_kg numeric(5,2),
  body_fat_pct numeric(4,1),
  waist_cm numeric(5,1),
  chest_cm numeric(5,1),
  hip_cm numeric(5,1),
  arm_cm numeric(5,1),
  thigh_cm numeric(5,1),
  neck_cm numeric(5,1),
  notes text
);
create index on public.body_metrics(user_id, date);

create table public.foods (
  id uuid primary key default gen_random_uuid(),
  household_id uuid references public.households(id) on delete cascade,
  name text not null,
  brand text,
  barcode text,
  kcal_100 numeric(6,1) not null,
  protein_100 numeric(5,1) not null default 0,
  carbs_100 numeric(5,1) not null default 0,
  fat_100 numeric(5,1) not null default 0,
  fiber_100 numeric(5,1),
  portion_g numeric(6,1),
  portion_name text,
  source text not null default 'manual'
);
create index on public.foods(name);

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  date date not null default current_date,
  meal text not null default 'comida' check (meal in ('desayuno','almuerzo','comida','merienda','cena','snack')),
  food_id uuid references public.foods(id) on delete set null,
  name text not null,
  grams numeric(7,1) not null,
  kcal numeric(7,1) not null,
  protein numeric(6,1) not null default 0,
  carbs numeric(6,1) not null default 0,
  fat numeric(6,1) not null default 0
);
create index on public.food_logs(user_id, date);

create table public.recipes (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  name text not null,
  servings int not null default 2,
  prep_minutes int,
  instructions text,
  tags text[] default '{}',
  kcal_per_serving numeric(7,1),
  created_by uuid default auth.uid() references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.recipe_ingredients (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  recipe_id uuid not null references public.recipes(id) on delete cascade,
  name text not null,
  quantity numeric(10,2) not null default 1,
  unit text not null default 'ud',
  food_id uuid references public.foods(id) on delete set null,
  grams numeric(8,1)
);

create table public.meal_plan (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households(id) on delete cascade,
  date date not null,
  meal text not null default 'comida' check (meal in ('desayuno','almuerzo','comida','merienda','cena','snack')),
  recipe_id uuid references public.recipes(id) on delete set null,
  title text,
  for_user uuid references auth.users(id) on delete cascade,
  servings numeric(4,1) not null default 2,
  cooked boolean not null default false,
  created_at timestamptz not null default now()
);
create index on public.meal_plan(household_id, date);

-- ───────────────────────── RLS ─────────────────────────
alter table public.households enable row level security;
alter table public.profiles enable row level security;
create policy hh_select on public.households for select to authenticated using (id = public.my_household());
create policy hh_update on public.households for update to authenticated using (id = public.my_household());
create policy pr_select on public.profiles for select to authenticated using (id = auth.uid() or household_id = public.my_household());
create policy pr_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array[
    'notifications','reminders','attachments','event_categories','vacation_allowances','vacation_days',
    'office_days','chores','chore_log','tasks','products','shopping_lists','shopping_items','pantry_items',
    'expense_categories','bills','expenses','vehicles','fuel_logs','vehicle_services','vehicle_policies',
    'media_items','media_ratings','memories','routines','routine_exercises','workouts','workout_sets',
    'health_profiles','body_metrics','food_logs','recipes','recipe_ingredients','meal_plan'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy hh_all on public.%I for all to authenticated using (household_id = public.my_household()) with check (household_id = public.my_household())', t);
    execute format('alter table public.%I alter column household_id set default public.my_household()', t);
  end loop;
end $$;

alter table public.events enable row level security;
alter table public.events alter column household_id set default public.my_household();
create policy ev_select on public.events for select to authenticated
  using (household_id = public.my_household() and (not is_secret or owner_id = auth.uid() or created_by = auth.uid()));
create policy ev_insert on public.events for insert to authenticated with check (household_id = public.my_household());
create policy ev_update on public.events for update to authenticated
  using (household_id = public.my_household() and (not is_secret or owner_id = auth.uid() or created_by = auth.uid()));
create policy ev_delete on public.events for delete to authenticated
  using (household_id = public.my_household() and (not is_secret or owner_id = auth.uid() or created_by = auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['holidays','exercises','foods'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy cat_select on public.%I for select to authenticated using (household_id is null or household_id = public.my_household())', t);
    execute format('create policy cat_insert on public.%I for insert to authenticated with check (household_id = public.my_household())', t);
    execute format('create policy cat_update on public.%I for update to authenticated using (household_id = public.my_household())', t);
    execute format('create policy cat_delete on public.%I for delete to authenticated using (household_id = public.my_household())', t);
    execute format('alter table public.%I alter column household_id set default public.my_household()', t);
  end loop;
end $$;

-- ───────────────────────── Disparadores ─────────────────────────
create or replace function public.notify_partner() returns trigger
language plpgsql security definer set search_path = public as $$
declare other uuid; me text; ttl text; typ text; lnk text;
begin
  select id into other from profiles where household_id = new.household_id and id <> auth.uid() limit 1;
  if other is null then return new; end if;
  select display_name into me from profiles where id = auth.uid();
  if tg_table_name = 'media_items' then
    typ := 'pelicula';
    ttl := coalesce(me,'Tu pareja') || ' ha añadido ' || case when new.media_type = 'tv' then 'la serie ' else 'la película ' end || '«' || new.title || '»';
    lnk := '/ocio/pelis?id=' || new.id;
  elsif tg_table_name = 'memories' then
    if new.kind <> 'propuesta' then return new; end if;
    typ := 'plan';
    ttl := coalesce(me,'Tu pareja') || ' propone: ' || new.title;
    lnk := '/ocio/planes?id=' || new.id;
  elsif tg_table_name = 'events' then
    if new.scope <> 'compartido' or new.is_secret then return new; end if;
    typ := 'evento';
    ttl := coalesce(me,'Tu pareja') || ' ha añadido un evento compartido: ' || new.title;
    lnk := '/calendario?fecha=' || to_char(new.start_at at time zone 'Europe/Madrid', 'YYYY-MM-DD');
  end if;
  insert into notifications(household_id, to_user, from_user, type, title, link, entity_type, entity_id)
  values (new.household_id, other, auth.uid(), typ, ttl, lnk, tg_table_name, new.id);
  return new;
end $$;
create trigger media_notify after insert on public.media_items for each row execute function public.notify_partner();
create trigger memories_notify after insert on public.memories for each row execute function public.notify_partner();
create trigger events_notify after insert on public.events for each row execute function public.notify_partner();

create or replace function public.policy_reminder() returns trigger
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  select name into v from vehicles where id = new.vehicle_id;
  delete from reminders where entity_type = 'poliza' and entity_id = new.id;
  insert into reminders(household_id, title, body, due_date, remind_days_before, entity_type, entity_id)
  values (new.household_id,
          initcap(new.type) || ' de ' || coalesce(v,'el coche') || ' caduca',
          nullif(concat_ws(' · ', new.provider, case when new.policy_number is not null then 'nº ' || new.policy_number end), ''),
          new.end_date, new.remind_days_before, 'poliza', new.id);
  return new;
end $$;
create trigger policy_reminder after insert or update on public.vehicle_policies for each row execute function public.policy_reminder();

create or replace function public.service_reminder() returns trigger
language plpgsql security definer set search_path = public as $$
declare v text;
begin
  delete from reminders where entity_type = 'servicio' and entity_id = new.id;
  if new.next_date is null then return new; end if;
  select name into v from vehicles where id = new.vehicle_id;
  insert into reminders(household_id, title, body, due_date, remind_days_before, entity_type, entity_id)
  values (new.household_id, 'Próxima ' || new.type || ' de ' || coalesce(v,'el coche'),
          case when new.next_km is not null then 'o a los ' || new.next_km || ' km' end,
          new.next_date, 15, 'servicio', new.id);
  return new;
end $$;
create trigger service_reminder after insert or update on public.vehicle_services for each row execute function public.service_reminder();

create or replace function public.clean_reminders() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from reminders where entity_id = old.id;
  return old;
end $$;
create trigger policy_clean after delete on public.vehicle_policies for each row execute function public.clean_reminders();
create trigger service_clean after delete on public.vehicle_services for each row execute function public.clean_reminders();

create or replace function public.touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger events_touch before update on public.events for each row execute function public.touch();
create trigger pantry_touch before update on public.pantry_items for each row execute function public.touch();

create or replace function public.chore_done() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update chores set last_done = new.done_on,
    next_due = case when frequency_days is not null then new.done_on + frequency_days else null end
  where id = new.chore_id;
  return new;
end $$;
create trigger chore_done after insert on public.chore_log for each row execute function public.chore_done();

-- Límites de adjuntos por cosa (el plan gratuito da 1 GB de ficheros)
create or replace function public.attachment_limits() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; lim int;
begin
  lim := case new.kind when 'foto' then 6 when 'audio' then 1 else 3 end;
  select count(*) into n from attachments where entity_type = new.entity_type and entity_id = new.entity_id and kind = new.kind;
  if n >= lim then
    raise exception 'Máximo % % por elemento', lim, case new.kind when 'foto' then 'fotos' when 'audio' then 'audio' else 'archivos' end;
  end if;
  if new.kind = 'audio' and coalesce(new.duration_s, 0) > 65 then
    raise exception 'El audio puede durar como mucho 1 minuto';
  end if;
  return new;
end $$;
create trigger attachment_limits before insert on public.attachments for each row execute function public.attachment_limits();

-- Espacio usado (para el contador de Ajustes)
create or replace function public.storage_usage() returns bigint
language sql stable security definer set search_path = public, storage as $$
  select coalesce(sum((metadata->>'size')::bigint), 0) from storage.objects
  where bucket_id = 'adjuntos' and (storage.foldername(name))[1] = public.my_household()::text
$$;

-- ───────────────────────── Hogar: alta, unión y datos iniciales ─────────────────────────
create or replace function public.seed_household(h uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into event_categories(household_id, name, color, icon, sort) values
    (h,'Cumpleaños','#ec4899','cake',1),(h,'Aniversario','#e11d48','heart',2),(h,'Plan','#8b5cf6','sparkles',3),
    (h,'Viaje','#0ea5e9','plane',4),(h,'Médico','#10b981','stethoscope',5),(h,'Trabajo','#64748b','briefcase',6),
    (h,'Casa','#f59e0b','home',7),(h,'Familia','#f97316','users',8),(h,'Deporte','#22c55e','dumbbell',9),(h,'Otro','#94a3b8','calendar',10);
  insert into expense_categories(household_id, name, color, icon, is_supply, sort) values
    (h,'Luz','#f59e0b','zap',true,1),(h,'Gas','#ef4444','flame',true,2),(h,'Agua','#0ea5e9','droplets',true,3),
    (h,'Internet y móvil','#6366f1','wifi',true,4),(h,'Alquiler / hipoteca','#334155','home',true,5),(h,'Comunidad','#64748b','building',true,6),
    (h,'Seguros','#0f766e','shield',true,7),(h,'Supermercado','#22c55e','shopping-cart',false,8),(h,'Restaurantes','#f97316','utensils',false,9),
    (h,'Coche','#3b82f6','car',false,10),(h,'Ocio','#a855f7','ticket',false,11),(h,'Salud','#10b981','heart-pulse',false,12),
    (h,'Ropa','#ec4899','shirt',false,13),(h,'Hogar','#eab308','sofa',false,14),(h,'Suscripciones','#8b5cf6','repeat',false,15),
    (h,'Regalos','#e11d48','gift',false,16),(h,'Viajes','#06b6d4','plane',false,17),(h,'Otros','#94a3b8','wallet',false,18);
  insert into shopping_lists(household_id, name) values (h,'Compra semanal');
  insert into chores(household_id, title, room, frequency_days, next_due, is_cleaning) values
    (h,'Aspirar y fregar suelos','Toda la casa',7,current_date,true),
    (h,'Baños a fondo','Baños',7,current_date + 1,true),
    (h,'Cocina a fondo','Cocina',7,current_date + 2,true),
    (h,'Cambiar sábanas','Dormitorio',14,current_date + 3,true),
    (h,'Polvo','Salón',7,current_date + 4,true),
    (h,'Limpiar nevera','Cocina',30,current_date + 10,true),
    (h,'Sacar basura y reciclaje','Cocina',2,current_date,true);
end $$;
revoke execute on function public.seed_household(uuid) from public, anon, authenticated;

create or replace function public.create_household(p_name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  if (select household_id from profiles where id = auth.uid()) is not null then raise exception 'Ya perteneces a un hogar'; end if;
  insert into households(name) values (coalesce(nullif(p_name,''),'Nuestro hogar')) returning id into h;
  update profiles set household_id = h, color = '#2563eb' where id = auth.uid();
  perform public.seed_household(h);
  return h;
end $$;

create or replace function public.join_household(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare h uuid; n int;
begin
  if auth.uid() is null then raise exception 'Sin sesión'; end if;
  select id into h from households where invite_code = upper(trim(p_code));
  if h is null then raise exception 'Código no válido'; end if;
  select count(*) into n from profiles where household_id = h;
  if n >= 2 then raise exception 'Este hogar ya tiene dos personas'; end if;
  update profiles set household_id = h, color = '#db2777' where id = auth.uid();
  return h;
end $$;

-- ───────────────────────── Ficheros ─────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('adjuntos', 'adjuntos', false, 5242880, array['image/jpeg','image/png','image/webp','image/heic','audio/webm','audio/mp4','audio/mpeg','audio/ogg','audio/aac','application/pdf'])
on conflict (id) do update set file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists adj_select on storage.objects;
drop policy if exists adj_insert on storage.objects;
drop policy if exists adj_update on storage.objects;
drop policy if exists adj_delete on storage.objects;
create policy adj_select on storage.objects for select to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = public.my_household()::text);
create policy adj_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = public.my_household()::text);
create policy adj_update on storage.objects for update to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = public.my_household()::text);
create policy adj_delete on storage.objects for delete to authenticated
  using (bucket_id = 'adjuntos' and (storage.foldername(name))[1] = public.my_household()::text);

-- ───────────────────────── Tiempo real ─────────────────────────
alter publication supabase_realtime add table public.notifications, public.shopping_items, public.media_items, public.events, public.memories, public.chores, public.tasks;

-- La cuenta que ya existía recibe su perfil
insert into public.profiles (id, display_name)
select id, 'Miguel' from auth.users
on conflict (id) do nothing;
