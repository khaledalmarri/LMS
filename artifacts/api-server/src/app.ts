import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import router from "./routes";
import { logger } from "./lib/logger";

const app: Express = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(cors({ origin: false }));
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  if (process.env.NODE_ENV === "production") res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});
app.use("/api/study", express.json({ limit: "384kb", inflate: false }));
app.use(express.json({ limit: "16kb", inflate: false }));
app.use(express.urlencoded({ extended: false, limit: "16kb", inflate: false }));

app.use("/api", router);
app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = typeof err === "object" && err !== null && "status" in err ? Number(err.status) : 500;
  req.log.error({ status }, "Request failed");
  res.status(status >= 400 && status < 500 ? status : 500).json({ error: status === 413 ? "The extracted lesson is too large. Choose a shorter PDF." : status === 400 ? "Please check your submission and try again." : "Something went wrong, please try again" });
});

export default app;
