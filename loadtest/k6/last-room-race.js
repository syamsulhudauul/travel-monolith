import http from 'k6/http';
import { check } from 'k6';
import { Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const CONCURRENT_VUS = Number(__ENV.RACE_VUS || 25);

const winners = new Counter('last_room_winners');
const conflicts = new Counter('last_room_conflicts');
const oversold = new Counter('oversold');

export const options = {
  scenarios: {
    last_room_race: {
      executor: 'per-vu-iterations',
      vus: CONCURRENT_VUS,
      iterations: 1,
      maxDuration: '30s',
    },
  },
  thresholds: {
    oversold: ['count==0'],
    last_room_winners: ['count==1'],
  },
};

export default function () {
  const idemKey = `race-${__VU}-${__ITER}-${Date.now()}`;
  const payload = JSON.stringify({
    roomTypeId: 'rt-lab-last-room',
    checkIn: '2027-01-10',
    checkOut: '2027-01-11',
    rooms: 1,
    guests: 2,
    guestName: `Race Guest ${__VU}`,
    guestEmail: `race-vu-${__VU}@example.com`,
    currency: 'JPY',
  });

  const res = http.post(`${BASE_URL}/api/v1/bookings/holds`, payload, {
    headers: {
      'Content-Type': 'application/json',
      'Idempotency-Key': idemKey,
    },
    tags: { endpoint: 'bookings_holds_race' },
  });

  if (res.status === 200 || res.status === 201) {
    winners.add(1);
    if (__VU > 1 && winners) {
      // Threshold last_room_winners == 1 enforces exact 1 winner across all VUs.
    }
  } else if (res.status === 409 || res.status === 422) {
    conflicts.add(1);
  } else {
    oversold.add(res.status >= 500 ? 0 : 1);
  }

  check(res, {
    'hold status is 200/201 or 409/422': (r) =>
      r.status === 200 || r.status === 201 || r.status === 409 || r.status === 422,
  });
}

export function handleSummary(data) {
  const winCount = (data.metrics.last_room_winners && data.metrics.last_room_winners.values.count) || 0;
  if (winCount > 1) {
    console.error(`RACE FAILURE: ${winCount} winners for 1 last room (oversold=${winCount - 1})`);
  }
  return {
    stdout: JSON.stringify(
      {
        winners: winCount,
        conflicts: (data.metrics.last_room_conflicts && data.metrics.last_room_conflicts.values.count) || 0,
        oversold: winCount > 1 ? winCount - 1 : 0,
      },
      null,
      2
    ) + '\n',
  };
}
