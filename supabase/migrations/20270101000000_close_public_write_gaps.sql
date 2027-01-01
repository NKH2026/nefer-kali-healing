-- Visitors could add, replace or delete files in these buckets, and change stock counts.
-- After this, only administrators can change files and only the payment system can change stock.
-- Everyone can still see the pictures: the buckets stay public.

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and cmd in ('INSERT', 'UPDATE', 'DELETE')
      and concat(qual, with_check) ~ '''(blog-images|product-images|review-media|Events-Media|digital-products)'''
      and concat(qual, with_check) !~ 'is_admin'
  loop
    execute format('drop policy %I on storage.objects', p.policyname);
  end loop;
end $$;

-- This one let anyone list the paid downloads. Links already sent to buyers keep working.
drop policy if exists "Allow public reads from digital-products" on storage.objects;

drop policy if exists "Admins manage shop files" on storage.objects;
create policy "Admins manage shop files" on storage.objects for all to authenticated
  using (bucket_id in ('blog-images', 'product-images', 'review-media', 'Events-Media', 'digital-products') and public.is_admin())
  with check (bucket_id in ('blog-images', 'product-images', 'review-media', 'Events-Media', 'digital-products') and public.is_admin());

revoke execute on function public.decrement_inventory(uuid, uuid, integer) from public, anon, authenticated;
revoke execute on function public.increment_inventory(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.decrement_inventory(uuid, uuid, integer) to service_role;
grant execute on function public.increment_inventory(uuid, uuid, integer) to service_role;
