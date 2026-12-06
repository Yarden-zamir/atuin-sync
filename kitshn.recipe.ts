import { compose, defineApp } from "kitshn";

export default defineApp(
  compose({
    hostname: "atuin",
    runsOn: ["docker", "server"],
  }),
);
