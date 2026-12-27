const { test, expect } = require('@playwright/test');
const { API, ADMIN_TOKEN, SAKHWA_SECONDS, sendSeat, getAdminItems, resetSeat } = require('./helpers/api');

const SEAT_1 = '4-03'; // 좌석 상태 테스트용
const SEAT_2 = '4-04'; // 사석화 테스트용

// TC-Reserve-02 가 01 에 이어지므로 순서대로 실행
test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ request }) => {
  await resetSeat(request, SEAT_1);
  await resetSeat(request, SEAT_2);
});

test.afterAll(async ({ request }) => {
  await resetSeat(request, SEAT_1);
  await resetSeat(request, SEAT_2);
});

// 4층 좌석 목록에서 좌석 하나의 현재 상태 가져오기
async function getSeatStatus(request, seatId) {
  const res = await request.get(`${API}/floors/4`);
  const body = await res.json();
  const seat = body.seats.find((s) => (s.seat_id || s.id) === seatId);
  return seat.status;
}

test('TC-Seat-01 키가 없으면 401, 좌석 상태는 그대로', async ({ request }) => {
  const res = await request.post(`${API}/seat-status`, {
    data: { seat_id: SEAT_1, status: 'inUse' },
  });
  expect(res.status()).toBe(401);
  expect(await getSeatStatus(request, SEAT_1)).toBe('available');
});

test('TC-Seat-02 키가 틀리면 401, 좌석 상태는 그대로', async ({ request }) => {
  const res = await request.post(`${API}/seat-status`, {
    headers: { 'X-Detector-Key': 'wrong-key' },
    data: { seat_id: SEAT_1, status: 'inUse' },
  });
  expect(res.status()).toBe(401);
  expect(await getSeatStatus(request, SEAT_1)).toBe('available');
});

test('TC-Seat-03 키가 맞으면 200, 좌석 상태가 바뀜', async ({ request }) => {
  for (const status of ['inUse', 'occupied', 'available']) {
    const res = await sendSeat(request, SEAT_1, status);
    expect(res.status()).toBe(200);
    expect(await getSeatStatus(request, SEAT_1)).toBe(status);
  }
});

test('TC-Reserve-01 기준 시간 미만이면 수거 물품이 생기지 않음', async ({ request }) => {
  const res = await sendSeat(request, SEAT_2, 'occupied', ['book', 'book', 'laptop']);
  expect(res.status()).toBe(200);

  // 기준 시간보다 1초 짧게 기다리기
  await new Promise((resolve) => setTimeout(resolve, (SAKHWA_SECONDS - 1) * 1000));

  const items = await getAdminItems(request, SEAT_2, 'PENDING');
  expect(items).toHaveLength(0);
});

test('TC-Reserve-02 기준 시간이 지나면 PENDING 으로 등록됨', async ({ request }) => {
  // 물품이 등록될 때까지 최대 20초 동안 반복해서 확인
  await expect(async () => {
    const items = await getAdminItems(request, SEAT_2, 'PENDING');
    expect(items.length).toBeGreaterThan(0);
  }).toPass({ timeout: 20000 });
});

test('TC-Admin-01 관리자 토큰이 틀리면 401', async ({ request }) => {
  const res = await request.get(`${API}/admin/lost-items`, {
    headers: { 'X-Admin-Token': 'wrong-token-for-test' },
  });
  expect(res.status()).toBe(401);
});

test('TC-Admin-02 관리자 토큰이 맞으면 200', async ({ request }) => {
  const res = await request.get(`${API}/admin/lost-items`, {
    headers: { 'X-Admin-Token': ADMIN_TOKEN },
  });
  expect(res.status()).toBe(200);
});