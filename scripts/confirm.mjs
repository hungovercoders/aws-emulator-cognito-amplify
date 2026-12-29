// The emulator sends no email, so nobody receives a sign-up code. Confirm the person instead.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const email = process.argv[2];
if (!email || !existsSync(".local/stack.json")) {
  console.error("Usage, while `task dev` is running: task confirm -- me@example.com");
  process.exit(1);
}
if (!process.env.CONFIRM_CHILD) {
  // Node reads NODE_EXTRA_CA_CERTS only as it starts, so start again with the stack's settings.
  const env = { ...process.env, ...JSON.parse(readFileSync(".local/stack.json", "utf8")), CONFIRM_CHILD: "1" };
  process.exit(spawnSync(process.execPath, process.argv.slice(1), { env, stdio: "inherit" }).status ?? 1);
}
const { AdminConfirmSignUpCommand, AdminUpdateUserAttributesCommand, CognitoIdentityProviderClient } = await import("@aws-sdk/client-cognito-identity-provider");
try {
  const cognito = new CognitoIdentityProviderClient({});
  const user = { UserPoolId: process.env.USER_POOL_ID, Username: email };
  // Entering a real code does both of these.
  await cognito.send(new AdminConfirmSignUpCommand(user));
  await cognito.send(new AdminUpdateUserAttributesCommand({ ...user, UserAttributes: [{ Name: "email_verified", Value: "true" }] }));
  console.log(`${email} is confirmed and can sign in`);
} catch (error) {
  console.error(`${error.name}: ${error.message}`);
  process.exit(1);
}
