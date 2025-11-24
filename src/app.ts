// src/app.ts
import express from "express";
import userRoutes from "./routes/user.routes";

const app = express();
app.use(express.json());
app.use("/users", userRoutes);
app.get("/", (_, res) => res.json({ ok: true }));
export default app;
