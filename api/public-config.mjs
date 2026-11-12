// Keep the browser's public Supabase configuration independent from the main
// Express API. The main API also loads the waitlist database at startup; a
// missing database connection must not prevent users from signing in.
export default function handler(_request, response) {
  const supabaseUrl = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
  const supabasePublishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();

  response.setHeader("Cache-Control", "no-store");
  response.setHeader("X-Content-Type-Options", "nosniff");

  if (!supabaseUrl || !supabasePublishableKey) {
    return response.status(503).json({
      error: "Sign-in is being configured. Please try again later.",
    });
  }

  return response.status(200).json({ supabaseUrl, supabasePublishableKey });
}
