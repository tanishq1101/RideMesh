import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';

export class SensitiveDataService {
  private readonly encryptionKey: Buffer;

  constructor(
    encryptionKeyBase64: string,
    private readonly lookupHmacSecret: string,
  ) {
    this.encryptionKey = Buffer.from(encryptionKeyBase64, 'base64');
    if (this.encryptionKey.length !== 32) {
      throw new Error('FIELD_ENCRYPTION_KEY must decode to exactly 32 bytes');
    }
    if (lookupHmacSecret.length < 32) {
      throw new Error('Lookup HMAC secret must contain at least 32 characters');
    }
  }

  encrypt(plaintext: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const ciphertext = Buffer.concat([
      cipher.update(plaintext, 'utf8'),
      cipher.final(),
    ]);
    const tag = cipher.getAuthTag();
    return ['v1', iv, tag, ciphertext]
      .map((part) =>
        typeof part === 'string' ? part : part.toString('base64url'),
      )
      .join('.');
  }

  decrypt(envelope: string): string {
    const [version, ivValue, tagValue, ciphertextValue] = envelope.split('.');
    if (
      version !== 'v1' ||
      ivValue === undefined ||
      tagValue === undefined ||
      ciphertextValue === undefined
    ) {
      throw new Error('Unsupported encrypted value');
    }
    const decipher = createDecipheriv(
      'aes-256-gcm',
      this.encryptionKey,
      Buffer.from(ivValue, 'base64url'),
    );
    decipher.setAuthTag(Buffer.from(tagValue, 'base64url'));
    return Buffer.concat([
      decipher.update(Buffer.from(ciphertextValue, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  lookupHash(value: string): string {
    return createHmac('sha256', this.lookupHmacSecret)
      .update(value)
      .digest('base64url');
  }

  secretHash(value: string, purpose: string): string {
    return createHmac('sha256', this.lookupHmacSecret)
      .update(`${purpose}\0${value}`)
      .digest('base64url');
  }

  constantTimeMatches(left: string, right: string): boolean {
    const leftBuffer = Buffer.from(left);
    const rightBuffer = Buffer.from(right);
    return (
      leftBuffer.length === rightBuffer.length &&
      timingSafeEqual(leftBuffer, rightBuffer)
    );
  }
}

