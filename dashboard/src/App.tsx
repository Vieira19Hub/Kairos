import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Zap,
  Globe,
  Cpu,
  Server,
  Activity,
  ChevronUp,
  Lock,
  Unlock,
  BarChart3,
} from "lucide-react";

interface Stats {
  currentGateway: string;
  savings: string;
  successRate: string;
  lastIntent: string;
}

const OmniRouteHUD: React.FC = () => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [lockedProvider, setLockedProvider] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats>({
    currentGateway: "Gemini Flash",
    savings: "0",
    successRate: "100%",
    lastIntent: "IDLE",
  });

  const [health, setHealth] = useState<any[]>([]);

  const fetchHealth = () => {
    fetch("http://localhost:20128/api/health")
      .then((res) => res.json())
      .then(setHealth)
      .catch((e) => console.error("[HUD] Health sync failed:", e));
  };

  const fetchStats = () => {
    fetch("http://localhost:20128/api/stats/hud")
      .then((res) => res.json())
      .then((data) => {
        if (!data.error) {
          setStats(data);
        }
      })
      .catch((e) => console.error("[HUD] Stats sync failed:", e));
  };

  useEffect(() => {
    fetchHealth();
    fetchStats();
    const interval = setInterval(() => {
      fetchHealth();
      fetchStats();
    }, 15000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetch("http://localhost:20128/api/config/override")
      .then((res) => res.json())
      .then((config) => {
        if (config.routingOverride) {
          setLockedProvider(config.routingOverride);
        }
      })
      .catch((e) => console.error("[HUD] Initial sync failed:", e));
  }, []);

  const toggleLock = async (provider: string) => {
    const newProvider = lockedProvider === provider ? null : provider;
    setLockedProvider(newProvider);

    try {
      await fetch("http://localhost:20128/api/config/override", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: newProvider }),
      });
      console.log(`[HUD] Override synced: ${newProvider}`);
    } catch (e) {
      console.error("[HUD] Failed to sync override:", e);
    }
  };

  const handleFix = async (provider: string) => {
    try {
      const res = await fetch("http://localhost:20128/api/health/remediate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider }),
      });
      const data = await res.json();
      if (data.command) {
        alert(`Execute este comando para corrigir ${provider}:\n\n${data.command}`);
      }
    } catch (e) {
      console.error("[HUD] Remediation failed:", e);
    }
  };

  return (
    <div className="fixed bottom-6 left-6 z-50 font-sans antialiased text-white">
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="mb-2 w-72 rounded-xl border border-white/10 bg-black/60 backdrop-blur-xl p-4 shadow-2xl"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <Zap size={14} className="text-yellow-400" />
                  <span className="text-sm font-bold text-white">OmniRoute HUD</span>
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <span className="text-[10px] text-slate-400">Gateway:</span>
                  <span className="text-[10px] font-medium text-yellow-400">
                    {stats.currentGateway}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <BarChart3 size={14} className="text-slate-400" />
                <span className="text-[10px] text-slate-300">{stats.lastIntent}</span>
              </div>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-white/5 bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Economia</div>
                <div className="text-lg font-bold text-green-400">{stats.savings}</div>
              </div>
              <div className="rounded-lg border border-white/5 bg-white/5 p-2">
                <div className="text-[10px] text-slate-400">Taxa Sucesso</div>
                <div className="text-lg font-bold text-blue-400">{stats.successRate}</div>
              </div>
            </div>

            <div className="space-y-1">
              {health.map((h: any) => {
                const name = h.provider || h.name || "Unknown";
                const isLocked = lockedProvider === name;
                const status = h.status || "offline";
                const color = isLocked
                  ? "text-accent"
                  : status === "online"
                    ? "text-green-400"
                    : "text-red-400";
                return (
                  <div
                    key={name}
                    className="flex items-center justify-between rounded-lg border border-transparent bg-white/5 p-2 transition-all hover:bg-white/10"
                  >
                    <div className="flex items-center gap-2">
                      <Globe size={10} className={isLocked ? "text-accent" : color} />
                      <span className={isLocked ? "font-bold text-white" : "text-slate-300"}>
                        {name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {h.status === "missing" && !isLocked && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleFix(name);
                          }}
                          className="rounded border border-red-500/30 bg-red-500/20 px-1 py-0.5 text-[8px] text-red-400 transition-colors hover:bg-red-500/40"
                        >
                          FIX
                        </button>
                      )}
                      <span className={isLocked ? "text-accent" : color}>
                        {isLocked ? "LOCKED" : status.toUpperCase()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="flex items-center gap-2 rounded-full border border-white/20 bg-black/60 px-3 py-2 text-sm font-medium text-white backdrop-blur-xl transition-all hover:bg-white/10"
      >
        <Zap size={16} className="text-yellow-400" />
        <span className="text-xs">OmniRoute</span>
        <ChevronUp size={14} className={`transition-transform ${isExpanded ? "rotate-180" : ""}`} />
      </button>
    </div>
  );
};

export default OmniRouteHUD;
