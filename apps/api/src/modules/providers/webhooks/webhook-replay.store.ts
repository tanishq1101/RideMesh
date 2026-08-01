export abstract class WebhookReplayStore {
  abstract claim(eventId: string, ttlSeconds: number): Promise<boolean>;
}
