// Build the UI for the deployed stack and upload it to Amplify Hosting.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { AmplifyClient, CreateDeploymentCommand, GetJobCommand, StartDeploymentCommand } from "@aws-sdk/client-amplify";

const outputs = JSON.parse(execFileSync("terraform", ["-chdir=infra", "output", "-json"], { encoding: "utf8" }));
const output = (name) => outputs[name].value;

execFileSync("npm", ["run", "build", "-w", "web"], {
  stdio: "inherit",
  env: {
    ...process.env,
    VITE_USER_POOL_ID: output("user_pool_id"),
    VITE_USER_POOL_CLIENT_ID: output("user_pool_client_id"),
    VITE_USER_POOL_ENDPOINT: "", // Cognito itself
    VITE_API_URL: output("api_url"),
  },
});

const dist = "web/dist";
const files = new Map(
  readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))
    .map((path) => [relative(dist, path).split(sep).join("/"), readFileSync(path)]),
);

const amplify = new AmplifyClient({ region: output("region") });
const app = { appId: output("amplify_app_id"), branchName: "main" };
const fileMap = Object.fromEntries([...files].map(([name, body]) => [name, createHash("md5").update(body).digest("hex")]));
const { jobId, fileUploadUrls } = await amplify.send(new CreateDeploymentCommand({ ...app, fileMap }));
for (const [name, url] of Object.entries(fileUploadUrls)) {
  const response = await fetch(url, { method: "PUT", body: files.get(name) });
  if (!response.ok) throw new Error(`Uploading ${name} failed: ${response.status}`);
}
await amplify.send(new StartDeploymentCommand({ ...app, jobId }));

for (let i = 0; i < 60; i++) {
  const { job } = await amplify.send(new GetJobCommand({ ...app, jobId }));
  if (job.summary.status === "SUCCEED") {
    console.log(`Deployed to ${output("web_url")}`);
    process.exit(0);
  }
  if (["FAILED", "CANCELLED"].includes(job.summary.status)) break;
  await sleep(2000);
}
throw new Error("The Amplify deployment did not succeed: look at the app in the Amplify console");
