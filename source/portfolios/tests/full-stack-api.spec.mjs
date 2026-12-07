import { expect, test } from '@playwright/test';
import { DatabaseSync } from 'node:sqlite';
import { withIsolatedBookingServer } from './behavior.mjs';

const slot = { id: 'SLOT-1000', time: '10:00 UTC' };

test('concurrent booking requests produce one booking and one slot conflict', async ({ request }) => {
  await withIsolatedBookingServer(async (url, database) => {
    const before = await request.get(`${url}/api/slots`);
    expect(await before.json()).toEqual({ slots: [{ ...slot, available: true }] });

    const post = () => request.post(`${url}/api/bookings`, { data: { slotId: slot.id } });
    const results = await Promise.all([post(), post()]);
    const ordered = results.sort((a, b) => a.status() - b.status());
    expect(ordered.map(response => response.status())).toEqual([201, 409]);
    const { bookingId } = await ordered[0].json();
    expect(bookingId).toMatch(/^[\da-f-]{36}$/);
    expect(await ordered[1].json()).toEqual({ message: 'This time was just booked. Refresh to see availability.' });

    const reader = new DatabaseSync(database, { readOnly: true });
    try {
      expect(reader.prepare('SELECT booking_id, slot_id FROM bookings').all()).toEqual([{ booking_id: bookingId, slot_id: slot.id }]);
    } finally {
      reader.close();
    }
    const after = await request.get(`${url}/api/slots`);
    expect(await after.json()).toEqual({ slots: [{ ...slot, available: false }] });
  });
});

test('malformed and unknown booking requests do not change availability', async ({ request }) => {
  await withIsolatedBookingServer(async url => {
    const bookings = `${url}/api/bookings`;
    const malformed = await request.post(bookings, { data: '{', headers: { 'Content-Type': 'application/json' } });
    expect(malformed.status()).toBe(400);
    const oversized = await request.post(bookings, { data: { slotId: 'x'.repeat(1024) } });
    expect(oversized.status()).toBe(400);
    for (const data of [{}, { slotId: 1000 }, { slotId: 'UNKNOWN' }]) {
      expect((await request.post(bookings, { data })).status()).toBe(400);
    }
    const after = await request.get(`${url}/api/slots`);
    expect(await after.json()).toEqual({ slots: [{ ...slot, available: true }] });
  });
});
