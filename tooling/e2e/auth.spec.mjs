import { test as base, expect, chromium } from '@playwright/test';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createBrowserBackend, createBrowserTls } from '../../apps/api/tests/browser-fixture.mjs';

const test = base.extend({
  tls: [
    async ({ browserName }, use) => {
      if (browserName !== 'chromium')
        throw new Error('Estas pruebas utilizan Chromium con el certificado de prueba fijado.');
      const tls = await createBrowserTls();
      try {
        await use(tls);
      } finally {
        await tls.close();
      }
    },
    { scope: 'worker' },
  ],
  browser: [
    async ({ tls }, use) => {
      // Confianza exclusiva en la clave del certificado efímero de estas pruebas; no se cambia el sistema.
      const browser = await chromium.launch({
        ...(existsSync('/Applications/Google Chrome.app') ? { channel: 'chrome' } : {}),
        args: [`--ignore-certificate-errors-spki-list=${tls.spki}`],
      });
      try {
        await use(browser);
      } finally {
        await browser.close();
      }
    },
    { scope: 'worker' },
  ],
  backend: async ({ tls }, use) => {
    const backend = await createBrowserBackend(tls);
    try {
      await use(backend);
    } finally {
      await backend.close();
    }
  },
});

async function login(page, backend, account = backend.accounts[0], password = account.password) {
  await page.goto(backend.url + '/iniciar-sesion');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(account.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
}

test('móvil: acceso privado, cookie, restauración y cierre sincronizado entre pestañas', async ({
  page,
  backend,
}) => {
  await page.goto(backend.url + '/mi-cuenta');
  await expect(page).toHaveURL(/iniciar-sesion/);
  await page.getByLabel('Correo electrónico', { exact: true }).fill(backend.accounts[0].email);
  await page.getByLabel('Contraseña', { exact: true }).fill('incorrecta');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('no son correctos');
  await page.getByLabel('Contraseña', { exact: true }).fill(backend.accounts[0].password);
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/mi-cuenta/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alba');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alba');
  const storage = await page.evaluate(() => ({
    cookie: document.cookie,
    local: Object.keys(localStorage),
    session: Object.keys(sessionStorage),
  }));
  expect(storage.cookie).not.toContain('__Host-drako-session');
  expect(storage.local).toEqual([]);
  expect(storage.session).toEqual([]);
  const other = await page.context().newPage();
  await other.goto(backend.url + '/mi-cuenta');
  await expect(other.getByRole('heading', { level: 1 })).toContainText('Alba');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/iniciar-sesion/);
  await expect(other).toHaveURL(/iniciar-sesion/);
  await expect(other.getByText('Alba')).toHaveCount(0);
  await other.close();
});

