"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/shared/utils/cn";
import Card from "@/shared/components/Card";
import DataTable from "@/shared/components/DataTable";
import Avatar from "@/shared/components/Avatar";
import Toggle from "@/shared/components/Toggle";
import Select from "@/shared/components/Select";
import Button from "@/shared/components/Button";
import { NotificationService } from "@/shared/services/NotificationService";

interface AdminUser {
  id: string;
  email: string;
  name: string;
  avatar_url: string | null;
  provider: string;
  role: string;
  created_at: string;
  last_login_at: string | null;
  is_active: boolean;
}

export default function AdminUsersTab() {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (data.users) {
        setUsers(data.users);
      }
    } catch (error) {
      console.error("Failed to fetch users", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleUpdateUser = async (userId: string, updates: any) => {
    setUpdatingId(userId);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, ...updates }),
      });

      const data = await res.json();
      if (data.success) {
        NotificationService.success(t("successUpdate"));
        fetchUsers();
      } else {
        NotificationService.error(data.error || t("errorUpdate"));
      }
    } catch (error) {
      NotificationService.error(t("errorUpdate"));
    } finally {
      setUpdatingId(null);
    }
  };

  const columns = [
    { key: "user", label: t("user") },
    { key: "provider", label: t("provider") },
    { key: "role", label: t("role") },
    { key: "status", label: t("status") },
    { key: "last_login", label: t("lastLogin") },
  ];

  const renderCell = (user: any, column: any) => {
    const adminUser = user as AdminUser;

    switch (column.key) {
      case "user":
        return (
          <div className="flex items-center gap-3 py-1">
            <Avatar
              src={adminUser.avatar_url || ""}
              name={adminUser.name || adminUser.email}
              size="sm"
            />
            <div className="flex flex-col">
              <span className="font-medium text-text-main truncate max-w-[150px]">
                {adminUser.name || "N/A"}
              </span>
              <span className="text-[10px] text-text-muted truncate max-w-[150px]">
                {adminUser.email}
              </span>
            </div>
          </div>
        );
      case "provider":
        return (
          <div className="flex items-center gap-2 capitalize text-text-muted text-[11px]">
            <span className="material-symbols-outlined text-[14px]">
              {adminUser.provider === "google" ? "login" : "login"}
            </span>
            {adminUser.provider}
          </div>
        );
      case "role":
        return (
          <div className="w-28">
            <Select
              value={adminUser.role}
              onChange={(val) => handleUpdateUser(adminUser.id, { role: val })}
              options={[
                { value: "admin", label: t("admin") },
                { value: "editor", label: t("editor") },
                { value: "viewer", label: t("viewer") },
              ]}
              disabled={updatingId === adminUser.id}
              size="sm"
            />
          </div>
        );
      case "status":
        return (
          <Toggle
            checked={adminUser.is_active}
            onChange={(checked) =>
              handleUpdateUser(adminUser.id, { action: checked ? "reactivate" : "deactivate" })
            }
            disabled={updatingId === adminUser.id}
          />
        );
      case "last_login":
        return (
          <span className="text-text-muted text-[10px]">
            {adminUser.last_login_at ? new Date(adminUser.last_login_at).toLocaleString() : "Never"}
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Card className="overflow-hidden border-none bg-white/5 backdrop-blur-xl">
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-xl font-bold text-text-main flex items-center gap-2">
                <span className="material-symbols-outlined text-primary">group</span>
                {t("usersTitle")}
              </h2>
              <p className="text-sm text-text-muted mt-1">{t("usersDescription")}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchUsers}
              disabled={loading}
              className="flex items-center gap-2"
            >
              <span className={cn("material-symbols-outlined text-sm", loading && "animate-spin")}>
                refresh
              </span>
              {tCommon ? tCommon("refresh") : "Refresh"}
            </Button>
          </div>

          <div className="rounded-xl border border-white/5 bg-black/20 overflow-hidden">
            <DataTable
              columns={columns}
              data={users}
              renderCell={renderCell}
              loading={loading}
              emptyMessage={t("noUsers")}
              maxHeight="600px"
            />
          </div>
        </div>
      </Card>
    </div>
  );
}
