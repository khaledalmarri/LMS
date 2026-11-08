// Vercel Node function: identical Express router and AI logic to Replit.
// No listen() call here; Vercel owns the HTTP server.
import app from "../artifacts/api-server/src/app";
export const config = { api: { bodyParser: false } };
export default app;
