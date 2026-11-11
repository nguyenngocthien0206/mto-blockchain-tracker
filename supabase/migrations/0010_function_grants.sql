-- 0010: who may call which function. Supabase lets anon and authenticated
-- execute every new function; take that back and grant only the RPCs.
-- Internal helpers (append_ledger, verify_ledger, apply_shipment_patch...)
-- stay callable only from inside the security definer RPCs.

revoke all on all functions in schema public from public, anon, authenticated;

-- Used inside RLS policies, so the querying user must be able to run them.
grant execute on function public.app_role() to authenticated;
grant execute on function public.can_read_shipment(uuid) to authenticated;
grant execute on function public.can_upload_document_file(text) to authenticated;
grant execute on function public.path_shipment_id(text) to authenticated;
grant execute on function public.path_stage_id(text) to authenticated;
-- Used by table CHECK constraints.
grant execute on function public.doc_types() to authenticated;
grant execute on function public.transport_mode_codes() to authenticated;

-- RPCs (SPEC section 10). Each one checks the caller's role itself.
grant execute on function public.set_user_role(uuid, text) to authenticated;
grant execute on function public.create_shipment(jsonb) to authenticated;
grant execute on function public.duplicate_shipment(uuid, uuid) to authenticated;
grant execute on function public.update_shipment_info(uuid, jsonb) to authenticated;
grant execute on function public.upsert_container(uuid, jsonb) to authenticated;
grant execute on function public.remove_container(uuid) to authenticated;
grant execute on function public.upsert_stage(uuid, jsonb) to authenticated;
grant execute on function public.remove_stage(uuid) to authenticated;
grant execute on function public.reorder_stages(uuid, uuid[]) to authenticated;
grant execute on function public.upsert_fee(uuid, jsonb) to authenticated;
grant execute on function public.remove_fee(uuid) to authenticated;
grant execute on function public.check_can_add_document(uuid, text) to authenticated;
grant execute on function public.add_document(uuid, text, text, text, date, text, jsonb, jsonb) to authenticated;
grant execute on function public.update_stage_note(uuid, text) to authenticated;
grant execute on function public.complete_stage(uuid, date, text) to authenticated;
grant execute on function public.confirm_stage(uuid) to authenticated;
grant execute on function public.reject_stage(uuid, text) to authenticated;
grant execute on function public.confirm_payment(uuid) to authenticated;
grant execute on function public.add_adjustment(uuid, text, text, text) to authenticated;
grant execute on function public.run_integrity_check() to authenticated;
grant execute on function public.saved_ledger_head() to authenticated;
grant execute on function public.demo_tamper(bigint, text) to authenticated;
grant execute on function public.demo_restore() to authenticated;
