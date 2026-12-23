-- Pega todo en Supabase: SQL Editor > New query > Run. Se puede ejecutar más de una vez sin perder datos.
-- Aquí solo llega texto cifrado: quien abra estas tablas no puede leer movimientos, montos ni nombres.

-- La llave que abre los datos de cada persona, metida en un "sobre" que solo abre su contraseña.
create table if not exists public.llaves (
  usuario   uuid primary key default auth.uid() references auth.users on delete cascade,
  id        uuid not null,
  sobre     text not null check (length(sobre) <= 500),
  unique (usuario, id)
);

create table if not exists public.registros_cifrados (
  usuario   uuid not null default auth.uid() references auth.users on delete cascade,
  id        text not null check (length(id) <= 100), -- un código, no el nombre del dato
  llave     uuid not null,
  datos     text not null check (length(datos) <= 1500000),
  cambiado  timestamptz not null default now(),
  primary key (usuario, id), -- impide duplicados
  -- Si se empieza con otra llave, lo que cerró la anterior se borra. Un teléfono con la llave vieja no puede subir nada.
  foreign key (usuario, llave) references public.llaves (usuario, id) on delete cascade
);

create index if not exists registros_cifrados_cambios on public.registros_cifrados (usuario, cambiado);

-- La hora la pone Supabase, no el teléfono, que puede tenerla mal.
create or replace function public.marcar_cambio() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.cambiado := now();
  return new;
end $$;

drop trigger if exists al_cambiar on public.registros_cifrados;
create trigger al_cambiar before insert or update on public.registros_cifrados
  for each row execute function public.marcar_cambio();

-- Cada persona solo ve y cambia lo suyo.
alter table public.llaves enable row level security;
alter table public.registros_cifrados enable row level security;

drop policy if exists "cada quien lo suyo" on public.llaves;
create policy "cada quien lo suyo" on public.llaves
  for all to authenticated
  using (usuario = (select auth.uid()))
  with check (usuario = (select auth.uid()));

drop policy if exists "cada quien lo suyo" on public.registros_cifrados;
create policy "cada quien lo suyo" on public.registros_cifrados
  for all to authenticated
  using (usuario = (select auth.uid()))
  with check (usuario = (select auth.uid()));

revoke all on public.llaves, public.registros_cifrados from anon, authenticated;
grant select, insert, update, delete on public.llaves, public.registros_cifrados to authenticated;

-- Permite a cada persona eliminar su propia cuenta. Todo lo suyo se borra con ella (on delete cascade).
create or replace function public.borrar_mi_cuenta() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.borrar_mi_cuenta() from public, anon;
grant execute on function public.borrar_mi_cuenta() to authenticated;

notify pgrst, 'reload schema';
