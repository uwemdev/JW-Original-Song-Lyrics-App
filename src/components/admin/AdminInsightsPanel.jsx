import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Activity,
  ToggleLeft,
  ToggleRight,
  History,
  RefreshCw,
  AlertCircle,
  BarChart3,
} from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { logAdminAction } from '../../lib/adminAudit';

export default function AdminInsightsPanel() {
  const [retention, setRetention] = useState(null);
  const [flags, setFlags] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [togglingKey, setTogglingKey] = useState(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setMigrationMissing(false);
    try {
      const [retRes, flagsRes, logsRes] = await Promise.all([
        supabase.rpc('get_admin_retention_stats'),
        supabase.from('app_feature_flags').select('*').order('key'),
        supabase
          .from('admin_audit_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(20),
      ]);

      if (retRes.error || flagsRes.error || logsRes.error) {
        const msg =
          retRes.error?.message ||
          flagsRes.error?.message ||
          logsRes.error?.message ||
          '';
        if (
          msg.includes('does not exist') ||
          msg.includes('Could not find the function') ||
          msg.includes('schema cache')
        ) {
          setMigrationMissing(true);
        }
      }

      if (!retRes.error && retRes.data) setRetention(retRes.data);
      if (!flagsRes.error && Array.isArray(flagsRes.data)) setFlags(flagsRes.data);
      if (!logsRes.error && Array.isArray(logsRes.data)) setAuditLogs(logsRes.data);
    } catch (err) {
      console.warn('AdminInsightsPanel load error:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleToggleFlag = async (flag) => {
    const nextValue = !flag.is_enabled;
    setTogglingKey(flag.key);
    try {
      const { error } = await supabase
        .from('app_feature_flags')
        .update({ is_enabled: nextValue, updated_at: new Date().toISOString() })
        .eq('key', flag.key);

      if (error) throw error;

      setFlags((prev) =>
        prev.map((f) => (f.key === flag.key ? { ...f, is_enabled: nextValue } : f))
      );

      await logAdminAction({
        action: 'toggle_flag',
        entityType: 'feature_flag',
        entityId: flag.key,
        summary: `${nextValue ? 'Enabled' : 'Disabled'} "${flag.label}"`,
        metadata: { key: flag.key, is_enabled: nextValue },
      });

      const { data: freshLogs } = await supabase
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(20);
      if (Array.isArray(freshLogs)) setAuditLogs(freshLogs);
    } catch (err) {
      console.error('Failed to toggle feature flag:', err);
    } finally {
      setTogglingKey(null);
    }
  };

  return (
    <div className="space-y-6 mt-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold text-white">
            Retention, Feature Flags &amp; Activity Log
          </h2>
          <p className="text-xs text-slate-400">
            Server-side SQL aggregation (no 1,000-row cap)
          </p>
        </div>
        <button
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 transition disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {migrationMissing && (
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            Run migration <code className="px-1 py-0.5 rounded bg-black/30">supabase/migrations/16_admin_rpc_flags_audit.sql</code> in your Supabase SQL Editor to enable server-side retention RPCs, remote feature flags, and audit logs.
          </div>
        </div>
      )}

      {/* 1. Retention & Active Users (DAU / WAU / MAU) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            DAU (24h)
          </div>
          <div className="text-2xl font-bold text-white">
            {retention ? Number(retention.dau).toLocaleString() : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Users className="w-3.5 h-3.5 text-sky-400" />
            WAU (7d)
          </div>
          <div className="text-2xl font-bold text-white">
            {retention ? Number(retention.wau).toLocaleString() : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <Users className="w-3.5 h-3.5 text-violet-400" />
            MAU (30d)
          </div>
          <div className="text-2xl font-bold text-white">
            {retention ? Number(retention.mau).toLocaleString() : '—'}
          </div>
        </div>
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
            <BarChart3 className="w-3.5 h-3.5 text-amber-400" />
            Total Devices
          </div>
          <div className="text-2xl font-bold text-white">
            {retention ? Number(retention.total_devices).toLocaleString() : '—'}
          </div>
        </div>
      </div>

      {/* Top Categories by Plays */}
      {retention?.top_categories?.length > 0 && (
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-3">
            Top Categories by Plays (All-Time)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {retention.top_categories.map((cat) => (
              <div
                key={cat.category_name}
                className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/5 border border-white/5 text-xs"
              >
                <span className="text-slate-200 truncate pr-2">
                  {cat.category_name}
                </span>
                <span className="font-semibold text-violet-300 shrink-0">
                  {Number(cat.play_count).toLocaleString()} plays
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 2. Remote Feature Flags */}
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <h3 className="text-sm font-semibold text-white mb-3">
            Remote Feature Flags
          </h3>
          {flags.length === 0 ? (
            <p className="text-xs text-slate-400">
              No feature flags loaded yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {flags.map((flag) => (
                <div
                  key={flag.key}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-white/5 border border-white/5"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">
                      {flag.label}
                    </div>
                    {flag.description && (
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {flag.description}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => handleToggleFlag(flag)}
                    disabled={togglingKey === flag.key}
                    className="shrink-0 disabled:opacity-50"
                    title={flag.is_enabled ? 'Disable flag' : 'Enable flag'}
                  >
                    {flag.is_enabled ? (
                      <ToggleRight className="w-8 h-8 text-emerald-400" />
                    ) : (
                      <ToggleLeft className="w-8 h-8 text-slate-500" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 3. Admin Activity / Audit Log */}
        <div className="p-4 rounded-xl bg-[#161327] border border-white/10">
          <div className="flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-white">
              Admin Activity Log
            </h3>
          </div>
          {auditLogs.length === 0 ? (
            <p className="text-xs text-slate-400">
              No recent admin activity recorded yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2.5 rounded-lg bg-white/5 border border-white/5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-white">
                      {log.summary}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/20 text-violet-300 shrink-0">
                      {log.entity_type}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-400 mt-1">
                    <span>{log.actor_email || 'Admin'}</span>
                    <span>
                      {new Date(log.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
