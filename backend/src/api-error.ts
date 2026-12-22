import { HttpException, Logger } from "@nestjs/common";

export type ApiErrorCode =
  | "unauthorized"
  | "invalid_handle"
  | "handle_taken"
  | "invalid_input"
  | "not_found"
  | "internal";

export function apiError(status: number, code: ApiErrorCode, message: string) {
  return new HttpException({ error: { code, message } }, status);
}

export const unauthorized = () => apiError(401, "unauthorized", "Sign in first.");

/** Keeps the old API's error shape for unexpected failures. */
export async function guarded<T>(label: string, work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (e) {
    if (e instanceof HttpException) throw e;
    new Logger("api").error(`${label} failed`, e instanceof Error ? e.stack : String(e));
    throw apiError(500, "internal", "Something went wrong. Try again.");
  }
}
