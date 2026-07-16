import express, { type Express } from "express";
import { createServer, type Server } from "node:http";

export interface TestApp {
  app: Express;
  server: Server;
}

export function createTestApp(
  register: (app: Express, server: Server) => void = () => {},
): TestApp {
  const app = express();
  const server = createServer(app);

  app.use(express.json());
  app.use(express.urlencoded({ extended: false }));
  register(app, server);

  return { app, server };
}
