const request = require('supertest');
const app = require('../../src/app');
const { Fragment } = require('../../src/model/fragment');
const hash = require('../../src/hash');

const credentials = ['test-user1@fragments-testing.com', 'test-password1'];

describe('GET /v1/fragments/:id/metadata', () => {
  test('unauthenticated requests are denied', () =>
    request(app).get('/v1/fragments/a-fragment/metadata').expect(401));

  test("returns an authenticated user's fragment metadata", async () => {
    const fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'text/plain' });
    await fragment.setData(Buffer.from('hello'));

    const res = await request(app)
      .get(`/v1/fragments/${fragment.id}/metadata`)
      .auth(...credentials)
      .expect(200);

    expect(res.body.status).toBe('ok');
    expect(res.body.fragment.id).toBe(fragment.id);
    expect(res.body.fragment.type).toBe('text/plain');
    expect(res.body.fragment.size).toBe(5);
  });

  test('returns 404 for an unknown id', () =>
    request(app)
      .get('/v1/fragments/does-not-exist/metadata')
      .auth(...credentials)
      .expect(404));
});
