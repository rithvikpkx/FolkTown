import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/saltline/rng.ts';
import { TICK_DT } from '../../src/saltline/types.ts';
import {
  computeBailOutDamage,
  computeRunOverImpact,
  copyVehicleState,
  createVehicleCommand,
  createVehicleState,
  exitVehicle,
  findOccupantSeat,
  getVehicleSpeedKmh,
  isBoostAllowed,
  KMH_TO_MPS,
  NO_OCCUPANT,
  seatOccupantImmediate,
  stepVehicle,
  switchVehicleSeat,
  tryStartEnterVehicle,
  VEHICLE_BAILOUT_SPEED_KMH,
  VEHICLE_CLASS_IDS,
  VEHICLE_CLASSES,
  VEHICLE_ENTRY_MAX_DIST_M,
  VEHICLE_ENTRY_TICKS_ENCLOSED,
  VEHICLE_ENTRY_TICKS_TWO_WHEELER,
  type VehicleClassId,
  type VehicleGameMode,
} from '../../src/saltline/vehicles.ts';

describe('V-VEH-014 raycast-wheel handling by vehicle class & car-only boost', () => {
  it('hits flat-asphalt acceleration and top speed within +/-10% for all V-VEH-014 classes', () => {
    const expectedSpecs: readonly [VehicleClassId, number | null, number | null, number][] = [
      ['compact_car', 100, 9.0, 170],
      ['suv', 100, 10.0, 180],
      ['pickup', 100, 9.5, 175],
      ['sports_coupe', 100, 5.0, 250],
      ['transit_bus', 50, 12.0, 90],
      ['dump_truck', null, null, 80],
      ['excavator', null, null, 10],
      ['golf_cart', null, null, 25],
      ['bike', null, null, 30],
      ['scooter', null, null, 25],
    ];

    const fullThrottle = { ...createVehicleCommand(), throttle: 1 };

    for (const [classId, targetAccelKmh, targetAccelSec, targetTopKmh] of expectedSpecs) {
      const veh = createVehicleState(classId);
      let measuredAccelSec: number | null = null;

      // Step 90 s (5,400 ticks at 60 Hz) on flat dry asphalt.
      for (let tick = 1; tick <= 5400; tick++) {
        stepVehicle(veh, fullThrottle, TICK_DT, { mode: 'sandbox', surfaceGrip: 1.0 });
        const kmh = getVehicleSpeedKmh(veh);
        if (measuredAccelSec === null && targetAccelKmh !== null && kmh >= targetAccelKmh) {
          measuredAccelSec = tick * TICK_DT;
        }
      }

      const measuredTopKmh = getVehicleSpeedKmh(veh);
      expect(measuredTopKmh, `${classId} top speed`).toBeGreaterThanOrEqual(targetTopKmh * 0.9);
      expect(measuredTopKmh, `${classId} top speed`).toBeLessThanOrEqual(targetTopKmh * 1.1);

      if (targetAccelSec !== null) {
        expect(measuredAccelSec, `${classId} accel reached`).not.toBeNull();
        if (measuredAccelSec !== null) {
          expect(measuredAccelSec, `${classId} accel time`).toBeGreaterThanOrEqual(
            targetAccelSec * 0.9,
          );
          expect(measuredAccelSec, `${classId} accel time`).toBeLessThanOrEqual(
            targetAccelSec * 1.1,
          );
        }
      }
      expect(veh.groundedWheels).toBe(VEHICLE_CLASSES[classId].wheelCount);
    }
  });

  it('restricts Shift boost to cars only and only in Free Roam and Sandbox', () => {
    const boostModes: readonly VehicleGameMode[] = ['free_roam', 'sandbox'];
    const noBoostModes: readonly VehicleGameMode[] = ['ffa', 'tdm', 'snd', 'br', 'last_stand'];

    for (const classId of VEHICLE_CLASS_IDS) {
      const isCarBoostable =
        classId === 'compact_car' ||
        classId === 'suv' ||
        classId === 'pickup' ||
        classId === 'sports_coupe';
      for (const m of boostModes) {
        expect(isBoostAllowed(classId, m), `${classId} in ${m}`).toBe(isCarBoostable);
      }
      for (const m of noBoostModes) {
        expect(isBoostAllowed(classId, m), `${classId} in ${m}`).toBe(false);
      }
    }

    const normalCar = createVehicleState('compact_car');
    const boostedSandboxCar = createVehicleState('compact_car');
    const boostedTdmCar = createVehicleState('compact_car');
    const boostedBus = createVehicleState('transit_bus');
    const unboostedBus = createVehicleState('transit_bus');

    const cmdPlain = { ...createVehicleCommand(), throttle: 1, boost: false };
    const cmdBoost = { ...createVehicleCommand(), throttle: 1, boost: true };

    for (let tick = 0; tick < 90; tick++) {
      stepVehicle(normalCar, cmdPlain, TICK_DT, { mode: 'sandbox' });
      stepVehicle(boostedSandboxCar, cmdBoost, TICK_DT, { mode: 'sandbox' });
      stepVehicle(boostedTdmCar, cmdBoost, TICK_DT, { mode: 'tdm' });
      stepVehicle(boostedBus, cmdBoost, TICK_DT, { mode: 'sandbox' });
      stepVehicle(unboostedBus, cmdPlain, TICK_DT, { mode: 'sandbox' });
    }

    expect(getVehicleSpeedKmh(boostedSandboxCar)).toBeGreaterThan(
      getVehicleSpeedKmh(normalCar) + 5,
    );
    expect(getVehicleSpeedKmh(boostedTdmCar)).toBe(getVehicleSpeedKmh(normalCar));
    expect(getVehicleSpeedKmh(boostedBus)).toBe(getVehicleSpeedKmh(unboostedBus));
  });

  it('steers, brakes, reverses, and compresses raycast suspension over uneven terrain', () => {
    const car = createVehicleState('suv');
    const turnDrive = { ...createVehicleCommand(), throttle: 0.8, steer: 0.75 };
    for (let tick = 0; tick < 180; tick++) {
      stepVehicle(car, turnDrive, TICK_DT, {
        mode: 'sandbox',
        groundHeightAt: (x, z) => 0.25 * Math.sin(x * 0.2) + 0.2 * Math.cos(z * 0.2),
      });
    }
    expect(Math.abs(car.yaw)).toBeGreaterThan(0.3);
    expect(car.x).toBeGreaterThan(1.0);

    // Full brake to a stop, then continue holding S into reverse.
    const reverseCmd = { ...createVehicleCommand(), throttle: 0, brake: 1.0 };
    for (let tick = 0; tick < 300; tick++) {
      stepVehicle(car, reverseCmd, TICK_DT, { mode: 'sandbox' });
    }
    expect(car.forwardSpeedMps).toBeLessThan(-2.0);
  });
});

