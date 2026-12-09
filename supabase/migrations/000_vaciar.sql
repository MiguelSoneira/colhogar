-- ColHogar · vaciado del proyecto antiguo (09/12/2026). Se conserva la cuenta de auth.users.
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('drop table if exists public.%I cascade', r.tablename);
  end loop;
  for r in select p.oid::regprocedure as f from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prokind in ('f','p') loop
    execute format('drop function if exists %s cascade', r.f);
  end loop;
  for r in select t.typname from pg_type t join pg_namespace n on n.oid = t.typnamespace
           where n.nspname = 'public' and t.typtype in ('e','d') loop
    execute format('drop type if exists public.%I cascade', r.typname);
  end loop;
end $$;

-- Disparadores antiguos colgados de auth.users
do $$
declare r record;
begin
  for r in select tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'auth' and c.relname = 'users' and not t.tgisinternal loop
    execute format('drop trigger if exists %I on auth.users', r.tgname);
  end loop;
end $$;
