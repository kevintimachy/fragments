const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');
const hash = require('../../src/hash');
const sharp = require('sharp');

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
        error: { code: 406, message: 'fragment cannot be returned as application/json' },
      });
    });
  });

  describe('conversions', () => {
    const create = async (type, data) => {
      const fragment = new Fragment({ ownerId: hash(credentials[0]), type });
      await fragment.setData(Buffer.from(data));
      return fragment;
    };
    const get = (fragment, accept) =>
      request(app)
        .get(`/v1/fragments/${fragment.id}`)
        .set('Accept', accept)
        .auth(...credentials);

    test('returns the original type for Accept: */*', async () => {
      const fragment = await create('text/markdown', '# Hi');
      const res = await get(fragment, '*/*').expect(200);
      expect(res.headers['content-type']).toMatch(/text\/markdown/);
      expect(res.text).toBe('# Hi');
    });

    test('converts HTML to plain text', async () => {
      const fragment = await create('text/html', '<p>hi</p>');
      const res = await get(fragment, 'text/plain').expect(200);
      expect(res.headers['content-type']).toMatch(/text\/plain/);
      expect(res.text).toBe('<p>hi</p>');
    });

    test('converts CSV to JSON', async () => {
      const fragment = await create('text/csv', 'a,b\n1,2\n');
      const res = await get(fragment, 'application/json').expect(200);
      expect(res.body).toEqual([{ a: '1', b: '2' }]);
    });

    test('converts JSON to YAML', async () => {
      const fragment = await create('application/json', '{"a":1}');
      const res = await get(fragment, 'application/yaml').expect(200);
      expect(res.headers['content-type']).toMatch(/application\/yaml/);
      expect(res.text).toBe('a: 1\n');
    });

    test('uses q values to pick the best available type', async () => {
      const fragment = await create('application/json', '{"a":1}');
      const res = await get(
        fragment,
        'text/html;q=1, application/yaml;q=0.5, text/plain;q=0.9'
      ).expect(200);
      expect(res.headers['content-type']).toMatch(/text\/plain/);
    });

    test('converts a PNG image to JPEG', async () => {
      const png = await sharp({
        create: { width: 2, height: 2, channels: 3, background: { r: 0, g: 0, b: 255 } },
      })
        .png()
        .toBuffer();
      const fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'image/png' });
      await fragment.setData(png);

      const res = await get(fragment, 'image/jpeg')
        .buffer(true)
        .parse((r, cb) => {
          const chunks = [];
          r.on('data', (c) => chunks.push(c));
          r.on('end', () => cb(null, Buffer.concat(chunks)));
        })
        .expect(200)
        .expect('Content-Type', 'image/jpeg');
      expect((await sharp(res.body).metadata()).format).toBe('jpeg');
    });

    test('returns 406 when a text fragment is requested as an image', async () => {
      const fragment = await create('text/plain', 'hi');
      const res = await get(fragment, 'image/png')
        .expect(406)
        .expect('Vary', /Accept/);
      expect(res.body.error.message).toBe('fragment cannot be returned as image/png');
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
