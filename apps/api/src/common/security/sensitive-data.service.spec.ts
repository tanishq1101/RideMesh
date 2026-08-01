import { randomBytes } from 'node:crypto';

import { SensitiveDataService } from './sensitive-data.service';

describe('SensitiveDataService', () => {
  const service = new SensitiveDataService(
    randomBytes(32).toString('base64'),
    'lookup-secret-with-at-least-32-characters',
  );

  it('encrypts with a random IV and decrypts losslessly', () => {
    const first = service.encrypt('+919876543210');
    const second = service.encrypt('+919876543210');

    expect(first).not.toEqual(second);
    expect(service.decrypt(first)).toBe('+919876543210');
  });

  it('creates deterministic lookup hashes without exposing input', () => {
    const first = service.lookupHash('+919876543210');
    const second = service.lookupHash('+919876543210');

    expect(first).toEqual(second);
    expect(first).not.toContain('9876543210');
  });
});

