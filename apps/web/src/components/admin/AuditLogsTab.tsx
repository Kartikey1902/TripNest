'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, ClipboardList, RefreshCw, ShieldAlert } from 'lucide-react';
import type { AdminAuditLogEntry } from '@tripnest/shared';
import { getSupabaseClient, isSupabaseConfigured } from '@/lib/supabase';

interface AuditLogsTabProps {
  isSuperAdmin: boolean;
  backendMode: 'supabase' | 'demo';
}

export function AuditLogsTab({ isSuperAdmin, backendMode }: AuditLogsTabProps) {
  const [logs, setLogs] = useState<AdminAuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchLogs = useCallback(async () => {
    if (!isSuperAdmin) {
      setLogs([]);
      return;
    }
    if (backendMode !== 'supabase' || !isSupabaseConfigured) {
      setLogs([]);
      setErrorMsg(null);
      return;
    }

    const client = getSupabaseClient();
    if (!client) return;

    setLoading(true);
    setErrorMsg(null);
    try {
      const { data, error } = await client
        .from('admin_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (error) {
        setErrorMsg(error.message);
        setLogs([]);
        return;
      }

      const mapped: AdminAuditLogEntry[] = (data ?? []).map((row) => ({
        id: String(row.id),
        adminUserId: row.admin_user_id ? String(row.admin_user_id) : null,
        action: String(row.action),
        entityType: String(row.entity_type),
        entityId: row.entity_id ? String(row.entity_id) : null,
        details: (row.details ?? {}) as Record<string, unknown>,
        createdAt: String(row.created_at),
      }));
      setLogs(mapped);
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin, backendMode]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  if (!isSuperAdmin) {
    return (
      <div className="mt-6 rounded-2xl border border-amber/50 bg-amber-soft p-8 text-center text-sm text-forest-dark">
        <ShieldAlert className="mx-auto h-8 w-8 text-amber" />
        <p className="mt-2 font-bold">Super-Admin Access Required</p>
        <p className="mt-1 text-xs">
          Audit logs are restricted strictly to accounts with <code>role = &apos;admin&apos;</code>{' '}
          in <code>public.admin_roles</code>. Editor accounts can manage destinations and images only.
        </p>
      </div>
    );
  }

  const badgeTone = (action: string) => {
    if (action.includes('delete')) return 'bg-red-50 text-red-700';
    if (action.includes('create')) return 'bg-emerald-50 text-emerald-800';
    if (action.includes('publish') || action.includes('archive')) return 'bg-sky-50 text-sky-800';
    return 'bg-sage text-forest';
  };

  return (
    <div className="mt-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-ink-muted">
          {backendMode === 'supabase'
            ? 'Showing the 100 most recent records from public.admin_audit_logs (super-admin only).'
            : 'Demo mode preview — live audit logs require Supabase.'}
        </p>
        <button
          type="button"
          onClick={() => void fetchLogs()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-forest hover:bg-sage"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {errorMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Could not load audit logs: {errorMsg}</span>
        </div>
      )}

      {logs.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center">
          <ClipboardList className="mx-auto h-10 w-10 text-amber" />
          <p className="mt-3 text-base font-bold text-forest">No audit events recorded yet</p>
          <p className="mt-1 text-sm text-ink-muted">
            Destination, image, and partner inquiry changes made in /admin will appear here.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-line text-left text-xs">
              <thead className="bg-sage font-semibold uppercase tracking-wider text-forest">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Entity</th>
                  <th className="px-4 py-3">Actor UID</th>
                  <th className="px-4 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line/60">
                {logs.map((entry) => (
                  <tr key={entry.id} className="align-top hover:bg-sand/40">
                    <td className="whitespace-nowrap px-4 py-3 text-ink-muted">
                      {new Date(entry.createdAt).toLocaleString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 font-bold ${badgeTone(
                          entry.action
                        )}`}
                      >
                        {entry.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink">
                      <span className="font-semibold">{entry.entityType}</span>
                      {entry.entityId && (
                        <span className="block font-mono text-[10px] text-ink-muted">
                          {entry.entityId.slice(0, 12)}
                          {entry.entityId.length > 12 ? '…' : ''}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] text-ink-muted">
                      {entry.adminUserId ? `${entry.adminUserId.slice(0, 8)}…` : '—'}
                    </td>
                    <td className="max-w-xs px-4 py-3">
                      <code className="block break-all rounded-lg bg-sand/60 px-2 py-1 text-[10px] text-ink-muted">
                        {JSON.stringify(entry.details)}
                      </code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
