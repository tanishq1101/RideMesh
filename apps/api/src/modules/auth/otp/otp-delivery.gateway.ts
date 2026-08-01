export abstract class OtpDeliveryGateway {
  abstract sendOtp(phoneNumber: string, otp: string): Promise<void>;
}

