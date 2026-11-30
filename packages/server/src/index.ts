import http from 'node:http';
import path from 'node:path';
import { config as loadDotenv } from 'dotenv';
import { createAgentRelayServer } from './app.js';

loadDotenv({ path: path.resolve(process.cwd(), '../../.env'), quiet: true });
loadDotenv({ quiet: true });

const port = Number(process.env.PORT ?? 8787);
const host = process.env.HOST ?? '127.0.0.1';

async function main(): Promise<void> {
  const container = await createAgentRelayServer();
  const server = http.createServer(container.app);
  container.realtime.attach(server);

  server.listen(port, host, () => {
    const ai = container.aiRegistry.getStatus();
    console.log(
      `[agent-relay-server] Listening on http://${host}:${port} (db=${container.db.dialect}, ai=${ai.activeProvider}:${ai.mode})`
    );
  });

  const shutdown = async () => {
    server.close();
    await container.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[agent-relay-server] Fatal startup error:', err);
  process.exit(1);
});
