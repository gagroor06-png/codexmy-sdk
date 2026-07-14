export type InputText = { type: "input_text"; text: string };
export type InputMessage = { role: "user" | "assistant" | "system" | "developer"; content: InputText[] };
export type ResponseInput = string | InputMessage[];
export type ResponseRequest = { model: string; input: ResponseInput; [key: string]: unknown };
export type Model = { id: string; object?: string; created?: number; owned_by?: string; [key: string]: unknown };
export type CodexMyOptions = { apiKey: string; baseURL?: string; timeoutMs?: number; fetch?: typeof fetch };

export class CodexMyError extends Error {
  constructor(message: string, public readonly status?: number, public readonly body?: unknown) {
    super(message);
    this.name = "CodexMyError";
  }
}

export class CodexMy {
  readonly responses: { create: <T extends Record<string, unknown> = Record<string, unknown>>(request: ResponseRequest) => Promise<T> };
  readonly models: { list: () => Promise<Model[]> };
  private readonly apiKey: string;
  private readonly baseURL: string;
  private readonly timeoutMs: number;
  private readonly fetcher: typeof fetch;

  constructor(options: CodexMyOptions) {
    if (!options.apiKey?.trim()) throw new TypeError("apiKey must not be empty");
    this.apiKey = options.apiKey.trim();
    this.baseURL = (options.baseURL || "https://api.codexmy.shop/v1").replace(/\/$/, "");
    this.timeoutMs = options.timeoutMs ?? 60_000;
    this.fetcher = options.fetch || globalThis.fetch;
    if (!this.fetcher) throw new TypeError("A fetch implementation is required");
    this.responses = { create: <T extends Record<string, unknown>>(request: ResponseRequest) => this.request<T>("POST", "/responses", request) };
    this.models = { list: async () => {
      const payload = await this.request<{ data?: Model[] }>("GET", "/models");
      return Array.isArray(payload.data) ? payload.data : [];
    } };
  }

  async health(): Promise<boolean> {
    return (await this.models.list()).length > 0;
  }

  private async request<T>(method: string, path: string, payload?: unknown): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const response = await this.fetcher(this.baseURL + path, {
        method,
        signal: controller.signal,
        headers: { Authorization: `Bearer ${this.apiKey}`, Accept: "application/json", "Content-Type": "application/json", "User-Agent": "codexmy-typescript/0.1.0" },
        body: payload === undefined ? undefined : JSON.stringify(payload),
      });
      const text = await response.text();
      let body: unknown = {};
      try { body = text ? JSON.parse(text) : {}; } catch { body = text; }
      if (!response.ok) {
        const nested = typeof body === "object" && body && "error" in body ? (body as { error?: unknown }).error : undefined;
        const message = typeof nested === "object" && nested && "message" in nested ? String((nested as { message: unknown }).message) : `CodexMy returned HTTP ${response.status}`;
        throw new CodexMyError(message, response.status, body);
      }
      return body as T;
    } catch (error) {
      if (error instanceof CodexMyError) throw error;
      if (error instanceof Error && error.name === "AbortError") throw new CodexMyError(`Request timed out after ${this.timeoutMs} ms`);
      throw new CodexMyError(error instanceof Error ? error.message : "Network error");
    } finally {
      clearTimeout(timer);
    }
  }
}
