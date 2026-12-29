// Start a fresh AWS Emulator, apply infra/ to it, add a demo user, then run a command
// against it and stop everything when the command ends:
//   node scripts/stack.mjs -- <command>
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { get } from "node:https";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const command = process.argv.slice(process.argv.indexOf("--") + 1);
const port = Number(process.env.EMULATOR_PORT ?? 9297);
// The emulator serves each HTTP API on a port of its own; keep those where Docker can publish them.
const apiPorts = `${port + 1}-${port + 5}`;
const home = join(homedir(), ".aws", "emulator");
const files = join(home, String(port));
const ca = join(files, "ca.pem");
const docker = process.env.EMULATOR_DOCKER === "1" || process.platform !== "linux";
const container = `aws-emulator-${port}`;
const stackFile = ".local/stack.json";

let emulator;
let running;
function stop(code) {
  running?.kill("SIGTERM");
  if (docker) spawnSync("docker", ["rm", "-f", container], { stdio: "ignore" });
  else emulator?.kill("SIGTERM");
  rmSync(stackFile, { force: true });
  process.exit(code);
}
process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));

function fail(message) {
  console.error(message);
  stop(1);
}

const healthy = () =>
  new Promise((done) => {
    if (!existsSync(ca)) return done(false);
    get({ host: "127.0.0.1", port, path: "/__admin/health", ca: readFileSync(ca), timeout: 2000 }, (res) => done(res.resume().statusCode === 200))
      .on("timeout", function () { this.destroy(); })
      .on("error", () => done(false));
  });

async function startEmulator() {
  if (await healthy()) fail(`An emulator is already on port ${port}. Stop it, or set EMULATOR_PORT to run beside it.`);
  mkdirSync(files, { recursive: true });
  const log = openSync(".local/emulator.log", "w");
  const options = ["-p", String(port), "-t", "off"];
  const [bin, args] = docker
    ? ["docker", ["run", "--rm", "--name", container, "--memory=2g", "--memory-swap=2g",
        "--user", `${process.getuid?.() ?? 1000}:${process.getgid?.() ?? 1000}`,
        "-p", `127.0.0.1:${port}:${port}`, "-p", `127.0.0.1:${apiPorts}:${apiPorts}`,
        "-e", `EMULATOR_LISTENER_PORT_RANGE=${apiPorts}`, "-e", "HOME=/home/emulator", "-v", `${files}:/home/emulator/.aws/emulator/${port}`,
        `aws-emulator:${process.env.EMULATOR_VERSION}`, ...options]]
    : [".tools/aws-emulator/opt/aws-emulator/bin/aws-emulator", options];
  let exited = false;
  emulator = spawn(bin, args, { stdio: ["ignore", log, log], env: { ...process.env, EMULATOR_LISTENER_PORT_RANGE: apiPorts } });
  emulator.on("error", () => (exited = true)).on("exit", () => (exited = true));
  for (let i = 0; i < 120 && !exited; i++) {
    if (await healthy()) return;
    await sleep(500);
  }
  fail("AWS Emulator did not start: see .local/emulator.log. Have you run `task install`?");
}

// Only the emulator's own credentials: real ones must never be used here.
function emulatorEnv() {
  const env = { ...process.env };
  for (const name of Object.keys(env)) if (name.startsWith("AWS_")) delete env[name];
  const local = "127.0.0.1,localhost";
  return Object.assign(env, {
    AWS_ENDPOINT_URL: `https://127.0.0.1:${port}`,
    AWS_SHARED_CREDENTIALS_FILE: join(files, "emulator_credentials"),
    AWS_CONFIG_FILE: join(files, "config"),
    AWS_CA_BUNDLE: ca,
    NODE_EXTRA_CA_CERTS: ca,
    AWS_REGION: "us-east-1",
    AWS_EC2_METADATA_DISABLED: "true",
    NO_PROXY: env.NO_PROXY ? `${env.NO_PROXY},${local}` : local,
  });
}

function run(bin, args, env, capture = false) {
  const result = spawnSync(bin, args, { env, encoding: "utf8", stdio: ["ignore", capture ? "pipe" : "inherit", "inherit"] });
  if (result.error || result.status !== 0) fail(`${bin} ${args.join(" ")} failed ${result.error?.message ?? ""}`);
  return result.stdout;
}

function applyInfra(env) {
  const state = resolve(".local/emulator.tfstate"); // never the state of a real deployment
  rmSync(state, { force: true });
  const terraform = (args, capture) => run("terraform", ["-chdir=infra", ...args], env, capture);
  terraform(["init", "-input=false", "-no-color"], true);
  terraform(["apply", "-auto-approve", "-input=false", "-no-color", "-compact-warnings", `-state=${state}`, "-var", `issuer_host=127.0.0.1:${port}`], true);
  const outputs = JSON.parse(terraform(["output", "-json", `-state=${state}`], true));
  return Object.fromEntries(Object.entries(outputs).map(([name, { value }]) => [name, value]));
}

mkdirSync(".local", { recursive: true });
console.log(`Starting AWS Emulator${docker ? " in Docker" : ""} on port ${port}`);
await startEmulator();
console.log("Applying infra/ to it");
const env = emulatorEnv();
const stack = applyInfra(env);
Object.assign(env, {
  USER_POOL_ID: stack.user_pool_id,
  API_URL: stack.api_url.replace("0.0.0.0", "127.0.0.1"),
  DEMO_EMAIL: "demo@example.com",
  DEMO_PASSWORD: "Hungover-Coder-1",
  // What the UI is built with. Both paths are Vite's proxy to the emulator (web/vite.config.ts).
  VITE_USER_POOL_ID: stack.user_pool_id,
  VITE_USER_POOL_CLIENT_ID: stack.user_pool_client_id,
  VITE_USER_POOL_ENDPOINT: "/_cognito",
  VITE_API_URL: "/_api",
});
run("node", ["scripts/add-user.mjs", env.DEMO_EMAIL, env.DEMO_PASSWORD], env);
const shared = Object.fromEntries(Object.entries(env).filter(([name]) => /^(AWS_|USER_POOL_ID|NODE_EXTRA|NO_PROXY)/.test(name)));
writeFileSync(stackFile, JSON.stringify(shared, null, 2));
console.log(`Ready. Sign in as ${env.DEMO_EMAIL} / ${env.DEMO_PASSWORD}`);

running = spawn(command[0], command.slice(1), { env, stdio: "inherit" });
running.on("error", (error) => fail(error.message));
running.on("exit", (code) => stop(code ?? 1));
