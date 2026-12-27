// Sends the Evening Reminder to the screens that asked for it.
//
// Send { action }:
// - "key", signed in: the public key a screen needs to turn reminders on.
// - "hello", signed in, with { endpoint }: a notification straight away, so
//   turning the reminder on proves that it can arrive.
// - "send", from the database's own job: every reminder that is due.
//
// A notification passes through the browser maker's service (Apple's, on an
// iPhone). It is encrypted for the screen, and still says nothing about what
// was or was not logged beyond "nothing yet".
import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}

interface Reminder {
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

interface Server {
  token: string;
  url: string | null;
  public_key: string | null;
  private_key: string | null;
}

interface Message {
  title: string;
  body: string;
}

const EVENING: Message = {
  title: "How was today?",
  body: "Nothing is in the Log yet. Tap to add a line or two.",
};
const HELLO: Message = {
  title: "Evening Reminder is on",
  body: "It comes only when the Log is empty that day.",
};

/** A reminder that cannot be delivered in this long is dropped. */
const KEEP_SECONDS = 2 * 60 * 60;

const url = Deno.env.get("SUPABASE_URL")!;
const newKeys = Deno.env.get("SUPABASE_SECRET_KEYS");
const secret =
  (newKeys && JSON.parse(newKeys).default) ||
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const admin = createClient(url, secret, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function readServer(): Promise<Server> {
  const { data, error } = await admin
    .from("reminder_server")
    .select("token, url, public_key, private_key")
    .single();
  if (error) throw error;
  return data;
}

/** The server's row, with its keys and address made on the first use. */
async function readyServer(): Promise<Server> {
  const server = await readServer();
  if (server.public_key && server.url === url) return server;
  if (!server.public_key) {
    const made = webpush.generateVAPIDKeys();
    // Only while there are none, so two first uses end up with one pair.
    const { error } = await admin
      .from("reminder_server")
      .update({ public_key: made.publicKey, private_key: made.privateKey })
      .is("public_key", null);
    if (error) throw error;
  }
  const { error } = await admin
    .from("reminder_server")
    .update({ url })
    .eq("only_row", true);
  if (error) throw error;
  return await readServer();
}

/** Sends one notification. "gone" means the screen no longer takes them. */
async function push(
  server: Server,
  to: Reminder,
  message: Message
): Promise<"sent" | "gone" | "failed"> {
  try {
    const request = webpush.generateRequestDetails(
      { endpoint: to.endpoint, keys: { p256dh: to.p256dh, auth: to.auth } },
      JSON.stringify(message),
      {
        // Whom the push service can hold to account: this server.
        vapidDetails: {
          subject: url,
          publicKey: server.public_key!,
          privateKey: server.private_key!,
        },
        TTL: KEEP_SECONDS,
        urgency: "high",
        topic: "evening-reminder",
      }
    );
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (name !== "Content-Length") headers.set(name, String(value));
    }
    const response = await fetch(request.endpoint, {
      method: "POST",
      headers,
      body: request.body,
    });
    const answer = await response.text();
    if (response.ok) return "sent";
    console.error("Push refused", response.status, answer.slice(0, 200));
    return response.status === 404 || response.status === 410
      ? "gone"
      : "failed";
  } catch (error) {
    console.error("Push failed", error);
    return "failed";
  }
}

const rowOf = (reminder: Reminder) => ({
  user_id: reminder.user_id,
  endpoint: reminder.endpoint,
});

async function sendDue(server: Server) {
  const { data, error } = await admin.rpc("claim_evening_reminders");
  if (error) throw error;
  const results = await Promise.all(
    (data as Reminder[]).map(async (reminder) => {
      const result = await push(server, reminder, EVENING);
      const table = admin.from("evening_reminders");
      if (result === "gone") await table.delete().match(rowOf(reminder));
      // Not sent after all, so the job tries again in five minutes.
      if (result === "failed") {
        await table.update({ last_sent_day: null }).match(rowOf(reminder));
      }
      return result;
    })
  );
  return { sent: results.filter((result) => result === "sent").length };
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS")
    return new Response("ok", { headers: cors });
  try {
    const body = await request.json().catch(() => ({}));

    if (body.action === "send") {
      const server = await readServer();
      if (request.headers.get("x-reminder-token") !== server.token) {
        return reply({ error: "Not allowed" }, 401);
      }
      return reply(await sendDue(server));
    }

    const token = request.headers
      .get("Authorization")
      ?.replace(/^Bearer /i, "");
    const { data: auth } = token
      ? await admin.auth.getUser(token)
      : { data: { user: null } };
    if (!auth.user) return reply({ error: "Sign in first" }, 401);
    const server = await readyServer();

    if (body.action === "key") return reply({ key: server.public_key });

    if (body.action === "hello") {
      const { data: reminder, error } = await admin
        .from("evening_reminders")
        .select("user_id, endpoint, p256dh, auth")
        .match({ user_id: auth.user.id, endpoint: String(body.endpoint) })
        .maybeSingle();
      if (error) throw error;
      if (!reminder) return reply({ error: "This reminder is off" }, 404);
      const result = await push(server, reminder, HELLO);
      return reply({ result }, result === "sent" ? 200 : 502);
    }

    return reply({ error: "Unknown action" }, 400);
  } catch (error) {
    console.error(error);
    return reply({ error: "The reminder is unavailable" }, 500);
  }
});
