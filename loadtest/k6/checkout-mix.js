import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '20s', target: 20 },
    { duration: '60s', target: 60 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<400', 'p(99)<900'],
  },
};

export default function () {
  const roll = Math.random();

  if (roll < 0.80) {
    // 80% search
    const cities = ['Tokyo', 'Kyoto', 'Osaka', 'Sapporo'];
    const city = cities[Math.floor(Math.random() * cities.length)];
    const res = http.get(
      `${BASE_URL}/api/v1/search/hotels?city=${city}&checkIn=2027-01-10&checkOut=2027-01-12&guests=2&rooms=1&currency=JPY`,
      { tags: { flow: 'search' } }
    );
    check(res, { 'search 200': (r) => r.status === 200 });
  } else if (roll < 0.92) {
    // 12% hotel detail / targeted search
    const res = http.get(
      `${BASE_URL}/api/v1/search/hotels?city=Tokyo&checkIn=2027-02-01&checkOut=2027-02-03&guests=2&rooms=1&currency=JPY`,
      { tags: { flow: 'hotel_detail' } }
    );
    check(res, { 'detail search 200': (r) => r.status === 200 });
  } else if (roll < 0.97) {
    // 5% quote validate
    const res = http.post(
      `${BASE_URL}/api/v1/quotes/validate`,
      JSON.stringify({
        roomTypeId: 'rt-tokyo-deluxe',
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        guests: 2,
        rooms: 1,
        currency: 'JPY',
      }),
      {
        headers: { 'Content-Type': 'application/json' },
        tags: { flow: 'quote_validate' },
      }
    );
    check(res, { 'quote validate 2xx/4xx': (r) => r.status >= 200 && r.status < 500 });
  } else {
    // 3% hold -> confirm or cancel
    const holdKey = `mix-hold-${__VU}-${__ITER}-${Date.now()}`;
    const holdRes = http.post(
      `${BASE_URL}/api/v1/bookings/holds`,
      JSON.stringify({
        roomTypeId: 'rt-tokyo-deluxe',
        checkIn: '2027-01-10',
        checkOut: '2027-01-12',
        guests: 2,
        rooms: 1,
        guestName: `Mix Guest ${__VU}`,
        guestEmail: `mix-${__VU}@example.com`,
        currency: 'JPY',
      }),
      {
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': holdKey,
        },
        tags: { flow: 'hold' },
      }
    );

    if (holdRes.status === 200 || holdRes.status === 201) {
      let bookingId = '';
      try {
        const body = holdRes.json();
        bookingId = body.bookingId || body.id || '';
      } catch (_) {}

      if (bookingId) {
        const action = Math.random() < 0.7 ? 'confirm' : 'cancel';
        const actRes = http.post(
          `${BASE_URL}/api/v1/bookings/${bookingId}/${action}`,
          '{}',
          {
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': `${holdKey}-${action}`,
            },
            tags: { flow: action },
          }
        );
        check(actRes, { 'confirm/cancel 2xx/409': (r) => r.status < 500 });
      }
    }
  }

  sleep(0.2);
}
