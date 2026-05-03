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

// --- Types ---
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
    savings: "1.2M",
    successRate: "98.4%",
    lastIntent: "CODE",
  });

  const [health, setHealth] = useState<any[]>([]);

  // Sync health status
  const fetchHealth = () => {
    fetch("http://localhost:20128/api/health")
      .then((res) => res.json())
      .then(setHealth)
      .catch((e) => console.error("[HUD] Health sync failed:", e));
  };

  useEffect(() => {
    fetchHealth();
    const interval = setInterval(fetchHealth, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, []);

  // Sync initial state from server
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

  return (
    <div className="fixed bottom-6 left-6 z-50 font-sans antialiased text-white">
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="mb-4 w-80 glass-panel p-5 border border-white/10 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-white/5">
              <div className="flex flex-col">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                  Manual Override
                </span>
                <span className="text-[8px] text-slate-600">Click to lock a provider</span>
              </div>
              <Activity
                size={14}
                className={lockedProvider ? "text-accent animate-pulse" : "text-primary opacity-50"}
              />
            </div>

            <div className="space-y-2">
              {["OmniRoute", "OpenRouter", "KiloCode", "Ollama"].map((name) => {
                const h = health.find((item) => item.name === name);
                const icons: any = {
                  OmniRoute: <Zap size={14} />,
                  OpenRouter: <Globe size={14} />,
                  KiloCode: <Cpu size={14} />,
                  Ollama: <Server size={14} />,
                };
                const colors: any = {
                  OmniRoute: "text-primary",
                  OpenRouter: "text-purple-400",
                  KiloCode: "text-orange-400",
                  Ollama: "text-emerald-400",
                };

                return (
                  <GatewayRow
                    key={name}
                    name={name}
                    status={h?.status || "checking..."}
                    color={colors[name]}
                    icon={icons[name]}
                    isLocked={lockedProvider === name}
                    healthStatus={h?.status}
                    onClick={() => toggleLock(name)}
                  />
                );
              })}
            </div>

            <div className="mt-6 pt-4 border-t border-white/5 grid grid-cols-2 gap-4 text-center">
              <div>
                <p className="text-[8px] text-slate-500 uppercase font-bold tracking-tighter">
                  Total Savings
                </p>
                <p className="text-sm font-black text-accent">{stats.savings}</p>
              </div>
              <div>
                <p className="text-[8px] text-slate-500 uppercase font-bold tracking-tighter">
                  Reliability
                </p>
                <p className="text-sm font-black text-primary">{stats.successRate}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => setIsExpanded(!isExpanded)}
        className={`glass-panel flex items-center gap-4 px-5 py-3 pr-4 border transition-all duration-300 shadow-xl group ${
          lockedProvider
            ? "border-accent/50 bg-accent/5"
            : "border-white/20 hover:border-primary/50"
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="relative">
            <div
              className={`absolute inset-0 blur-md rounded-full animate-pulse ${lockedProvider ? "bg-accent/40" : "bg-primary/20"}`}
            />
            <div
              className={`relative p-2 rounded-lg transition-colors ${lockedProvider ? "bg-accent/20 text-accent" : "bg-primary/20 text-primary"}`}
            >
              {lockedProvider ? <Lock size={18} /> : <BarChart3 size={20} />}
            </div>
          </div>
          <div className="text-left">
            <p className="text-[10px] font-bold text-slate-500 leading-tight uppercase tracking-tighter">
              {lockedProvider ? "Manual Mode" : "Smart Routing"}
            </p>
            <p className="text-sm font-black tracking-tight flex items-center gap-2">
              {lockedProvider || stats.currentGateway}
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full ${lockedProvider ? "bg-accent" : "bg-primary"}`}
              />
            </p>
          </div>
        </div>

        <div className="h-8 w-[1px] bg-white/10 mx-1" />

        <div className="flex flex-col items-end">
          <span
            className={`text-[9px] font-black ${lockedProvider ? "text-accent" : "text-primary"}`}
          >
            {stats.lastIntent}
          </span>
          <ChevronUp
            size={16}
            className={`text-slate-500 transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
          />
        </div>
      </motion.button>
    </div>
  );
};

interface GatewayRowProps {
  name: string;
  status: string;
  color: string;
  icon: React.ReactNode;
  isLocked: boolean;
  healthStatus?: "online" | "offline" | "missing";
  onClick: () => void;
}

const GatewayRow: React.FC<GatewayRowProps> = ({
  name,
  status,
  color,
  icon,
  isLocked,
  healthStatus,
  onClick,
}) => {
  const statusColor =
    healthStatus === "online"
      ? "bg-primary"
      : healthStatus === "offline"
        ? "bg-orange-500"
        : "bg-red-500";

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center justify-between p-2 rounded-lg transition-all duration-200 group/row ${
        isLocked
          ? "bg-white/10 border border-white/20"
          : "hover:bg-white/5 border border-transparent"
      }`}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
        <div
          className={`${isLocked ? "text-accent" : color} opacity-80 group-hover/row:scale-110 transition-transform`}
        >
          {icon}
        </div>
        <span className={isLocked ? "text-white font-bold" : ""}>{name}</span>
        <span className={`w-1 h-1 rounded-full ${statusColor}`} />
      </div>
      <div className="flex items-center gap-2">
        <span className={`${isLocked ? "text-accent" : color} text-[10px] font-bold uppercase`}>
          {isLocked ? "LOCKED" : status}
        </span>
        {isLocked ? (
          <Lock size={10} className="text-accent" />
        ) : (
          <Unlock size={10} className="text-slate-600 opacity-0 group-hover/row:opacity-100" />
        )}
      </div>
    </button>
  );
};

const App: React.FC = () => {
  return (
    <div className="w-full h-screen bg-transparent pointer-events-none overflow-hidden relative">
      <div className="absolute inset-0 pointer-events-auto">
        <div className="w-full h-full bg-[#050505] opacity-20 absolute inset-0 -z-10" />
        <div className="p-20 text-slate-800 pointer-events-none select-none opacity-5">
          <h1 className="text-8xl font-black italic uppercase">OmniRoute Context</h1>
          <p className="text-xl">O monitoramento minimalista que acompanha seu workflow.</p>
        </div>
        <OmniRouteHUD />
      </div>
    </div>
  );
};

export default App;
