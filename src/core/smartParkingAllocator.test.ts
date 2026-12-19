import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialSmartParkingState,
  formatParkingReportForChat,
  parkProcessInSpot,
  reserveVipParkingSpot,
  runSmartValetDefragmentation,
  vacateParkingSpot,
} from './smartParkingAllocator';

describe('Smart Earth Parking Allocator (RAM & CPU)', () => {
  it('initializes designated spots with exact occupancy sensors and 0 uncertainty', () => {
    const parking = createInitialSmartParkingState(32, 128);
    assert.equal(parking.totalCpuBays, 32);
    assert.equal(parking.totalRamSlots, 128);
    assert.equal(parking.sensorMatrixActive, true);

    // Initial occupancy checks
    assert.equal(parking.cpuBays.length, 32);
    assert.equal(parking.ramSlots.length, 128);

    // Verify first 4 CPU bays are occupied by Linux_Shadow_Kernel
    assert.equal(parking.cpuBays[0].status, 'occupied');
    assert.equal(parking.cpuBays[0].sensorState, 'red');
    assert.equal(parking.cpuBays[0].id, 'P-CPU-01');

    // Verify VIP reservation
    const vipBays = parking.cpuBays.filter((b) => b.status === 'reserved_vip');
    assert.ok(vipBays.length > 0);

    // Verify free bays exist
    const freeBays = parking.cpuBays.filter((b) => b.status === 'free');
    assert.ok(freeBays.length > 0);
    assert.equal(freeBays[0].sensorState, 'green');

    // Verify RAM slots
    assert.equal(parking.ramSlots[0].status, 'occupied');
    assert.equal(parking.ramSlots[0].id, 'P-RAM-001');
    assert.equal(parking.ramSlots[0].addressHex, '0x00');
  });

  it('allows parking a process into a free spot and turning sensor to red', () => {
    const parking = createInitialSmartParkingState(32, 128);
    const freeBay = parking.cpuBays.find((b) => b.status === 'free');
    assert.ok(freeBay);

    const res = parkProcessInSpot(parking, freeBay.id, 'QuantumTelemetryTask', 999);
    assert.equal(res.ok, true);
    const updatedBay = res.state.cpuBays.find((b) => b.id === freeBay.id);
    assert.equal(updatedBay?.status, 'occupied');
    assert.equal(updatedBay?.sensorState, 'red');
    assert.equal(updatedBay?.occupantPid, 999);
  });

  it('vacates a spot and turns sensor to green', () => {
    const parking = createInitialSmartParkingState(32, 128);
    const occupiedBay = parking.cpuBays.find((b) => b.status === 'occupied');
    assert.ok(occupiedBay);

    const res = vacateParkingSpot(parking, occupiedBay.id);
    assert.equal(res.ok, true);
    const updatedBay = res.state.cpuBays.find((b) => b.id === occupiedBay.id);
    assert.equal(updatedBay?.status, 'free');
    assert.equal(updatedBay?.sensorState, 'green');
    assert.equal(updatedBay?.occupantName, undefined);
  });

  it('reserves a VIP parking spot for Linux_Shadow_SI_VM and turns sensor to blue', () => {
    const parking = createInitialSmartParkingState(32, 128);
    const freeRam = parking.ramSlots.find((s) => s.status === 'free');
    assert.ok(freeRam);

    const res = reserveVipParkingSpot(parking, freeRam.id, 'VIP Rezerwa dla Mateusza Mitka');
    assert.equal(res.ok, true);
    const updatedRam = res.state.ramSlots.find((s) => s.id === freeRam.id);
    assert.equal(updatedRam?.status, 'reserved_vip');
    assert.equal(updatedRam?.sensorState, 'blue');
  });

  it('runs Smart Valet defragmentation and groups free spots without fragmentation', () => {
    const parking = createInitialSmartParkingState(32, 128);
    // Vacate a middle spot to create a hole
    const midSlot = parking.ramSlots[20];
    const withHole = vacateParkingSpot(parking, midSlot.id).state;

    const defrag = runSmartValetDefragmentation(withHole);
    assert.equal(defrag.state.fragmentationPercent, 0);
    assert.ok(defrag.message.includes('Inteligentny Valet'));
  });

  it('formats parking report for conversational chat inquiry', () => {
    const parking = createInitialSmartParkingState(32, 128);
    const report = formatParkingReportForChat(parking);
    assert.ok(report.includes('Raport Inteligentnego Parkingu'));
    assert.ok(report.includes('Wolne'));
    assert.ok(report.includes('Zajęte'));
    assert.ok(report.includes('Zarezerwowane VIP'));
  });
});
