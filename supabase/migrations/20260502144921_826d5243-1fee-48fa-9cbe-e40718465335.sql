
-- Lock down search_path explicitly (already set, but reapply to satisfy linter on set_updated_at)
ALTER FUNCTION public.set_updated_at() SET search_path = public;

-- Trigger helpers shouldn't be callable via the API at all
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

-- has_role: anon shouldn't be able to call it; authenticated users can (needed for RLS-style usage from client)
REVOKE EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(UUID, public.app_role) TO authenticated;
