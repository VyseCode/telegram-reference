export type TwEvent = {
  type: string;
  entity?: unknown;
  version?: number;
  occurredAt: string;
  clientMutationId?: string;
};

export function publish(event: Omit<TwEvent, "occurredAt"> & { occurredAt?: string }): void {
  // Realtime seam: currently a logged no-op. Later fans out to SSE/WebSocket
  // gateway without touching services or routes.
  void event;
}
