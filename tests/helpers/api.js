require('dotenv').config();

const API = process.env.API_URL;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN;
const DETECTOR_KEY = process.env.DETECTOR_KEY;
const SAKHWA_SECONDS = Number(process.env.SAKHWA_SECONDS);

// 좌석 상태 보내기 (AI 역할)
async function sendSeat(request, seatId, status, items) {
  return request.post(`${API}/seat-status`, {
    headers: { 'X-Detector-Key': DETECTOR_KEY },
    data: { seat_id: seatId, status: status, items: items },
  });
}

// 관리자 목록에서 해당 좌석의 물품만 가져오기
async function getAdminItems(request, seatId, status) {
  const res = await request.get(`${API}/admin/lost-items?status=${status}`, {
    headers: { 'X-Admin-Token': ADMIN_TOKEN },
  });
  const body = await res.json();
  return body.items.filter((item) => (item.seat_id || item.seat) === seatId);
}

// 학생에게 공개된 목록에서 해당 좌석의 물품만 가져오기
async function getPublicItems(request, seatId) {
  const res = await request.get(`${API}/lost-items`);
  const body = await res.json();
  return body.items.filter((item) => (item.seat_id || item.seat) === seatId);
}

// 좌석을 빈자리로 바꾸고 남은 물품을 수령 완료로 정리
async function resetSeat(request, seatId) {
  const headers = { 'X-Admin-Token': ADMIN_TOKEN };
  await sendSeat(request, seatId, 'available');

  const pendingItems = await getAdminItems(request, seatId, 'PENDING');
  for (const item of pendingItems) {
    await request.post(`${API}/admin/lost-items/${item.id}/confirm`, { headers, data: {} });
  }

  const storedItems = await getAdminItems(request, seatId, 'STORED');
  for (const item of storedItems) {
    await request.post(`${API}/admin/lost-items/${item.id}/claimed`, { headers });
  }
}

module.exports = {
  API, ADMIN_TOKEN, SAKHWA_SECONDS,
  sendSeat, getAdminItems, getPublicItems, resetSeat,
};