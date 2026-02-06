import type { CloudflareResponse } from "./types.js";

export class CloudflareApiError extends Error {
  constructor(
    public statusCode: number,
    public errors: Array<{ code: number; message: string }>,
  ) {
    super(`Cloudflare API error (${statusCode}): ${errors.map((e) => e.message).join(", ")}`);
    this.name = "CloudflareApiError";
  }
}

export class CloudflareClient {
  private readonly baseUrl = "https://api.cloudflare.com/client/v4";
  private readonly headers: Record<string, string>;
  private readonly token: string;

  constructor(token: string) {
    this.token = token;
    this.headers = {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    };
  }

  async get<T>(
    path: string,
    params?: Record<string, string | undefined>,
  ): Promise<CloudflareResponse<T>> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value !== undefined) {
          url.searchParams.set(key, value);
        }
      }
    }
    const res = await fetch(url.toString(), {
      method: "GET",
      headers: this.headers,
    });
    return this.handleResponse<T>(res);
  }

  async post<T>(
    path: string,
    body?: unknown,
  ): Promise<CloudflareResponse<T>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: this.headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    return this.handleResponse<T>(res);
  }

  async patch<T>(
    path: string,
    body?: unknown,
  ): Promise<CloudflareResponse<T>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "PATCH",
      headers: this.headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    return this.handleResponse<T>(res);
  }

  async put<T>(
    path: string,
    body?: unknown,
  ): Promise<CloudflareResponse<T>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "PUT",
      headers: this.headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    return this.handleResponse<T>(res);
  }

  async del<T>(path: string): Promise<CloudflareResponse<T>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "DELETE",
      headers: this.headers,
    });
    return this.handleResponse<T>(res);
  }

  async getText(path: string): Promise<string> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "GET",
      headers: this.headers,
    });
    if (!res.ok) {
      throw new CloudflareApiError(res.status, [
        { code: res.status, message: res.statusText },
      ]);
    }
    return res.text();
  }

  async postForm<T>(
    path: string,
    formData: FormData,
  ): Promise<CloudflareResponse<T>> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.token}`,
      },
      body: formData,
    });
    return this.handleResponse<T>(res);
  }

  async verifyToken(): Promise<boolean> {
    try {
      const res = await this.get<{ id: string; status: string }>(
        "/user/tokens/verify",
      );
      return res.success && res.result.status === "active";
    } catch {
      return false;
    }
  }

  private async handleResponse<T>(
    res: Response,
  ): Promise<CloudflareResponse<T>> {
    const body = (await res.json()) as CloudflareResponse<T>;
    if (!body.success) {
      throw new CloudflareApiError(res.status, body.errors);
    }
    return body;
  }
}
