import { createFileRoute } from '@tanstack/react-router';
import { getHealthStatusServerFn } from '../lib/server/health';

export const Route = createFileRoute('/health')({
  loader: () => getHealthStatusServerFn(),
  component: HealthRoute,
});

function HealthRoute() {
  const data = Route.useLoaderData();
  return (
    <pre className="p-6 font-mono text-xs text-zinc-900">
      {JSON.stringify(data, null, 2)}
    </pre>
  );
}
