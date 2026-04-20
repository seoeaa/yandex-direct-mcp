import { apiPost } from "../client.js";

export async function handleGetAccountBalance(): Promise<string> {
  const data = await apiPost("clients", "get", {
    FieldNames: ["ClientId", "Login", "Type", "Currency"],
  });

  return JSON.stringify(data, null, 2);
}
