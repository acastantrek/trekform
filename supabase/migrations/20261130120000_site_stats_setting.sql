-- Key figures on the home ("Nuestros logros") and "Quiénes somos" become editable from the
-- panel (/panel/cifras). They live in the existing site_settings table as one public row.
--
-- Live state checked before writing this: site_settings exists and anon can read rows with
-- is_public = true. The admin write policy is (re)declared here so it doesn't depend on which
-- of the older migration chains is the one actually applied.

drop policy if exists site_settings_admin_all on public.site_settings;
create policy site_settings_admin_all on public.site_settings
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select, insert, update on public.site_settings to authenticated;

insert into public.site_settings (key, value, is_public) values (
  'home_stats',
  '[
    {"value": "+20", "label": "Años de experiencia"},
    {"value": "+250.000", "label": "Alumnos formados"},
    {"value": "+5.500", "label": "Empresas"},
    {"value": "+18.000", "label": "Cursos impartidos"}
  ]'::jsonb,
  true
)
on conflict (key) do nothing;
