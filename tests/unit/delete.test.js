const request = require('supertest');
const app = require('../../src/app');
const hash = require('../../src/hash');
const { Fragment } = require('../../src/model/fragment');

const credentials = ['test-user1@fragments-testing.com', 'test-password1'];

describe('DELETE /v1/fragments/:id', () => {
  test('unauthenticated requests are denied', () =>
    request(app).delete('/v1/fragments/a-fragment').expect(401));

  test('deletes an existing fragment and returns 204 with no body', async () => {
    const fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'text/plain' });
    await fragment.setData(Buffer.from('delete me'));

    const res = await request(app)
      .delete(`/v1/fragments/${fragment.id}`)
      .auth(...credentials)
      .expect(204);
    expect(res.text).toBe('');

    // It's gone
    await expect(Fragment.byId(hash(credentials[0]), fragment.id)).rejects.toThrow();
    await request(app)
      .get(`/v1/fragments/${fragment.id}`)
      .auth(...credentials)
      .expect(404);
  });

  test('returns 404 for a fragment that does not exist', async () => {
    const res = await request(app)
      .delete('/v1/fragments/missing')
      .auth(...credentials)
      .expect(404);
    expect(res.body).toEqual({
      status: 'error',
      error: { code: 404, message: 'Fragment not found' },
    });
  });

  test("cannot delete another user's fragment", async () => {
    const fragment = new Fragment({
      ownerId: hash('test-user2@fragments-testing.com'),
      type: 'text/plain',
    });
    await fragment.setData(Buffer.from('private'));

    await request(app)
      .delete(`/v1/fragments/${fragment.id}`)
      .auth(...credentials)
      .expect(404);
    // Still there for its owner
    await expect(
      Fragment.byId(hash('test-user2@fragments-testing.com'), fragment.id)
    ).resolves.toBeDefined();
  });

  test('returns a server error when the fragment cannot be deleted', async () => {
    const fragment = new Fragment({ ownerId: hash(credentials[0]), type: 'text/plain' });
    await fragment.setData(Buffer.from('stuck'));
    const del = jest.spyOn(Fragment, 'delete').mockRejectedValue(new Error('storage unavailable'));
    try {
      await request(app)
        .delete(`/v1/fragments/${fragment.id}`)
        .auth(...credentials)
        .expect(500);
    } finally {
      del.mockRestore();
    }
  });
});
