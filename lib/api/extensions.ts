import type { HttpClient } from "./http-client";
import type { Extension } from "@/types/extensions";
import type { ListResponse } from "@/types/api";
export type { HttpClient } from "./http-client";

export interface ExtensionTokenResponse {
  token: string;
  expires_in: number;
  token_type: string;
}

export async function listExtensions(
  client: HttpClient,
): Promise<ListResponse<Extension>> {
  return client.get("/v1/extensions");
}

export async function getExtension(
  client: HttpClient,
  name: string,
): Promise<Extension> {
  return client.get(`/v1/extensions/${name}`);
}

export async function setEnabled(
  client: HttpClient,
  name: string,
  enabled: boolean,
): Promise<void> {
  return client.put(`/v1/extensions/${name}/enabled`, {
    is_enabled: enabled,
  });
}

export async function reloadExtension(
  client: HttpClient,
  name: string,
): Promise<void> {
  return client.post(`/v1/extensions/${name}/reload`);
}

export async function removeExtension(
  client: HttpClient,
  name: string,
): Promise<void> {
  return client.delete(`/v1/extensions/${name}`);
}

export async function updateConfig(
  client: HttpClient,
  name: string,
  config: Record<string, string>,
): Promise<void> {
  return client.put(`/v1/extensions/${name}/config`, { config });
}

export async function getExtensionToken(
  client: HttpClient,
  name: string,
): Promise<ExtensionTokenResponse> {
  return client.get(`/v1/extensions/${name}/token`);
}