describe('V-VEH-011 entry distance, seat priority, 1–8 seat switching, safe exit & bail-out', () => {
  it('enforces 2.5 m door range, 0.8 s enclosed vs 0.3 s two-wheeler timers, and driver-first nearest seat', () => {
    const car = createVehicleState('compact_car');
    const idle = createVehicleCommand();

    // Too far (> 2.5 m from every door).
    const far = tryStartEnterVehicle(car, 1, {
      x: car.x + VEHICLE_CLASSES.compact_car.halfWidthM + VEHICLE_ENTRY_MAX_DIST_M + 0.5,
      y: car.y,
      z: car.z,
    });
    expect(far).toEqual({ ok: false, seatIndex: -1, ticksRequired: 0, reason: 'too_far' });

    // Standing on the right passenger side within 2.5 m when vehicle is empty -> STILL gets driver seat 0!
    const enterDriver = tryStartEnterVehicle(car, 1, {
      x: car.x + VEHICLE_CLASSES.compact_car.halfWidthM + 1.0,
      y: car.y,
      z: car.z + 0.5,
    });
    expect(enterDriver).toEqual({
      ok: true,
      seatIndex: 0,
      ticksRequired: VEHICLE_ENTRY_TICKS_ENCLOSED,
      reason: null,
    });

    // Not yet seated at tick 47; seated in driver seat at tick 48 (0.8 s).
    for (let t = 0; t < VEHICLE_ENTRY_TICKS_ENCLOSED - 1; t++) stepVehicle(car, idle);
    expect(car.driverId).toBe(NO_OCCUPANT);
    stepVehicle(car, idle);
    expect(car.driverId).toBe(1);
    expect(findOccupantSeat(car, 1)).toBe(0);

    // Second player standing near rear-right gets rear-right seat (seat 3) rather than front-right (seat 1).
    const enterRearRight = tryStartEnterVehicle(car, 2, {
      x: car.x + VEHICLE_CLASSES.compact_car.halfWidthM + 0.6,
      y: car.y,
      z: car.z - 0.8,
    });
    expect(enterRearRight.ok).toBe(true);
    expect(enterRearRight.seatIndex).toBe(3);

    // Scooter & bike take 0.3 s (18 ticks).
    for (const twoWheeler of ['bike', 'scooter'] as const) {
      const tw = createVehicleState(twoWheeler);
      const res = tryStartEnterVehicle(tw, 5, { x: tw.x + 1.2, y: tw.y, z: tw.z });
      expect(res.ok).toBe(true);
      expect(res.ticksRequired).toBe(VEHICLE_ENTRY_TICKS_TWO_WHEELER);
      for (let t = 0; t < VEHICLE_ENTRY_TICKS_TWO_WHEELER - 1; t++) stepVehicle(tw, idle);
      expect(tw.driverId).toBe(NO_OCCUPANT);
      stepVehicle(tw, idle);
      expect(tw.driverId).toBe(5);
    }
  });

  it('switches seats with keys 1–8 and refuses occupied or out-of-range seats', () => {
    const bus = createVehicleState('transit_bus');
    seatOccupantImmediate(bus, 10, 0);
    seatOccupantImmediate(bus, 11, 1);

    // Seat 2 (key 2) is occupied by player 11 -> refused.
    expect(switchVehicleSeat(bus, 10, 2)).toBe(false);
    expect(bus.driverId).toBe(10);

    // Driver switches to key 8 (seat 7) -> bus now has no driver (`NO_OCCUPANT`).
    expect(switchVehicleSeat(bus, 10, 8)).toBe(true);
    expect(bus.driverId).toBe(NO_OCCUPANT);
    expect(findOccupantSeat(bus, 10)).toBe(7);

    // Passenger 11 switches to key 1 (driver seat 0) -> becomes driver.
    expect(switchVehicleSeat(bus, 11, 1)).toBe(true);
    expect(bus.driverId).toBe(11);

    // Compact car only has 4 seats -> key 5 is refused.
    const car = createVehicleState('compact_car');
    seatOccupantImmediate(car, 3, 0);
    expect(switchVehicleSeat(car, 3, 5)).toBe(false);
  });

  it('places exiting players on a clear side (never inside a collider) and applies bail-out damage > 30 km/h', () => {
    const car = createVehicleState('compact_car', { x: 0, z: 0, yaw: 0 });
    seatOccupantImmediate(car, 1, 0);

    // Wall blocks the left side (x < -0.5); exit must pick the clear right side (x > +0.5).
    const clearRightOnly = (x: number, _y: number, _z: number): boolean => x > -0.5;
    const calmExit = exitVehicle(car, 1, clearRightOnly);
    expect(calmExit.ok).toBe(true);
    expect(calmExit.side).toBe('right');
    expect(clearRightOnly(calmExit.x, calmExit.y, calmExit.z)).toBe(true);
    expect(calmExit.bailOut).toBe(false);
    expect(calmExit.bailOutDamage).toBe(0);
    expect(car.driverId).toBe(NO_OCCUPANT);

    // Completely entombed on all 5 sides -> refuses exit instead of spawning inside solid geometry.
    seatOccupantImmediate(car, 1, 0);
    const blockedExit = exitVehicle(car, 1, () => false);
    expect(blockedExit.ok).toBe(false);
    expect(blockedExit.reason).toBe('blocked');
    expect(car.driverId).toBe(1);

    // Bail-out at 30 km/h exactly = 0 damage; > 30 km/h deals monotonically rising fall/tumble damage.
    expect(computeBailOutDamage(VEHICLE_BAILOUT_SPEED_KMH)).toBe(0);
    car.vz = 60 * KMH_TO_MPS;
    const bail60 = exitVehicle(car, 1);
    expect(bail60.ok).toBe(true);
    expect(bail60.bailOut).toBe(true);
    expect(bail60.bailOutDamage).toBeGreaterThan(20);
    expect(bail60.vz).toBeGreaterThan(5);

    seatOccupantImmediate(car, 1, 0);
    car.vz = 90 * KMH_TO_MPS;
    const bail90 = exitVehicle(car, 1);
    expect(bail90.bailOutDamage).toBeGreaterThan(bail60.bailOutDamage);
  });
});

