// Writes dist/sw.js after the web build: a service worker that keeps a copy
// of every built file on the device, so Daybreak opens with no connection.
// See docs/adr/0011.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const dist = join(fileURLToPath(new URL(".", import.meta.url)), "..", "dist");
const SKIP = new Set(["/sw.js", "/metadata.json"]);

function walk(folder) {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

const hash = createHash("sha256");
const files = walk(dist)
  .map((path) => {
    const url = "/" + relative(dist, path).split(sep).join("/");
    if (SKIP.has(url)) return null;
    hash.update(url).update(readFileSync(path));
    return url;
  })
  .filter(Boolean)
  .sort();
const version = hash.digest("hex").slice(0, 12);

const worker = `// Built by scripts/make-sw.mjs. Do not edit.
const CACHE = "daybreak-${version}";
const FILES = ${JSON.stringify(files)};
// Files with a hash of their contents in their names.
const NAMED = /^\\/(_expo\\/static|assets)\\/.*[.-][0-9a-f]{32}\\./;
// How long to wait for the page from the network before using the copy.
const PAGE_WAIT_MS = 4000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(
        FILES.map(async (url) => {
          // The same name means the same contents, so a file already here
          // from the last version is not downloaded again.
          const kept = NAMED.test(url) && (await caches.match(url));
          if (kept) return cache.put(url, kept);
          return cache.add(new Request(url, { cache: "reload" }));
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // The last version stays too, for a tab that was open during a deploy
      // and still asks for its files. Names come back oldest first.
      const old = (await caches.keys()).filter(
        (name) => name.startsWith("daybreak-") && name !== CACHE
      );
      for (const name of old.slice(0, -1)) await caches.delete(name);
      await self.clients.claim();
    })()
  );
});

async function page(request) {
  const saved = () => caches.match("/index.html", { cacheName: CACHE });
  try {
    // The network first, so a new deploy shows up the next time it opens.
    return await Promise.race([
      fetch(request),
      new Promise((_, fail) => setTimeout(fail, PAGE_WAIT_MS)),
    ]);
  } catch {
    return (await saved()) ?? fetch(request);
  }
}

// The Evening Reminder, sent by supabase/functions/evening-reminder. A push
// must always show something, or the iPhone stops allowing them.
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {}
  event.waitUntil(
    self.registration.showNotification(message.title ?? "Daybreak", {
      body: message.body ?? "Tap to open the Log.",
      icon: "/icon-512.png",
      tag: "evening-reminder",
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window" });
      try {
        await open.focus();
        await open.navigate("/log");
      } catch {
        // Not open, or it cannot be moved from here.
        await self.clients.openWindow("/log");
      }
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    event.respondWith(page(request));
    return;
  }
  // Built files have their contents in their names, so a copy never goes
  // stale.
  if (FILES.includes(url.pathname)) {
    event.respondWith(
      caches
        .match(url.pathname, { cacheName: CACHE })
        .then((hit) => hit ?? fetch(request))
    );
  } else if (NAMED.test(url.pathname)) {
    // A file of the last version, for a tab still running it.
    event.respondWith(
      caches.match(url.pathname).then((hit) => hit ?? fetch(request))
    );
  }
});
`;

writeFileSync(join(dist, "sw.js"), worker);
console.log(`sw.js: ${files.length} files, version ${version}`);
