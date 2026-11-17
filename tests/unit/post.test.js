const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const credentials = ['test-user1@fragments-testing.com', 'test-password1'];

describe('POST /v1/fragments', () => {
  test('unauthenticated requests are denied', () =>
    request(app).post('/v1/fragments').set('Content-Type', 'text/plain').send('hello').expect(401));

  test('creates a text fragment and returns its URL', async () => {
    const body = 'hello world';
    const res = await request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'text/plain; charset=utf-8')
      .set('Host', 'fragments.test')
      .auth(...credentials)
      .send(body)
      .expect(201);

    const { fragment } = res.body;
    expect(res.body.status).toBe('ok');
    expect(fragment).toMatchObject({
      ownerId: hash(credentials[0]),
      type: 'text/plain; charset=utf-8',
      size: Buffer.byteLength(body),
    });
    expect(fragment.id).toEqual(expect.any(String));
    expect(Date.parse(fragment.created)).not.toBeNaN();
    expect(Date.parse(fragment.updated)).not.toBeNaN();
    expect(res.headers.location).toBe(`http://fragments.test/v1/fragments/${fragment.id}`);
  });

  test('creates a JSON fragment', async () => {
    const body = JSON.stringify({ hello: 'world' });
    const res = await request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'application/json')
      .auth(...credentials)
      .send(body)
      .expect(201);

    expect(res.body.fragment).toMatchObject({
      type: 'application/json',
      size: Buffer.byteLength(body),
    });
    expect(res.headers.location).toMatch(`/v1/fragments/${res.body.fragment.id}`);
  });

  test('creates a Markdown fragment', async () => {
    const body = '# Hello\n\nSome *markdown*';
    const res = await request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'text/markdown')
      .auth(...credentials)
      .send(body)
      .expect(201);

    expect(res.body.fragment).toMatchObject({
      type: 'text/markdown',
      size: Buffer.byteLength(body),
    });
  });

  test('rejects unsupported content types', async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'application/msword')
      .auth(...credentials)
      .send('{}')
      .expect(415);
    expect(res.body).toEqual({
      status: 'error',
      error: { code: 415, message: 'Unsupported Media Type' },
    });
  });

  test('created fragments can be retrieved from the Location URL', async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'text/plain')
      .auth(...credentials)
      .send('round trip')
      .expect(201);

    const { pathname } = new URL(res.headers.location);
    const get = await request(app)
      .get(pathname)
      .auth(...credentials)
      .expect(200);
    expect(get.text).toBe('round trip');
  });

  test('exposes the Location header to cross-origin clients', async () => {
    const res = await request(app)
      .post('/v1/fragments')
      .set('Origin', 'http://localhost:1234')
      .set('Content-Type', 'text/plain')
      .auth(...credentials)
      .send('cors')
      .expect(201);
    expect(res.headers['access-control-expose-headers']).toMatch(/Location/);
  });

  test('rejects malformed content types', () =>
    request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'not-a-media-type')
      .auth(...credentials)
      .send('hello')
      .expect(415));

  test('uses API_URL for the Location header when configured', async () => {
    const originalApiUrl = process.env.API_URL;
    process.env.API_URL = 'https://api.example.com';

    try {
      const res = await request(app)
        .post('/v1/fragments')
        .set('Content-Type', 'text/plain')
        .auth(...credentials)
        .send('hello')
        .expect(201);

      expect(res.headers.location).toBe(
        `https://api.example.com/v1/fragments/${res.body.fragment.id}`
      );
    } finally {
      if (originalApiUrl === undefined) {
        delete process.env.API_URL;
      } else {
        process.env.API_URL = originalApiUrl;
      }
    }
  });

  test('returns a server error when fragment storage fails', async () => {
    const setData = jest
      .spyOn(Fragment.prototype, 'setData')
      .mockRejectedValue(new Error('storage unavailable'));

    try {
      await request(app)
        .post('/v1/fragments')
        .set('Content-Type', 'text/plain')
        .auth(...credentials)
        .send('hello')
        .expect(500);
    } finally {
      setData.mockRestore();
    }
  });

  test('returns a client error when the raw body exceeds the size limit', () =>
    request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'text/plain')
      .auth(...credentials)
      .send(Buffer.alloc(5 * 1024 * 1024 + 1))
      .expect(413));
});
