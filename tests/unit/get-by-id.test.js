const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');
const hash = require('../../src/hash');

const credentials = ['test-user1@fragments-testing.com', 'test-password1'];

describe('GET /v1/fragments/:id', () => {
  test('unauthenticated requests are denied', () =>
    request(app).get('/v1/fragments/a-fragment').expect(401));

  test("returns an authenticated user's plain-text fragment", async () => {
    const data = Buffer.from('hello fragment');
    const fragment = new Fragment({
      ownerId: hash(credentials[0]),
      type: 'text/plain; charset=utf-8',
    });
    await fragment.setData(data);

    const res = await request(app)
      .get(`/v1/fragments/${fragment.id}`)
      .auth(...credentials)
      .expect(200)
      .expect('Content-Type', /text\/plain/)
      .expect('Vary', /Accept/);

    expect(res.text).toBe(data.toString());
    expect(res.headers['content-length']).toBe(String(data.length));
  });

  test("does not expose another user's fragment", async () => {
    const fragment = new Fragment({
      ownerId: hash('test-user2@fragments-testing.com'),
      type: 'text/plain',
    });
    await fragment.setData(Buffer.from('private'));

    await request(app)
      .get(`/v1/fragments/${fragment.id}`)
      .auth(...credentials)
      .expect(404);
  });

  test('returns 404 with an error response for a missing fragment', async () => {
    const res = await request(app)
      .get('/v1/fragments/missing')
      .auth(...credentials)
      .expect(404);
    expect(res.body).toEqual({
      status: 'error',
      error: { code: 404, message: 'Fragment not found' },
    });
  });

  test('returns a JSON fragment with its Content-Type', async () => {
    const fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'application/json' });
    await fragment.setData(Buffer.from('{"hello":"world"}'));

    const res = await request(app)
      .get(`/v1/fragments/${fragment.id}`)
      .auth(...credentials)
      .expect(200)
      .expect('Content-Type', /application\/json/);
    expect(res.body).toEqual({ hello: 'world' });
  });

  describe('Accept header', () => {
    const markdown = '# Hello\n\nSome *markdown*';
    let fragment;

    beforeEach(async () => {
      fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'text/markdown' });
      await fragment.setData(Buffer.from(markdown));
    });

    test('returns Markdown as-is when no Accept header is sent', async () => {
      const res = await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .auth(...credentials)
        .expect(200)
        .expect('Content-Type', /text\/markdown/);
      expect(res.text).toBe(markdown);
    });

    test('returns Markdown as Markdown when requested', async () => {
      const res = await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .set('Accept', 'text/markdown')
        .auth(...credentials)
        .expect(200)
        .expect('Content-Type', /text\/markdown/);
      expect(res.text).toBe(markdown);
    });

    test('converts Markdown to HTML when requested', async () => {
      const res = await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .set('Accept', 'text/html')
        .auth(...credentials)
        .expect(200)
        .expect('Content-Type', /text\/html/);
      expect(res.text).toContain('<h1>Hello</h1>');
      expect(res.text).toContain('<em>markdown</em>');
    });

    test('returns 406 for a format the fragment cannot be converted to', async () => {
      const res = await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .set('Accept', 'application/json')
        .auth(...credentials)
        .expect(406);
      expect(res.body).toEqual({
        status: 'error',
        error: { code: 406, message: 'Not Acceptable' },
      });
    });
  });

  test('returns a server error when fragment data cannot be read', async () => {
    const fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'text/plain' });
    await fragment.setData(Buffer.from('stored metadata'));
    const getData = jest
      .spyOn(Fragment.prototype, 'getData')
      .mockRejectedValue(new Error('data unavailable'));

    try {
      await request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .auth(...credentials)
        .expect(500);
    } finally {
      getData.mockRestore();
    }
  });
});
