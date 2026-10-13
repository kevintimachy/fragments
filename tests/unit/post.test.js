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

  test('rejects unsupported content types', () =>
    request(app)
      .post('/v1/fragments')
      .set('Content-Type', 'application/json')
      .auth(...credentials)
      .send('{}')
      .expect(415));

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

      expect(res.headers.location).toBe(`https://api.example.com/v1/fragments/${res.body.fragment.id}`);
    } finally {
      if (originalApiUrl === undefined) {
        delete process.env.API_URL;
      } else {
        process.env.API_URL = originalApiUrl;
      }
    }
  });

  test('returns a server error when fragment storage fails', async () => {
    const setData = jest.spyOn(Fragment.prototype, 'setData').mockRejectedValue(new Error('storage unavailable'));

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
