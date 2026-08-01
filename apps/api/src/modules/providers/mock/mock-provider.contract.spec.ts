import type { NormalisedMode } from '@ridemitra/contracts';

import type { TransportProviderAdapter } from '../provider-adapter';
import { MockOlaAdapter } from './mock-ola.adapter';
import { MockRapidoAdapter } from './mock-rapido.adapter';
import { MockUberAdapter } from './mock-uber.adapter';

const adapters: TransportProviderAdapter[] = [
  new MockUberAdapter({ minDelayMs: 0, maxDelayMs: 0 }),
  new MockOlaAdapter({ minDelayMs: 0, maxDelayMs: 0 }),
  new MockRapidoAdapter({ minDelayMs: 0, maxDelayMs: 0 }),
];

const modes: NormalisedMode[] = ['BIKE', 'AUTO_TAXI', 'CAR'];

describe.each(adapters)('$providerName adapter contract', (adapter) => {
  it.each(modes)('returns labelled sandbox %s quotes', async (mode) => {
    const result = await adapter.getQuotes({
      pickup: {
        placeId: 'pickup',
        latitude: 19.076,
        longitude: 72.8777,
        displayAddress: 'Mumbai',
      },
      destination: {
        placeId: 'destination',
        latitude: 19.1136,
        longitude: 72.8697,
        displayAddress: 'Andheri',
      },
      mode,
      requestedAt: new Date(),
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.length).toBeGreaterThan(0);
      expect(result.value.every((quote) => quote.sandbox)).toBe(true);
      expect(
        result.value.every((quote) =>
          quote.providerProductName.includes('Sandbox'),
        ),
      ).toBe(true);
    }
  });

  it('returns a typed result for unsupported webhooks', async () => {
    const result = await adapter.handleWebhook({}, {});

    expect(result).toMatchObject({
      ok: false,
      code: 'NOT_SUPPORTED',
      operation: 'HANDLE_WEBHOOK',
      providerId: adapter.providerId,
    });
  });
});

