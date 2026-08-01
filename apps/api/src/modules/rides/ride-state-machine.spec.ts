import { ConflictException } from '@nestjs/common';

import { RideStateMachine } from './ride-state-machine';

describe('RideStateMachine', () => {
  const machine = new RideStateMachine();

  it('allows deterministic forward progression and provider catch-up jumps', () => {
    expect(machine.canTransition('CONFIRMED', 'DRIVER_ASSIGNED')).toBe(true);
    expect(machine.canTransition('DRIVER_ASSIGNED', 'IN_PROGRESS')).toBe(true);
  });

  it('rejects regressions', () => {
    expect(() =>
      machine.assertTransition('DRIVER_ARRIVED', 'DRIVER_ARRIVING'),
    ).toThrow(ConflictException);
  });

  it('allows cancellation or failure from every non-terminal state', () => {
    expect(machine.canTransition('DRIVER_ARRIVING', 'CANCELLED')).toBe(true);
    expect(machine.canTransition('IN_PROGRESS', 'FAILED')).toBe(true);
  });

  it('keeps every terminal state terminal', () => {
    expect(machine.canTransition('COMPLETED', 'CANCELLED')).toBe(false);
    expect(machine.canTransition('CANCELLED', 'DRIVER_ASSIGNED')).toBe(false);
    expect(machine.canTransition('FAILED', 'CONFIRMED')).toBe(false);
  });

  it('produces the next sandbox status without skipping', () => {
    expect(machine.nextSandboxStatus('DRIVER_ASSIGNED')).toBe(
      'DRIVER_ARRIVING',
    );
    expect(machine.nextSandboxStatus('DRIVER_ARRIVING')).toBe(
      'DRIVER_ARRIVED',
    );
    expect(machine.nextSandboxStatus('COMPLETED')).toBeNull();
  });
});
