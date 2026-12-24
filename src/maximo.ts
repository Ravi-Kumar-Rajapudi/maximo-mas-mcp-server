export interface MaximoConfig {
  baseUrl: string;
  apiKey: string;
  allowWrites: boolean;
}

export function loadConfig(): MaximoConfig {
  const baseUrl = (process.env.MAXIMO_URL ?? "").replace(/\/+$/, "");
  const apiKey = process.env.MAXIMO_API_KEY ?? "";
  if (!baseUrl || !apiKey) {
    throw new Error("MAXIMO_URL and MAXIMO_API_KEY environment variables are required.");
  }
  return { baseUrl, apiKey, allowWrites: process.env.MAXIMO_ALLOW_WRITES === "true" };
}

export class MaximoClient {
  constructor(private cfg: MaximoConfig) {}

  get allowWrites() {
    return this.cfg.allowWrites;
  }

  private async request(path: string, init: RequestInit = {}): Promise<unknown> {
    const res = await fetch(`${this.cfg.baseUrl}/maximo/api/${path}`, {
      ...init,
      headers: {
        apikey: this.cfg.apiKey,
        Accept: "application/json",
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Maximo API ${res.status} ${res.statusText}: ${text.slice(0, 500)}`);
    }
    return text ? JSON.parse(text) : { ok: true, status: res.status, location: res.headers.get("location") };
  }

  /** Query an object structure (e.g. mxapiwo, mxapiasset, mxapisr, mxapiinvbal). */
  query(os: string, where: string | undefined, select: string, pageSize: number): Promise<unknown> {
    const p = new URLSearchParams({ lean: "1", "oslc.select": select, "oslc.pageSize": String(pageSize) });
    if (where) p.set("oslc.where", where);
    return this.request(`os/${os}?${p.toString()}`);
  }

  create(os: string, body: unknown): Promise<unknown> {
    return this.request(`os/${os}?lean=1`, { method: "POST", body: JSON.stringify(body) });
  }

  /** Merge-update a record by its resource id (the last path segment of its href). */
  update(os: string, id: string, body: unknown): Promise<unknown> {
    return this.request(`os/${os}/${encodeURIComponent(id)}?lean=1`, {
      method: "POST",
      headers: { "x-method-override": "PATCH", patchtype: "MERGE" },
      body: JSON.stringify(body),
    });
  }
}

/** Escape a value for use inside an oslc.where string literal. */
export const q = (v: string) => `"${v.replace(/["\\]/g, "")}"`;
