import { createServer } from "node:http";

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { initRealtimeServer } from "./realtime/ws.js";

const app = createApp();
const server = createServer(app);

initRealtimeServer(server);

server.listen(env.API_PORT, () => {
  console.log(`API started on http://localhost:${env.API_PORT}`);
});
