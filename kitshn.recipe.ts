import { action, compose, defineApp } from "kitshn";

export default defineApp(
  compose({
    hostname: "atuin",
    runsOn: { allOf: ["place:docker", "label:server"] },
    // Keep Kitshn's paused final pass. A dump skips the pause, and Atuin
    // reopens atuin.db and its WAL after the whole volume swaps.
    actions: {
      health: action({
        title: "Check the Atuin server",
        level: "use",
        service: "server",
        timeoutMs: 10_000,
        run: () => ["curl", "-fsS", "--max-time", "5", "http://localhost:8888/healthz"],
      }),
      storage: action({
        title: "Check the database file and disk space",
        level: "control",
        service: "server",
        timeoutMs: 10_000,
        run: () => ["sh", "-ec", "test -s /data/atuin.db && du -sk /data && df -Pk /data"],
      }),
    },
  }),
);
