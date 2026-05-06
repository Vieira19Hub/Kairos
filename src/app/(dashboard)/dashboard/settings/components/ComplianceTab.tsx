"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, DataTable, FilterBar, ColumnToggle } from "@/shared/components";
import { useNotificationStore } from "@/store/notificationStore";
import { useTranslations } from "next-intl";

interface AuditEntry {
  id: number;
  timestamp: string;
  actorEmail: string | null;
  action: string;
  resource: string;
  result: "SUCCESS" | "FAILURE" | "WARNING";
  severity: string;
  metadata: Record<string, unknown> | null;
}

interface KeyStatus {
  keyId: string;
  provider: string;
  expiresAt: string | null;
  daysUntilExpiry: number | null;
  status: "ok" | "expiring_soon" | "expired" | "no_ttl";
}

const SEVERITY_COLORS: Record<string, string> = {
  DEBUG: "text-gray-400",
  INFO: "text-blue-400",
  WARNING: "text-yellow-400",
  ERROR: "text-red-400",
  CRITICAL: "text-red-600 font-bold",
};

const RESULT_BADGES: Record<string, string> = {
  SUCCESS: "bg-green-100 text-green-800",
  FAILURE: "bg-red-100 text-red-800",
  WARNING: "bg-yellow-100 text-yellow-800",
};

const KEY_STATUS_BADGES: Record<string, string> = {
  ok: "bg-green-100 text-green-800",
  expiring_soon: "bg-yellow-100 text-yellow-800",
  expired: "bg-red-100 text-red-800",
  no_ttl: "bg-gray-100 text-gray-600",
};

