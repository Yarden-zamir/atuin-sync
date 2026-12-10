import { compose, defineApp } from "kitshn";

export default defineApp(
  compose({
    hostname: "atuin",
    runsOn: { allOf: ["place:docker", "label:server"] },
  }),
);
