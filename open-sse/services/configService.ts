import fs from "fs";
import path from "path";

const CONFIG_FILE = path.join(process.cwd(), ".omni-config.json");

interface OmniConfig {
  routingOverride: string | null;
}

const defaultConfig: OmniConfig = {
  routingOverride: null,
};

export const getOmniConfig = (): OmniConfig => {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const data = fs.readFileSync(CONFIG_FILE, "utf-8");
      return JSON.parse(data);
    }
  } catch (e) {
    console.error("Error reading omni config:", e);
  }
  return defaultConfig;
};

export const updateOmniConfig = (update: Partial<OmniConfig>) => {
  try {
    const current = getOmniConfig();
    const updated = { ...current, ...update };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2));
    return updated;
  } catch (e) {
    console.error("Error writing omni config:", e);
    return null;
  }
};
