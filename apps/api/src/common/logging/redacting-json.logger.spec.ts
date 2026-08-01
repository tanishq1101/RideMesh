import { redactForLog } from './redacting-json.logger';

describe('redactForLog', () => {
  it('redacts sensitive keys recursively', () => {
    expect(
      redactForLog({
        userId: 'safe-id',
        accessToken: 'secret',
        pickup: { latitude: 19.076, longitude: 72.8777 },
      }),
    ).toEqual({
      userId: 'safe-id',
      accessToken: '[REDACTED]',
      pickup: { latitude: '[REDACTED]', longitude: '[REDACTED]' },
    });
  });

  it('redacts phone-like and bearer values in free text', () => {
    expect(
      redactForLog('phone +919876543210; Authorization: Bearer abc.def'),
    ).toBe(
      'phone [REDACTED_PHONE]; Authorization: Bearer [REDACTED]',
    );
  });
});

