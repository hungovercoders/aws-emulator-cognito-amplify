# aws-emulator-cognito-amplify

Sign-in, an API and a UI, running on your machine with no AWS account.

A small beer tasting notes app that shows how these fit together on
[AWS Emulator](https://github.com/aws/aws-emulator), AWS's own local emulator:

- **Cognito** signs people up and in.
- **API Gateway, Lambda and DynamoDB** store each person's notes. API Gateway
  checks the Cognito token before the Lambda runs.
- **Amplify** is the UI's sign-in screen and API client (Amplify UI and
  Amplify JS, in React), and where the UI is hosted on AWS (Amplify Hosting).

![The app, signed in, with three beers rated](docs/screenshot.png)

The same Terraform in `infra/` builds the local stack and the real one.

## Run it

You need [mise](https://mise.jdx.dev), which installs Node, Task and Terraform.
On macOS you also need Docker running, because AWS Emulator is a Linux program.

```sh
mise trust && mise install
task install   # npm packages and the emulator: a 375 MB download, 1.7 GB on disk
task dev
```

Open <http://localhost:5173> and sign in as `demo@example.com` with the
password `Hungover-Coder-1`. `Ctrl-C` stops everything; the emulator keeps
nothing, so each run starts empty.

You can also create an account. The emulator sends no email, so instead of
entering a code, run this and then sign in:

```sh
task confirm -- me@example.com
```

## Test it

```sh
task ci      # everything CI runs
task check   # only the quick checks: types, unit tests, formatting
task test    # only the API and browser tests, on a fresh emulator
```

`task test` needs a browser once: `npx playwright install chromium`. Stop
`task dev` first, as both serve the UI on port 5173.

## How it fits together

```mermaid
flowchart LR
  ui["React + Amplify UI"] -->|"1. sign in (SRP)"| cognito["Cognito"]
  cognito -->|"2. tokens"| ui
  ui -->|"3. access token"| gateway["API Gateway: JWT authorizer"]
  gateway -->|"4. checked claims"| lambda["Lambda"]
  lambda --> table[("DynamoDB")]
```

| Where | What |
| --- | --- |
| `infra/auth.tf` | The user pool and the browser's client |
| `infra/api.tf` | The routes, the authorizer, the Lambda and the table |
| `infra/hosting.tf` | The Amplify Hosting app |
| `api/src/handler.ts` | The API. The owner of a note comes from the token, never the request |
| `web/src/amplify.ts` | All the Amplify configuration, and the API calls |
| `scripts/stack.mjs` | Starts the emulator, applies `infra/`, adds the demo user |

Only two things differ locally:

- **The browser goes through Vite.** The emulator's certificate is self-signed
  and changes every run, so `web/vite.config.ts` proxies `/_cognito` and `/_api`.
- **The token issuer.** The emulator's tokens name the emulator, so
  `stack.mjs` sets the `issuer_host` variable for the authorizer.

The emulator is pinned in `Taskfile.yml` (`EMULATOR_VERSION`). Older builds
lack SRP sign-in: 1.0.365 refuses it as not implemented. Its telemetry is off here.

## Deploy it to AWS

This creates real resources in the account your AWS credentials point to.

```sh
task deploy    # shows the plan and waits for your yes, then uploads the UI
task destroy   # removes it all, including users and notes
```

Terraform's state stays on your machine in `infra/`. Set up a
[remote backend](https://developer.hashicorp.com/terraform/language/backend/s3)
before sharing a deployment. Anyone who finds the URL can sign up; to prevent
that, add `admin_create_user_config { allow_admin_create_user_only = true }`
to the user pool.
