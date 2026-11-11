-- 0009: Supabase Realtime for the tables the UI watches (SPEC section 11).
-- Realtime applies the same RLS, so each viewer only gets rows they may read.

do $$
declare
  v_table text;
begin
  foreach v_table in array array[
    'shipments', 'stages', 'fees', 'documents', 'document_files', 'adjustments', 'ledger_blocks'
  ] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    exception
      when duplicate_object then null; -- already published: running this again is fine
    end;
  end loop;
end
$$;
