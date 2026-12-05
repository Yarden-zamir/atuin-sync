import { defineApp } from "kitshn";

export default defineApp({
  compose: {
    file: "compose.yml",
    hostname: "atuin.yarden-zamir.com",
    runsOn: ["docker", "server"],
  },
});
