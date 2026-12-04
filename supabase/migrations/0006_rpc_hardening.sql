-- Qless 0006: RPC hardening — search_path, display-name guard, join_queue update.
-- Run AFTER 0005 in the Supabase SQL editor.
-- Fixes:
--  1. join_queue missing SET search_path (all other RPCs have it).
--  2. join_queue creating entries with an empty display name when blank.

create or replace function public.join_queue(
  p_business_id uuid,
  p_service_id uuid,
  p_display_name text,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_business public.businesses%rowtype;
  v_service public.services%rowtype;
  v_entry public.queue_entries%rowtype;
  v_name text;
  v_position int;
  v_wait int;
begin
  v_name := btrim(coalesce(p_display_name, ''));
  if v_name is null or char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'Enter a display name (1-60 characters).';
  end if;

  select * into v_business from public.businesses b
  where b.id = p_business_id and b.is_active;
  if not found then
    raise exception 'Business not found.';
  end if;
  if not v_business.queue_open then
    raise exception 'Queue is paused.';
  end if;

  select * into v_service from public.services s
  where s.id = p_service_id and s.business_id = p_business_id and s.is_active;
  if not found then
    raise exception 'Service is not available.';
  end if;

  -- Idempotency: same key returns the original ticket, no duplicate entry.
  if p_idempotency_key is not null then
    select * into v_entry from public.queue_entries e
    where e.idempotency_key = p_idempotency_key
      and e.business_id = p_business_id
    limit 1;
    if found then
      select count(*)::int + 1 into v_position
      from public.queue_entries
      where business_id = p_business_id
        and status = 'WAITING'
        and sequence_number < v_entry.sequence_number;

      select coalesce(sum(s.duration_minutes), 0)::int into v_wait
      from public.queue_entries q
      join public.services s on s.id = q.service_id
      where q.business_id = p_business_id
        and q.status = 'WAITING'
        and q.sequence_number < v_entry.sequence_number;

      return jsonb_build_object(
        'id', v_entry.id,
        'ticket_number', v_entry.ticket_number,
        'access_token', v_entry.access_token,
        'status', v_entry.status,
        'position', v_position,
        'estimated_wait_minutes', v_wait,
        'duplicate', true
      );
    end if;
  end if;

  -- Insert with a temp ticket, then stamp the human ticket from the sequence.
  insert into public.queue_entries
    (business_id, service_id, display_name, ticket_number, status, idempotency_key)
  values
    (p_business_id, p_service_id, v_name,
    'TMP-' || encode(extensions.gen_random_bytes(8), 'hex'), 'WAITING', p_idempotency_key)
  returning * into v_entry;

  update public.queue_entries
  set ticket_number = 'Q-' || lpad(sequence_number::text, 4, '0')
  where id = v_entry.id
  returning * into v_entry;

  insert into public.queue_events (business_id, queue_entry_id, actor_user_id, event_type)
  values (p_business_id, v_entry.id, auth.uid(), 'ENTRY_CREATED');

  select count(*)::int + 1 into v_position
  from public.queue_entries
  where business_id = p_business_id
  and status = 'WAITING'
  and sequence_number < v_entry.sequence_number;

  select coalesce(sum(s.duration_minutes), 0)::int into v_wait
  from public.queue_entries q
  join public.services s on s.id = q.service_id
  where q.business_id = p_business_id
  and q.status = 'WAITING'
  and q.sequence_number < v_entry.sequence_number;

  return jsonb_build_object(
    'id', v_entry.id,
    'ticket_number', v_entry.ticket_number,
    'access_token', v_entry.access_token,
    'status', v_entry.status,
    'position', v_position,
    'estimated_wait_minutes', v_wait,
    'duplicate', false
  );
end;
$$;
