create or replace function public.award_kid_points(
  selected_kid_id uuid,
  point_amount integer
)
returns void
language sql
security definer
set search_path = public
as $$
  update public.kids
  set points_balance = points_balance + greatest(point_amount, 0)
  where id = selected_kid_id
$$;