describe('V-VEH-033 mode-aware run-over damage table, driver credit & protections', () => {
  const SPEEDS_KMH = [5, 10, 25, 50] as const;

  it('matches V-VEH-033 Sandbox damage table within +/-2 across all classes and credits driver on kill', () => {
    for (const classId of VEHICLE_CLASS_IDS) {
      const cat = VEHICLE_CLASSES[classId].category;
      for (const speedKmh of SPEEDS_KMH) {
        const veh = createVehicleState(classId);
        seatOccupantImmediate(veh, 7, 0, 0);
        veh.vz = speedKmh * KMH_TO_MPS;

        const res = computeRunOverImpact(
          veh,
          { id: 2, team: 1, health: 100 },
          { mode: 'sandbox', friendlyFire: false },
        );

        if (speedKmh < 10) {
          expect(res.damage, `${classId} @ ${speedKmh}`).toBe(0);
          expect(res.pushOnly).toBe(true);
          expect(res.lethal).toBe(false);
          continue;
        }

        if (cat === 'car') {
          const expected = 10 + (90 * (speedKmh - 10)) / 40;
          expect(Math.abs(res.damage - expected), `${classId} @ ${speedKmh}`).toBeLessThanOrEqual(
            2,
          );
          if (speedKmh === 50) {
            expect(res.lethal).toBe(true);
            expect(res.creditedDriverId).toBe(7);
            expect(res.causeIcon).toBe('vehicle');
          }
        } else if (cat === 'heavy') {
          if (speedKmh === 10) {
            expect(Math.abs(res.damage - 10)).toBeLessThanOrEqual(2);
          } else {
            // Bus, dump truck, and excavator are lethal (>= 100 dmg) from 25 km/h!
            expect(res.damage, `${classId} @ ${speedKmh}`).toBeGreaterThanOrEqual(100);
            expect(res.lethal).toBe(true);
            expect(res.creditedDriverId).toBe(7);
            expect(res.causeIcon).toBe('vehicle');
          }
        } else {
          // Bike & scooter deal at most 20 damage.
          expect(res.damage, `${classId} @ ${speedKmh}`).toBeLessThanOrEqual(20);
          expect(res.lethal).toBe(false);
          if (speedKmh >= 25) {
            expect(Math.abs(res.damage - 20)).toBeLessThanOrEqual(2);
          }
        }
      }
    }
  });

  it('deals zero damage in Free Roam at every speed, and respects spawn protection & friendly fire', () => {
    for (const classId of VEHICLE_CLASS_IDS) {
      for (const speedKmh of SPEEDS_KMH) {
        const veh = createVehicleState(classId);
        seatOccupantImmediate(veh, 3, 0, 0);
        veh.vz = speedKmh * KMH_TO_MPS;

        const freeRoam = computeRunOverImpact(
          veh,
          { id: 4, team: 1, health: 100 },
          { mode: 'free_roam' },
        );
        expect(freeRoam.damage, `${classId} @ ${speedKmh} free_roam`).toBe(0);
        expect(freeRoam.pushOnly).toBe(true);
        expect(freeRoam.lethal).toBe(false);
      }
    }

    const truck = createVehicleState('dump_truck');
    seatOccupantImmediate(truck, 3, 0, 0);
    truck.vz = 50 * KMH_TO_MPS;

    // Teammate in TDM (friendlyFire: false) -> 0 damage.
    expect(
      computeRunOverImpact(
        truck,
        { id: 5, team: 0, health: 100 },
        { mode: 'tdm', friendlyFire: false },
      ).damage,
    ).toBe(0);

    // Spawn-protected enemy -> 0 damage.
    expect(
      computeRunOverImpact(
        truck,
        { id: 6, team: 1, health: 100, spawnProtected: true },
        { mode: 'tdm' },
      ).damage,
    ).toBe(0);
  });
});