export default function ComplianceTab() {
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>([]);
  const [keyStatuses, setKeyStatuses] = useState<KeyStatus[]>([]);
  const [activeSection, setActiveSection] = useState<"audit" | "keys" | "gdpr">("audit");
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [visibleCols, setVisibleCols] = useState({
    timestamp: true,
    action: true,
    actor: true,
    details: true,
  });
  const [gdprUserId, setGdprUserId] = useState("");
  const [gdprResult, setGdprResult] = useState<{ type: "success" | "error"; msg: string } | null>(
    null
  );

  const notify = useNotificationStore();
  const t = useTranslations("settings");

  useEffect(() => {
    fetchData();
  }, [activeSection]);

  async function fetchData() {
    setLoading(true);
    try {
      if (activeSection === "audit") {
        const r = await fetch("/api/admin/audit?limit=100");
        const data = await r.json();
        setAuditLogs(Array.isArray(data.entries) ? data.entries : []);
      } else if (activeSection === "keys") {
        const r = await fetch("/api/admin/keys/ttl");
        const data = await r.json();
        setKeyStatuses(Array.isArray(data.keys) ? data.keys : []);
      }
    } catch {
    } finally {
      setLoading(false);
    }
  }

  const allColumns = [
    { key: "timestamp", label: t("time") },
    { key: "action", label: t("action") },
    { key: "actor", label: t("actor") },
    { key: "details", label: t("details") },
  ];

  const actionOptions = [...new Set(auditLogs.map((l) => l.action).filter(Boolean))];
  const actorOptions = [...new Set(auditLogs.map((l) => l.actorEmail).filter(Boolean))];

  const filtered = auditLogs.filter((l) => {
    if (search) {
      const q = search.toLowerCase();
      const matchesSearch =
        l.action?.toLowerCase().includes(q) ||
        l.actorEmail?.toLowerCase().includes(q) ||
        (l.metadata && JSON.stringify(l.metadata).toLowerCase().includes(q));
      if (!matchesSearch) return false;
    }
    if (filters.action && l.action !== filters.action) return false;
    if (filters.actor && l.actorEmail !== filters.actor) return false;
    return true;
  });

  const columns = allColumns.filter((c) => visibleCols[c.key]);

  const handleToggleCol = useCallback((key: string) => {
    setVisibleCols((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const renderCell = useCallback(
    (row: AuditEntry, col: { key: string; label: string }) => {
      switch (col.key) {
        case "timestamp":
          return (
            <span className="font-mono text-xs text-text-muted whitespace-nowrap">
              {row.timestamp ? new Date(row.timestamp).toLocaleString() : "—"}
            </span>
          );
        case "action":
          return (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-accent/10 text-accent">
              {row.action || "—"}
            </span>
          );
        case "actor":
          return (
            <span className="text-text-main">{row.actorEmail || "system"}</span>
          );
        case "details":
          return (
            <span className="text-text-muted text-xs max-w-xs truncate block">
              {row.metadata ? JSON.stringify(row.metadata) : "—"}
            </span>
          );
        default:
          return (row as Record<string, unknown>)[col.key] || "—";
      }
    },
    []
  );

  async function handleGdprExport() {
    if (!gdprUserId) return;
    window.open(`/api/admin/gdpr/export?userId=${gdprUserId}`, "_blank");
  }

  async function handleGdprErase() {
    if (!gdprUserId) return;
    if (
      !confirm(
        `Tem a certeza que quer anonimizar os dados do utilizador ${gdprUserId}? Esta acção é irreversível.`
      )
    )
      return;
    const r = await fetch("/api/admin/gdpr/erase", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: gdprUserId, confirm: "ERASE_USER_DATA" }),
    });
    const data = await r.json();
    setGdprResult({
      type: data.success ? "success" : "error",
      msg: data.success ? data.message : data.error,
    });
  }

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-text-main flex items-center gap-2">
          <span className="material-symbols-outlined text-[20px]">policy</span>
          {t("auditLog")}
        </h3>

        <div className="flex gap-2">
          {(["audit", "keys", "gdpr"] as const).map((s) => (
            <button
              key={s}
              onClick={() => setActiveSection(s)}
              className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                activeSection === s
                  ? "bg-primary text-primary-foreground"
                  : "bg-accent/10 text-accent hover:bg-accent/20"
              }`}
            >
              {s === "audit" ? t("auditLog") : s === "keys" ? t("keyTTL") : "GDPR"}
            </button>
          ))}
        </div>
      </div>

      {activeSection === "audit" && (
        <>
          <FilterBar
            searchValue={search}
            onSearchChange={setSearch}
            placeholder={t("searchAuditLogs")}
            filters={[
              { key: "action", label: t("action"), options: actionOptions },
              { key: "actor", label: t("actor"), options: actorOptions },
            ]}
            activeFilters={filters}
            onFilterChange={(key, val) =>
              setFilters((prev) => {
                const next = { ...prev };
                if (val) next[key] = val;
                else delete next[key];
                return next;
              })
            }
          >
            {null}
          </FilterBar>

          <DataTable
            columns={columns}
            data={filtered}
            renderCell={renderCell}
            loading={loading}
            maxHeight="400px"
            emptyIcon="📋"
            emptyMessage={t("noAuditEvents")}
          />
        </>
      )}

      {activeSection === "keys" && (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground mb-3">
            {t("keyTTLMigration")}
          </p>
          {loading ? (
            <p className="text-sm text-muted-foreground">{t("loading")}</p>
          ) : keyStatuses.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("noKeysConfigured")}</p>
          ) : (
            <div className="grid gap-3">
              {keyStatuses.map((key) => (
                <div
                  key={key.keyId}
                  className="border rounded p-4 flex items-center justify-between"
                >
                  <div>
                    <div className="font-medium capitalize">{key.provider}</div>
                    <div className="text-xs text-muted-foreground mt-1">
                      {key.expiresAt
                        ? `${t("expires")}: ${new Date(key.expiresAt).toLocaleDateString()}`
                        : t("noTTL")}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {key.daysUntilExpiry !== null && (
                      <span className="text-sm text-muted-foreground">
                        {key.daysUntilExpiry}d {t("remaining")}
                      </span>
                    )}
                    <span
                      className={`px-2 py-1 rounded text-xs font-medium ${
                        KEY_STATUS_BADGES[key.status] ?? ""
                      }`}
                    >
                      {key.status === "ok"
                        ? t("ok")
                        : key.status === "expiring_soon"
                        ? t("expiringSoon")
                        : key.status === "expired"
                        ? t("expired")
                        : t("noTTL")}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeSection === "gdpr" && (
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">{t("userId")}</label>
            <input
              type="text"
              value={gdprUserId}
              onChange={(e) => setGdprUserId(e.target.value)}
              placeholder="ex: abc123-..."
              className="w-full border rounded px-3 py-2 text-sm"
            />
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleGdprExport}
              disabled={!gdprUserId}
              className="px-4 py-2 text-sm bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50"
            >
              {t("exportData")} (GDPR Art. 15)
            </button>
            <button
              onClick={handleGdprErase}
              disabled={!gdprUserId}
              className="px-4 py-2 text-sm bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-50"
            >
              {t("eraseData")} (GDPR Art. 17)
            </button>
          </div>
          {gdprResult && (
            <div
              className={`text-sm p-3 rounded ${
                gdprResult.type === "success"
                  ? "bg-green-50 text-green-800"
                  : "bg-red-50 text-red-800"
              }`}
            >
              {gdprResult.msg}
            </div>
          )}
          <div className="text-xs text-muted-foreground bg-muted p-3 rounded">
            <strong>{t("retentionPolicy")}:</strong> {t("retentionPolicyDesc")}
          </div>
        </div>
      )}
    </Card>
  );
}