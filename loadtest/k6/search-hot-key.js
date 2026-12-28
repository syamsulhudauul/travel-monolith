import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const cacheHitRate = new Rate('search_cache_hit_rate');

export const options = {
  stages: [
    { duration: '20s', target: 30 },
    { duration: '45s', target: 120 },
    { duration: '20s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<250', 'p(99)<600'],
    search_cache_hit_rate: ['rate>0.80'],
  },
};

const hotKeys = [
  { city: 'Tokyo', checkIn: '2027-01-10', checkOut: '2027-01-12', guests: 2, rooms: 1, currency: 'JPY' },
  { city: 'Kyoto', checkIn: '2027-01-15', checkOut: '2027-01-18', guests: 2, rooms: 1, currency: 'JPY' },
];

export default function () {
  const key = hotKeys[Math.floor(Math.random() * hotKeys.length)];
  const url = `${BASE_URL}/api/v1/search/hotels?city=${key.city}&checkIn=${key.checkIn}&checkOut=${key.checkOut}&guests=${key.guests}&rooms=${key.rooms}&currency=${key.currency}`;

  const res = http.get(url, { tags: { endpoint: 'search_hotels' } });

  check(res, {
    'status is 200': (r) => r.status === 200,
    'has hotels array': (r) => {
      try {
        const body = r.json();
        return Array.isArray(body.hotels || body.items || body);
      } catch (_) {
        return false;
      }
    },
  });

  try {
    const body = res.json();
    const status = (body && body.cacheStatus) || res.headers['X-Cache-Status'] || '';
    cacheHitRate.add(String(status).toUpperCase() === 'HIT');
  } catch (_) {
    cacheHitRate.add(false);
  }

  sleep(0.1);
}