describe('V-VEH-047 10-minute (36,000-tick) deterministic client/server replay', () => {
  it('replays 36,000 ticks of driving commands to bit-identical state across client and server instances', () => {
    const TICKS = 36_000; // 10 minutes at 60 Hz
    const rng = new Rng(0x2026_0040);
    const groundHeightAt = (x: number, z: number): number =>
      1.2 * Math.sin(x * 0.015) * Math.cos(z * 0.015);

    const serverVeh = createVehicleState('sports_coupe', { x: 12.5, z: -40.0, yaw: 0.35 });
    const clientVeh = createVehicleState('sports_coupe', { x: 12.5, z: -40.0, yaw: 0.35 });
    seatOccupantImmediate(serverVeh, 1, 0, 0);
    seatOccupantImmediate(clientVeh, 1, 0, 0);

    const cmd = createVehicleCommand();
    const checkpoint = createVehicleState('sports_coupe');

    for (let tick = 1; tick <= TICKS; tick++) {
      cmd.seq = tick;
      const phase = tick % 600;
      cmd.throttle = phase < 420 ? 0.4 + 0.6 * rng.float() : 0;
      cmd.brake = phase >= 420 && phase < 520 ? 0.7 : 0;
      cmd.steer = Math.sin(tick * 0.03) * 0.65 + (rng.float() - 0.5) * 0.2;
      cmd.handbrake = phase >= 520 && phase < 550;
      cmd.boost = tick % 900 < 90;
      cmd.seatSelect = 0;

      // Verify mid-match snapshot copy + prediction replay produces zero divergence too.
      if (tick === 18_000) {
        copyVehicleState(checkpoint, serverVeh);
        copyVehicleState(clientVeh, checkpoint);
      }

      stepVehicle(serverVeh, cmd, TICK_DT, { mode: 'sandbox', surfaceGrip: 0.95, groundHeightAt });
      stepVehicle(clientVeh, cmd, TICK_DT, { mode: 'sandbox', surfaceGrip: 0.95, groundHeightAt });
    }

    expect(Object.is(clientVeh.x, serverVeh.x)).toBe(true);
    expect(Object.is(clientVeh.y, serverVeh.y)).toBe(true);
    expect(Object.is(clientVeh.z, serverVeh.z)).toBe(true);
    expect(Object.is(clientVeh.vx, serverVeh.vx)).toBe(true);
    expect(Object.is(clientVeh.vy, serverVeh.vy)).toBe(true);
    expect(Object.is(clientVeh.vz, serverVeh.vz)).toBe(true);
    expect(Object.is(clientVeh.yaw, serverVeh.yaw)).toBe(true);
    expect(Object.is(clientVeh.pitch, serverVeh.pitch)).toBe(true);
    expect(Object.is(clientVeh.roll, serverVeh.roll)).toBe(true);
    expect(Object.is(clientVeh.yawRate, serverVeh.yawRate)).toBe(true);
    expect(Object.is(clientVeh.boostEnergy, serverVeh.boostEnergy)).toBe(true);
    expect(clientVeh.wheelCompression).toEqual(serverVeh.wheelCompression);
    expect(clientVeh.wheelGrounded).toEqual(serverVeh.wheelGrounded);
    expect(clientVeh.seats).toEqual(serverVeh.seats);
  });
});
