-- Funciones: los disparadores no se llaman desde fuera; solo las 4 de la app, y solo con sesión.
alter function public.touch() set search_path = public;
revoke execute on function public.attachment_limits(), public.chore_done(), public.clean_reminders(), public.guard_signup(),
  public.handle_new_user(), public.notify_partner(), public.policy_reminder(), public.service_reminder(), public.touch()
  from public, anon, authenticated;
revoke execute on function public.create_household(text), public.join_household(text), public.my_household(), public.storage_usage() from public, anon;
grant execute on function public.create_household(text), public.join_household(text), public.my_household(), public.storage_usage() to authenticated;
