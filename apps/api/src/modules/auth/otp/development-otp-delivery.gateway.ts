import { Injectable } from '@nestjs/common';

import { OtpDeliveryGateway } from './otp-delivery.gateway';

@Injectable()
export class DevelopmentOtpDeliveryGateway extends OtpDeliveryGateway {
  sendOtp(_phoneNumber: string, _otp: string): Promise<void> {
    return Promise.resolve();
  }
}

