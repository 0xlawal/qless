import express from "express";
import cors from "cors";
import { env } from "./env";
import businesses from "./routes/businesses";
import services from "./routes/services";
import queue from "./routes/queue";
import appointments from "./routes/appointments";
import team from "./routes/team";
import hours from "./routes/hours";
import analytics from "./routes/analytics";
import pub from "./routes/public";

const app = express();
app.use(express.json());
app.use(
  cors({
    origin: env.FRONTEND_URL.split(",").map((s) => s.trim()),
    credentials: true,
  }),
);

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/api/businesses", businesses);
app.use("/api/businesses/:id/services", services);
app.use("/api/businesses/:id", queue);
app.use("/api/businesses/:id/appointments", appointments);
app.use("/api/businesses/:id/team", team);
app.use("/api/businesses/:id/hours", hours);
app.use("/api/businesses/:id/analytics", analytics);
app.use("/api/public", pub);

app.use((_req, res) => res.status(404).json({ error: "Not found." }));

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

app.listen(env.PORT, () => {
  console.log(`qless-backend listening on :${env.PORT}`);
});
