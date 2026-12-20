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
import { supabase } from '../../lib/supabase';
import { logAdminAction } from '../../lib/adminAudit';

export default function AdminInsightsPanel({ onStatsRefresh } = {}) {
  const [retention, setRetention] = useState(null);
  const [flags, setFlags] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [migrationMissing, setMigrationMissing] = useState(false);
  const [togglingKey, setTogglingKey] = useState(null);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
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

    // Debounced live refresh so bursts of plays don't spam the RPC
    let debounceTimer = null;
    const scheduleRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        loadAll(true);
        onStatsRefresh?.();
      }, 1000);
    };

    // Fallback silent poll every 15s in case WebSocket is blocked by network/VPN
    const pollTimer = setInterval(() => {
      loadAll(true);
      onStatsRefresh?.();
    }, 15000);

    const channel = supabase
      .channel('admin-insights-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'app_song_events' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'app_feature_flags' },
        scheduleRefresh
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'admin_audit_logs' },
        scheduleRefresh
      )
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      clearInterval(pollTimer);
      supabase.removeChannel(channel);
    };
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

  const kpis = [
    {
      label: 'DAU (24h)',
      value: retention ? Number(retention.dau).toLocaleString() : '—',
      icon: <Activity size={20} color="#10b981" />,
      bg: 'rgba(16, 185, 129, 0.14)',
    },
    {
      label: 'WAU (7d)',
      value: retention ? Number(retention.wau).toLocaleString() : '—',
      icon: <Users size={20} color="#3b82f6" />,
      bg: 'rgba(59, 130, 246, 0.14)',
    },
    {
      label: 'MAU (30d)',
      value: retention ? Number(retention.mau).toLocaleString() : '—',
      icon: <Users size={20} color="#a78bfa" />,
      bg: 'rgba(139, 92, 246, 0.16)',
    },
    {
      label: 'Total Devices',
      value: retention ? Number(retention.total_devices).toLocaleString() : '—',
      icon: <BarChart3 size={20} color="#f59e0b" />,
      bg: 'rgba(245, 158, 11, 0.14)',
    },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', marginTop: '24px' }}>
      {/* Header Row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <div style={{ fontSize: '16px', fontWeight: 700, color: '#ffffff' }}>
            Retention, Feature Flags &amp; Activity Log
          </div>
          <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' }}>
            Server-side SQL aggregation (no 1,000-row cap)
          </div>
        </div>
        <button
          onClick={() => loadAll(false)}
          disabled={loading}
          className="btn-admin-secondary"
          style={{ padding: '8px 14px', fontSize: '12px', gap: '6px' }}
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          <span>Refresh</span>
        </button>
      </div>

      {migrationMissing && (
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            padding: '12px 16px',
            borderRadius: '12px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.3)',
            color: '#fde68a',
            fontSize: '12px',
          }}
        >
          <AlertCircle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
          <div>
            Run migration <code style={{ padding: '1px 5px', borderRadius: '4px', background: 'rgba(0,0,0,0.3)' }}>supabase/migrations/16_admin_rpc_flags_audit.sql</code> in your Supabase SQL Editor to enable server-side retention RPCs, remote feature flags, and audit logs.
          </div>
        </div>
      )}

      {/* 1. Retention KPI Cards */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
          gap: '16px',
        }}
      >
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className="admin-card"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '14px',
              padding: '18px 20px',
              margin: 0,
            }}
          >
            <div
              style={{
                width: '44px',
                height: '44px',
                borderRadius: '12px',
                background: kpi.bg,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {kpi.icon}
            </div>
            <div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#ffffff', lineHeight: 1.15 }}>
                {kpi.value}
              </div>
              <div style={{ fontSize: '12px', color: 'rgba(255,255,255,0.5)', marginTop: '2px' }}>
                {kpi.label}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Top Categories by Plays */}
      {retention?.top_categories?.length > 0 && (
        <div className="admin-card" style={{ padding: '20px', margin: 0 }}>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: '#ffffff',
              marginBottom: '14px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Top Categories by Plays (All-Time)
          </div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: '12px',
            }}
          >
            {retention.top_categories.map((cat) => (
              <div
                key={cat.category_name}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '12px 16px',
                  borderRadius: '10px',
                  background: 'rgba(255,255,255,0.03)',
                  border: '1px solid rgba(255,255,255,0.07)',
                  fontSize: '13px',
                }}
              >
                <span style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', paddingRight: '10px' }}>
                  {cat.category_name}
                </span>
                <span style={{ color: '#a78bfa', fontWeight: 700, whiteSpace: 'nowrap' }}>
                  {Number(cat.play_count).toLocaleString()} plays
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. Feature Flags + 3. Activity Log */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '16px',
        }}
      >
        {/* Remote Feature Flags */}
        <div className="admin-card" style={{ padding: '20px', margin: 0 }}>
          <div
            style={{
              fontSize: '13px',
              fontWeight: 700,
              color: '#ffffff',
              marginBottom: '14px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            Remote Feature Flags
          </div>
          {flags.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.45)' }}>
              No feature flags loaded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {flags.map((flag) => (
                <div
                  key={flag.key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.07)',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: '#ffffff' }}>
                      {flag.label}
                    </div>
                    {flag.description && (
                      <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)', marginTop: '3px', lineHeight: 1.4 }}>
                        {flag.description}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => handleToggleFlag(flag)}
                    disabled={togglingKey === flag.key}
                    title={flag.is_enabled ? 'Disable flag' : 'Enable flag'}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      cursor: togglingKey === flag.key ? 'wait' : 'pointer',
                      padding: 0,
                      display: 'flex',
                      alignItems: 'center',
                      flexShrink: 0,
                      opacity: togglingKey === flag.key ? 0.5 : 1,
                    }}
                  >
                    {flag.is_enabled ? (
                      <ToggleRight size={32} color="#10b981" />
                    ) : (
                      <ToggleLeft size={32} color="#64748b" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Admin Activity Log */}
        <div className="admin-card" style={{ padding: '20px', margin: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              fontSize: '13px',
              fontWeight: 700,
              color: '#ffffff',
              marginBottom: '14px',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}
          >
            <History size={15} color="#a78bfa" />
            <span>Admin Activity Log</span>
          </div>
          {auditLogs.length === 0 ? (
            <div style={{ fontSize: '13px', color: 'rgba(255,255,255,0.45)' }}>
              No recent admin activity recorded yet.
            </div>
          ) : (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '8px',
                maxHeight: '290px',
                overflowY: 'auto',
              }}
            >
              {auditLogs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: 'rgba(255,255,255,0.03)',
                    border: '1px solid rgba(255,255,255,0.07)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#ffffff' }}>
                      {log.summary}
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '2px 7px',
                        borderRadius: '999px',
                        background: 'rgba(139, 92, 246, 0.18)',
                        color: '#c4b5fd',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {log.entity_type}
                    </span>
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '11px',
                      color: 'rgba(255,255,255,0.45)',
                      marginTop: '4px',
                    }}
                  >
                    <span>{log.actor_email || 'Admin'}</span>
                    <span>{new Date(log.created_at).toLocaleString()}</span>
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
