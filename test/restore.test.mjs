import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

test("the Atuin volume recovers committed WAL records and the state before restore", (t) => {
  const root = mkdtempSync(join(tmpdir(), "atuin-restore-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const config = execFileSync("docker", ["compose", "config", "--format", "json"], {
    encoding: "utf8",
    env: { ...process.env, KITSHN_SOCKET_DIR: root },
  });
  const compose = JSON.parse(config);
  const { environment, volumes } = compose.services.server;
  const volume = volumes.find((mount) => mount.source === "atuin-data");
  assert.equal(volume?.type, "volume");
  assert.equal(volume.target, "/data");
  assert.equal(environment.ATUIN_DB_URI, "sqlite:///data/atuin.db");
  assert.equal(compose.volumes[volume.source].name, compose.name + "_atuin-data");

  const live = join(root, "live");
  const snapshot = join(root, "snapshot");
  const before = join(root, "before-restore");
  const file = join(live, "atuin.db");
  mkdirSync(live);
  const db = new DatabaseSync(file);
  try {
    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA wal_autocheckpoint = 0;
      CREATE TABLE store (id INTEGER PRIMARY KEY);
      PRAGMA wal_checkpoint(TRUNCATE);
      INSERT INTO store VALUES (1);
      BEGIN;
      INSERT INTO store VALUES (2);
    `);
    // No writes during either copy, as in the paused pass. The open connection
    // keeps the committed row in the WAL and the second row uncommitted.
    assert.ok(statSync(file + "-wal").size > 0);
    cpSync(live, snapshot, { recursive: true });
    db.exec("COMMIT");
    cpSync(live, before, { recursive: true });
  } finally {
    db.close();
  }

  function restore(copy, expected) {
    rmSync(live, { recursive: true });
    cpSync(copy, live, { recursive: true });
    const restored = new DatabaseSync(file);
    try {
      assert.equal(restored.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
      const rows = restored.prepare("SELECT id FROM store ORDER BY id").all();
      assert.deepEqual(rows.map((row) => row.id), expected);
    } finally {
      restored.close();
    }
  }

  restore(snapshot, [1]);
  restore(before, [1, 2]);
});
