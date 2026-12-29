// Against the deployed stack on the emulator; `task test` runs it.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { before, test } from "node:test";
import { Amplify } from "aws-amplify";
import { fetchAuthSession, signIn, signOut } from "aws-amplify/auth";

const { API_URL, AWS_ENDPOINT_URL, DEMO_PASSWORD, VITE_USER_POOL_ID, VITE_USER_POOL_CLIENT_ID } = process.env;
Amplify.configure({ Auth: { Cognito: { userPoolId: VITE_USER_POOL_ID, userPoolClientId: VITE_USER_POOL_CLIENT_ID, userPoolEndpoint: AWS_ENDPOINT_URL } } });

async function tokenFor(username, password) {
  await signIn({ username, password });
  const token = (await fetchAuthSession()).tokens.accessToken.toString();
  await signOut();
  return token;
}

const call = (method, path, token, body) =>
  fetch(API_URL + path, { method, headers: token ? { authorization: `Bearer ${token}` } : {}, body: body && JSON.stringify(body) });

let alice, bob;
before(async () => {
  const users = ["api-alice@example.com", "api-bob@example.com"];
  for (const email of users) execFileSync("node", ["scripts/add-user.mjs", email, DEMO_PASSWORD]);
  alice = await tokenFor(users[0], DEMO_PASSWORD);
  bob = await tokenFor(users[1], DEMO_PASSWORD);
});

test("health is public", async () => assert.equal((await call("GET", "/health")).status, 200));

test("no token, or not a token, is refused", async () => {
  assert.equal((await call("GET", "/notes")).status, 401);
  assert.equal((await call("GET", "/notes", "nonsense")).status, 401);
});

test("a token whose claims were changed is refused", async () => {
  const [header, payload, signature] = alice.split(".");
  const claims = { ...JSON.parse(Buffer.from(payload, "base64url")), sub: "someone-else" };
  const forged = [header, Buffer.from(JSON.stringify(claims)).toString("base64url"), signature].join(".");
  assert.equal((await call("GET", "/notes", forged)).status, 401);
});

test("an invalid note is refused with the reason", async () => {
  const response = await call("POST", "/notes", alice, { beer: "IPA", rating: 9 });
  assert.equal(response.status, 400);
  assert.match((await response.json()).message, /rating/);
});

test("notes belong to whoever wrote them", async () => {
  const created = await call("POST", "/notes", alice, { beer: "Stout", rating: 5 });
  assert.equal(created.status, 201);
  const note = await created.json();
  const list = async (token) => (await (await call("GET", "/notes", token)).json()).notes;

  assert.deepEqual(await list(bob), []);
  await call("DELETE", `/notes/${note.id}`, bob); // deletes nothing: the key includes the owner
  assert.deepEqual(await list(alice), [note]);

  assert.equal((await call("DELETE", `/notes/${note.id}`, alice)).status, 204);
  assert.deepEqual(await list(alice), []);
});
