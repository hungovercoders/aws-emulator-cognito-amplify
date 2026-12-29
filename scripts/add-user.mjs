// Add a confirmed user to the pool in USER_POOL_ID: node scripts/add-user.mjs <email> <password>
import { AdminCreateUserCommand, AdminSetUserPasswordCommand, CognitoIdentityProviderClient } from "@aws-sdk/client-cognito-identity-provider";

const [Username, Password] = process.argv.slice(2);
const UserPoolId = process.env.USER_POOL_ID;
const cognito = new CognitoIdentityProviderClient({});
await cognito.send(
  new AdminCreateUserCommand({
    UserPoolId,
    Username,
    MessageAction: "SUPPRESS",
    UserAttributes: [{ Name: "email", Value: Username }, { Name: "email_verified", Value: "true" }],
  }),
);
await cognito.send(new AdminSetUserPasswordCommand({ UserPoolId, Username, Password, Permanent: true }));
