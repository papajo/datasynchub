import "./db/connection"; // ensures schema is applied before the server accepts traffic
import { createApp } from "./app";

const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;

const app = createApp();
app.listen(PORT, () => {
  console.log(`DataSyncHub API listening on http://localhost:${PORT}`);
});
