import { supabase } from './supabaseClient';

/**
 * Records an admin action in public.admin_audit_logs.
 * Fails silently if the migration has not been applied yet.
 */
export async function logAdminAction({ action, entityType, entityId = null, summary, metadata = {} }) {
  try {
    const { data: userData } = await supabase.auth.getUser();
    const actorEmail = userData?.user?.email || null;

    await supabase.from('admin_audit_logs').insert({
      action,
      entity_type: entityType,
      entity_id: entityId ? String(entityId) : null,
      summary,
      actor_email: actorEmail,
      metadata,
    });
  } catch (err) {
    // Non-blocking: don't break admin workflows if audit table is missing
    console.warn('Audit log skipped:', err?.message || err);
  }
}
