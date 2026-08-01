import { ConflictException, Injectable } from '@nestjs/common';
import type { RideStatus } from '@ridemitra/contracts';

const FORWARD_ORDER: RideStatus[] = [
  'REQUESTED',
  'CONFIRMED',
  'DRIVER_ASSIGNED',
  'DRIVER_ARRIVING',
  'DRIVER_ARRIVED',
  'IN_PROGRESS',
  'COMPLETED',
];
const TERMINAL = new Set<RideStatus>(['COMPLETED', 'CANCELLED', 'FAILED']);

@Injectable()
export class RideStateMachine {
  canTransition(current: RideStatus, target: RideStatus): boolean {
    if (current === target) return true;
    if (TERMINAL.has(current)) return false;
    if (target === 'CANCELLED' || target === 'FAILED') return true;
    const currentIndex = FORWARD_ORDER.indexOf(current);
    const targetIndex = FORWARD_ORDER.indexOf(target);
    return currentIndex >= 0 && targetIndex > currentIndex;
  }

  assertTransition(current: RideStatus, target: RideStatus): void {
    if (!this.canTransition(current, target)) {
      throw new ConflictException({
        code: 'INVALID_RIDE_TRANSITION',
        message: `Ride cannot transition from ${current} to ${target}`,
      });
    }
  }

  nextSandboxStatus(current: RideStatus): RideStatus | null {
    if (TERMINAL.has(current)) return null;
    const index = FORWARD_ORDER.indexOf(current);
    return index >= 0 && index < FORWARD_ORDER.length - 1
      ? FORWARD_ORDER[index + 1]!
      : null;
  }

  isTerminal(status: RideStatus): boolean {
    return TERMINAL.has(status);
  }
}
