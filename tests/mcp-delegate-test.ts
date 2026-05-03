import {
  handleDelegateTask,
  handleDiscoverGateways,
} from "../open-sse/mcp-server/tools/delegateTools.ts";

async function runTest() {
  console.log("🔍 Testing MCP Gateways Discovery...");
  const discovery = await handleDiscoverGateways();
  console.log(JSON.stringify(discovery, null, 2));

  console.log("\n🚀 Testing Task Delegation (Intent: Code)");
  const result = await handleDelegateTask({
    task: "Escreva uma função simples em python que soma dois números.",
    timeout: 10000, // 10s timeout
  });
  console.log(JSON.stringify(result, null, 2));
}

runTest().catch(console.error);
