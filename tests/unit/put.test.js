const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const credentials = ['test-user1@fragments-testing.com', 'test-password1'];

const createFragment = async (type = 'text/plain', data = 'original') => {
  const fragment = new Fragment({ ownerId: hash(credentials[0]), type });
  await fragment.setData(Buffer.from(data));
  return fragment;
};

describe('PUT /v1/fragments/:id', () => {
  test('unauthenticated requests are denied', () =>
    request(app)
      .put('/v1/fragments/a-fragment')
      .set('Content-Type', 'text/plain')
      .send('hi')
      .expect(401));

  test("replaces an existing fragment's data and returns updated metadata", async () => {
    const fragment = await createFragment();
    const body = 'This is updated data';

    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'text/plain')
      .auth(...credentials)
      .send(body)
      .expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.body.fragment).toMatchObject({
      id: fragment.id,
      ownerId: hash(credentials[0]),
      type: 'text/plain',
      size: Buffer.byteLength(body),
      created: fragment.created,
    });
    expect(Date.parse(res.body.fragment.updated)).toBeGreaterThanOrEqual(
      Date.parse(fragment.updated)
    );

    // The new data is stored
    const updated = await Fragment.byId(hash(credentials[0]), fragment.id);
    expect((await updated.getData()).toString()).toBe(body);
  });

  test('allows a different charset for the same media type', async () => {
    const fragment = await createFragment('text/plain');
    await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'text/plain; charset=utf-8')
      .auth(...credentials)
      .send('new')
      .expect(200);
  });

  test('returns 400 if the Content-Type does not match the fragment type', async () => {
    const fragment = await createFragment('text/plain');
    const res = await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'text/markdown')
      .auth(...credentials)
      .send('# new')
      .expect(400);
    expect(res.body.status).toBe('error');
    expect(res.body.error.code).toBe(400);
  });

  test('returns 404 for a fragment that does not exist', async () => {
    const res = await request(app)
      .put('/v1/fragments/missing')
      .set('Content-Type', 'text/plain')
      .auth(...credentials)
      .send('hi')
      .expect(404);
    expect(res.body.error.code).toBe(404);
  });

  test("returns 404 for another user's fragment", async () => {
    const fragment = new Fragment({
      ownerId: hash('test-user2@fragments-testing.com'),
      type: 'text/plain',
    });
    await fragment.setData(Buffer.from('private'));

    await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'text/plain')
      .auth(...credentials)
      .send('hacked')
      .expect(404);
  });

  test('returns 415 for an unsupported Content-Type', async () => {
    const fragment = await createFragment();
    await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'application/msword')
      .auth(...credentials)
      .send('hi')
      .expect(415);
  });

  test('returns 415 for an invalid Content-Type', async () => {
    const fragment = await createFragment();
    await request(app)
      .put(`/v1/fragments/${fragment.id}`)
      .set('Content-Type', 'not a type')
      .auth(...credentials)
      .send('hi')
      .expect(415);
  });

  test('returns a server error when the data cannot be saved', async () => {
    const fragment = await createFragment();
    const setData = jest
      .spyOn(Fragment.prototype, 'setData')
      .mockRejectedValue(new Error('storage unavailable'));
    try {
      await request(app)
        .put(`/v1/fragments/${fragment.id}`)
        .set('Content-Type', 'text/plain')
        .auth(...credentials)
        .send('hi')
        .expect(500);
    } finally {
      setData.mockRestore();
    }
  });
});
