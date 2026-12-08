export interface RequestLog {
  method: string;
  url: string;
  status: number;
  durationMs: number;
  bodyPreview: string;
}

export function logResponse(log: RequestLog): void {
  console.log(
    `[API] ${log.method} ${log.url} → ${log.status} (${log.durationMs}ms) | ${log.bodyPreview}`
  );
}
