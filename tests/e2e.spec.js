const { test, expect } = require('@playwright/test');
const { ADMIN_TOKEN, sendSeat, getPublicItems, resetSeat } = require('./helpers/api');

const SEAT = '4-02';
const PLACE = '5층 안내데스크';
const VIDEO_SIZE = { width: 1280, height: 720 };

test.use({
  viewport: VIDEO_SIZE,
  video: { mode: 'on', size: VIDEO_SIZE },
  launchOptions: { slowMo: 500 },
});

test.beforeAll(async ({ request }) => {
  await resetSeat(request, SEAT);
});

test.afterAll(async ({ request }) => {
  await resetSeat(request, SEAT);
});

test('SC-E2E-01 사석화 감지 → 관리자 확인 → 학생 화면 노출 → 수령 완료', async ({ page, browser, request }) => {
  test.setTimeout(60000); // 사석화 대기 시간이 있어서 제한 시간을 늘림

  // 1. 관리자 로그인
  await page.goto('/#admin');
  await page.screenshot({ path: 'reports/shots/01-admin-login-1.png' });
  await page.getByPlaceholder('관리자 토큰').fill(ADMIN_TOKEN);
  await page.getByRole('button', { name: '로그인' }).click();
  await expect(page.getByText('로그아웃')).toBeVisible();
  await page.screenshot({ path: 'reports/shots/01-admin-login.png' });

  // 2. AI 대신 점유 상태를 보내고 사석화 알림 기다리기
  await sendSeat(request, SEAT, 'occupied', ['bottle', 'cup']);
  await expect(page.getByText('사석화 감지').first()).toBeVisible({ timeout: 30000 });
  await page.screenshot({ path: 'reports/shots/02-sakhwa.png' });

  // 3. 관리자가 확인하기 전에는 학생에게 공개되지 않아야 함
  const studentContext = await browser.newContext();
  const student = await studentContext.newPage();
  await student.goto('/');
  await student.screenshot({ path: 'reports/shots/03-1.png' });
  await student.getByText('수거 물품', { exact: true }).click();
  await expect(student.getByText('보관 중인 수거 물품이 없습니다')).toBeVisible();
  await student.screenshot({ path: 'reports/shots/03-2.png' });

  // 보관 장소를 적고 공개
  const placeInput = page.getByPlaceholder(/보관 장소/);
  const card = page.locator('div', { has: placeInput }).filter({ hasText: SEAT }).last();
  await card.getByPlaceholder(/보관 장소/).fill(PLACE);
  await card.getByRole('button', { name: '확인하고 학생에게 공개' }).click();
  await expect(page.getByText('보관 중').first()).toBeVisible();
  await page.screenshot({ path: 'reports/shots/03-confirmed.png' });

  // 4. 학생 화면에 물품이 보이는지 확인 (관리자와 다른 브라우저 창)
  await student.reload();
  await student.getByText('수거 물품', { exact: true }).first().click();
  await expect(student.getByText(PLACE).first()).toBeVisible();
  await expect(student.getByText(`${SEAT}번 좌석`).first()).toBeVisible();
  await student.screenshot({ path: 'reports/shots/04-student.png' });

  // 5. 관리자가 수령 완료 처리하면 공개 목록에서 사라짐
  const claimButton = page.getByRole('button', { name: '수령 완료' });
  const storedCard = page.locator('div', { has: claimButton }).filter({ hasText: SEAT }).last();
  await storedCard.getByRole('button', { name: '수령 완료' }).click();
  await expect(async () => {
    expect(await getPublicItems(request, SEAT)).toHaveLength(0);
  }).toPass({ timeout: 10000 });

  // 6. 학생 화면에서도 사라졌는지 확인
  await student.reload();
  await student.getByText('수거 물품', { exact: true }).click();
  await expect(student.getByText('보관 중인 수거 물품이 없습니다')).toBeVisible();
  await student.screenshot({ path: 'reports/shots/05-claimed.png' });

  await studentContext.close();
});
