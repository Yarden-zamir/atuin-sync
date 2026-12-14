# atuin-sync

A private [Atuin](https://atuin.sh/) sync server for shell history and agent threads.
[kitshn](https://github.com/Yarden-zamir/kitshn) deploys it on an always-on machine.
Cloudflare Access guards it. Keep the card in a private Room and check inherited Wires for `everyone`.

The server image comes from the fork [Yarden-zamir/atuin](https://github.com/Yarden-zamir/atuin/tree/yarden).
The fork accepts a full page of thread records in one upload.
Upstream atuin-server answers such a page with 413 ([atuinsh/atuin#2887](https://github.com/atuinsh/atuin/issues/2887) "Sync: Content Too Large").

## Connect a client

The client also comes from the fork, because it reads header values from environment variables.

1. Use a dedicated Cloudflare Access service token for the client.
2. Give its Member a `view` Wire on the Atuin card.
3. Export the secret in a file that git ignores: `export ATUIN_CF_ACCESS_CLIENT_SECRET=<secret>`.
4. Add this to the Atuin config:

```toml
sync_address = "https://atuin.yarden-zamir.com"
extra_headers = { "CF-Access-Client-Id" = "<client id>" }
extra_headers_env = { "CF-Access-Client-Secret" = "ATUIN_CF_ACCESS_CLIENT_SECRET" }
```

5. Run `atuin register` for the first machine, else `atuin login`.

## Deploy

- A push to `main` deploys `prod`. The first push needs **Allow** on the kitshn map.
- The GitHub variable `KITSHN_OPEN_REGISTRATION` reaches Compose as `OPEN_REGISTRATION` (K-808).
  It is `true` for the first account. After you register, set it to `false` and deploy again.
- Images are pinned by digest. To update the server, copy the new digest of `ghcr.io/yarden-zamir/atuin-server:yarden`.
- atuin-server listens only on TCP. A socat service bridges `$KITSHN_SOCKET_DIR/default.sock` to it (K-607).
- SQLite lives in the `atuin-data` volume at `/data/atuin.db`.

## Operations

Replace `<card-id>` with the Atuin card ID on the [Kitshn map](https://kitshn.yarden-zamir.com).

| Command | Access | Result |
| --- | --- | --- |
| `kitshn do <card-id> health` | `use` | Calls the server's local `/healthz` endpoint. |
| `kitshn do <card-id> storage` | `control` | Checks that the database file has data. Reports volume usage and free disk space in KiB. |
| `kitshn op backup.list '{"cardId":"<card-id>"}'` | `use` | Lists restore points and their status. |
| `kitshn op backup.run '{"cardId":"<card-id>"}'` | `control` | Starts a backup. Check the returned Job with `kitshn jobs <card-id> <job-id>`. |

## Backup and recovery

When the administrator enables [Kitshn backups](https://github.com/Yarden-zamir/kitshn/blob/main/docs/internals/logs-and-backups.md#backups), Kitshn schedules daily encrypted R2 snapshots.
Verify that `backup.list` shows a recent `succeeded` backup.
Kitshn copies the volume once, then pauses Compose for the final pass. Sync requests can wait during that pause.
This keeps `atuin.db` and its SQLite write-ahead log together.
A dump hook skips the pause. On restore, Atuin opens the original database path, so a separate dump cannot replace that safeguard.

1. Stop client sync before a restore. The restore replaces all server data on the volume.
2. On the map, open **Backups** and find the Atuin card. Select **Restore** for the desired snapshot and confirm.
3. Check the restore Job with `kitshn jobs <card-id>`. Kitshn takes a `before-restore` snapshot first for undo.
4. Run both Actions. Check the expected records from one client before you resume sync on the others.

For a local rehearsal, run `node --test` with Node 24 or later and Docker Compose.
The test checks the resolved volume and database path. It copies synthetic SQLite data with an open transaction,
restores the snapshot and checks integrity and exact rows after restore and undo. It needs no live server or R2 access.

## Known limits

- A sync request still passes through Cloudflare, which refuses bodies over 100 MB.
  One page holds 100 records, so a page over 100 MB needs records of about 1 MB each on average.
  Revisit if a sync fails with 413 from Cloudflare.

MIT licensed.
