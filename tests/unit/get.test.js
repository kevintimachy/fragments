// tests/unit/get.test.js

const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');
const hash = require('../../src/hash');

const credentials = ['test-user1@fragments-testing.com', 'test-password1'];
const ownerId = hash(credentials[0]);

describe('GET /v1/fragments', () => {
  // If the request is missing the Authorization header, it should be forbidden
  test('unauthenticated requests are denied', () => request(app).get('/v1/fragments').expect(401));

  // If the wrong username/password pair are used (no such user), it should be forbidden
  test('incorrect credentials are denied', () =>
    request(app).get('/v1/fragments').auth('invalid@email.com', 'incorrect_password').expect(401));

  // Using a valid username/password pair should give a success result with a .fragments array
  test('authenticated users get a fragments array', async () => {
    const res = await request(app)
      .get('/v1/fragments')
      .auth(...credentials);
    expect(res.statusCode).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(Array.isArray(res.body.fragments)).toBe(true);
  });

  test("returns only the authenticated user's fragment IDs", async () => {
    const fragment = new Fragment({ ownerId, type: 'text/plain' });
    await fragment.setData(Buffer.from('owned by user one'));

    const other = new Fragment({
      ownerId: hash('test-user2@fragments-testing.com'),
      type: 'text/plain',
    });
    await other.setData(Buffer.from('owned by user two'));

    const res = await request(app)
      .get('/v1/fragments')
      .auth(...credentials)
      .expect(200);
    expect(res.body.fragments).toContain(fragment.id);
    expect(res.body.fragments).not.toContain(other.id);
  });

  test('unauthenticated requests get an error response', async () => {
    const res = await request(app).get('/v1/fragments').expect(401);
    expect(res.body).toEqual({ status: 'error', error: { code: 401, message: 'Unauthorized' } });
  });

  test("?expand=1 returns full metadata for the user's fragments", async () => {
    const fragment = new Fragment({ ownerId, type: 'text/plain' });
    await fragment.setData(Buffer.from('expanded'));

    const res = await request(app)
      .get('/v1/fragments?expand=1')
      .auth(...credentials)
      .expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.fragments).toContainEqual(JSON.parse(JSON.stringify(fragment)));
    res.body.fragments.forEach((value) => expect(value.ownerId).toBe(ownerId));
  });

  test('returns a server error when fragments cannot be listed', async () => {
    const error = new Error('database unavailable');
    const byUser = jest.spyOn(Fragment, 'byUser').mockRejectedValue(error);

    try {
      await request(app)
        .get('/v1/fragments')
        .auth(...credentials)
        .expect(500);
    } finally {
      byUser.mockRestore();
    }
  });
});
