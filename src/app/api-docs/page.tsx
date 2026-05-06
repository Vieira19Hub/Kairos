import { openapiSpec } from "@/lib/openapi/spec";
import { ApiReference } from "@scalar/nextjs-api-reference";

export const dynamic = "force-static";

export default function ApiDocsPage() {
  return (
    <div className="min-h-screen bg-white">
      <ApiReference
        spec={{ content: JSON.stringify(openapiSpec) }}
        configuration={{
          theme: "scalar",
          pageTitle: "OmniRoute API Reference",
          showSidebar: true,
        }}
      />
    </div>
  );
}