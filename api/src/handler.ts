import { randomUUID } from "node:crypto";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DeleteCommand, DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";
import type { APIGatewayProxyEventV2WithJWTAuthorizer, APIGatewayProxyStructuredResultV2 } from "aws-lambda";
import { parseNote } from "./note.js";

const db = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const TableName = process.env.TABLE_NAME;

const json = (statusCode: number, body: unknown): APIGatewayProxyStructuredResultV2 => ({
  statusCode,
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
});

/**
 * Every route but /health sits behind the API Gateway JWT authorizer (infra/api.tf),
 * so by the time a request gets here Cognito's token has been checked. The owner
 * always comes from that token, never from the request.
 */
export async function handler(event: APIGatewayProxyEventV2WithJWTAuthorizer): Promise<APIGatewayProxyStructuredResultV2> {
  if (event.routeKey === "GET /health") return json(200, { status: "ok" });

  const owner = event.requestContext.authorizer?.jwt?.claims?.sub;
  if (typeof owner !== "string" || owner === "") return json(401, { message: "Unauthorized" });

  switch (event.routeKey) {
    case "GET /notes": {
      const { Items = [] } = await db.send(
        new QueryCommand({ TableName, KeyConditionExpression: "#owner = :owner", ExpressionAttributeNames: { "#owner": "owner" }, ExpressionAttributeValues: { ":owner": owner } }),
      );
      const notes = Items.map(({ owner: _, ...note }) => note).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
      return json(200, { notes });
    }
    case "POST /notes": {
      const parsed = parseNote(event.isBase64Encoded ? Buffer.from(event.body ?? "", "base64").toString() : event.body);
      if ("error" in parsed) return json(400, { message: parsed.error });
      const note = { id: randomUUID(), ...parsed.note, created_at: new Date().toISOString() };
      await db.send(new PutCommand({ TableName, Item: { owner, ...note } }));
      return json(201, note);
    }
    case "DELETE /notes/{id}": {
      await db.send(new DeleteCommand({ TableName, Key: { owner, id: event.pathParameters?.id } }));
      return { statusCode: 204 };
    }
    default:
      return json(404, { message: "Not found" });
  }
}