test('verificación: un solo envío, código incorrecto y login posterior al correo confirmado', async ({
  page,
  backend,
}) => {
  await login(page, backend, backend.accounts[1]);
  await expect(page).toHaveURL(/verificar-correo/);
  expect(backend.verification).toHaveLength(1);
  const code = backend.verification[0].code;
  await page.getByLabel('Código de 6 dígitos').fill(code === '000000' ? '000001' : '000000');
  await page.getByRole('button', { name: 'Verificar', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('quedan 4 intentos');
  await page.getByLabel('Código de 6 dígitos').fill(code);
  await page.getByRole('button', { name: 'Verificar', exact: true }).click();
  await expect(page).toHaveURL(/correo-verificado/);
  await expect(page.getByRole('status')).toContainText('Correo verificado');
  await login(page, backend, backend.accounts[1]);
  await expect(page).toHaveURL(/mis-perros/);
});

test('recuperación: código, contraseña nueva, sin sesión automática y nuevo login', async ({
  page,
  backend,
}) => {
  await page.goto(backend.url + '/recuperar-contrasena');
  await page.getByLabel('Correo electrónico', { exact: true }).fill(backend.accounts[0].email);
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await expect(page).toHaveURL(/codigo-recuperacion/);
  await page.getByLabel('Código de 6 dígitos').fill(backend.recovery[0].code);
  await page.getByRole('button', { name: 'Verificar', exact: true }).click();
  await expect(page).toHaveURL(/nueva-contrasena/);
  await page.getByLabel('Nueva contraseña', { exact: true }).fill('Contraseña nueva web 456');
  await page.getByRole('button', { name: 'Cambiar contraseña', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Contraseña actualizada');
  await page.getByRole('link', { name: 'Iniciar sesión', exact: true }).click();
  await login(page, backend, backend.accounts[0], 'Contraseña nueva web 456');
  await expect(page).toHaveURL(/mis-perros/);
});

test('registro: cuenta y propietario reales, aceptación y confirmación del correo', async ({
  page,
  backend,
}) => {
  await page.goto(backend.url + '/crear-cuenta');
  await page.getByLabel('Nombre', { exact: true }).fill('María');
  await page.getByLabel('Apellidos', { exact: true }).fill('De la Cruz');
  await page.getByLabel('Correo electrónico', { exact: true }).fill('nueva@drako.test');
  await page.getByLabel('Contraseña', { exact: true }).fill('Nueva cuenta web 789');
  await expect(page.getByRole('checkbox')).toBeEnabled();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page).toHaveURL(/verificar-correo/);
  const code = backend.verification.find((message) => message.email === 'nueva@drako.test').code;
  await page.getByLabel('Código de 6 dígitos').fill(code);
  await page.getByRole('button', { name: 'Verificar', exact: true }).click();
  await expect(page).toHaveURL(/iniciar-sesion/);
  await login(page, backend, { email: 'nueva@drako.test', password: 'Nueva cuenta web 789' });
  await expect(page).toHaveURL(/mis-perros/);
  await page.getByRole('link', { name: 'Mi cuenta', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('María');
});

test('registro no disponible y proveedores no conectados no simulan un acceso', async ({
  page,
  backend,
}) => {
  await page.route('**/api/v1/auth/registration-policy', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: '{"status":"unavailable"}',
    }),
  );
  await page.goto(backend.url + '/crear-cuenta');
  await expect(page.getByRole('status')).toContainText('registro no está disponible');
  await expect(page.getByRole('button', { name: 'Crear cuenta', exact: true })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Google', exact: true })).toBeDisabled();
  await page.goto(backend.url + '/nueva-contrasena');
  await expect(page).toHaveURL(/recuperar-contrasena/);
});

test('sesión no disponible y revocación mantienen el servidor como autoridad', async ({
  page,
  backend,
}) => {
  await login(page, backend);
  await expect(page).toHaveURL(/mis-perros/);
  await page.route('**/api/v1/auth/session', (route) =>
    route.fulfill({
      status: 503,
      contentType: 'application/json',
      body: '{"status":"unavailable"}',
    }),
  );
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'No pudimos comprobar tu sesión',
  );
  await expect(page).toHaveURL(/mis-perros/);
  await page.unroute('**/api/v1/auth/session');
  await page.getByRole('button', { name: 'Reintentar', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Cada historia');
  await backend.revoke();
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(page).toHaveURL(/iniciar-sesion/);
});

test('diseño móvil, escritorio y pantallas pequeñas conservan accesibilidad y ancho', async ({
  page,
  backend,
}) => {
  const previews = fileURLToPath(new URL('../../.local/previews/', import.meta.url));
  await mkdir(previews, { recursive: true });
  await page.goto(backend.url + '/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('heading', { name: /Toda una vida/ })).toBeVisible();
  await page.screenshot({ path: previews + 'welcome-mobile.png', fullPage: true });
  await page.getByRole('link', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page.getByLabel('Correo electrónico', { exact: true })).toBeVisible();
  await page.screenshot({ path: previews + 'login-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 320, height: 720 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.screenshot({ path: previews + 'login-desktop.png', fullPage: true });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel('Correo electrónico', { exact: true }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByLabel('Contraseña', { exact: true })).toBeFocused();
});
