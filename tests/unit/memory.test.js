// tests/unit/memory.test.js

const {
  readFragment,
  writeFragment,
  readFragmentData,
  writeFragmentData,
  listFragments,
  deleteFragment,
} = require('../../src/model/data/memory');

describe('memory data backend', () => {
  test('writeFragment() returns nothing', async () => {
    const fragment = { ownerId: 'w1', id: 'a', type: 'text/plain', size: 0 };
    const result = await writeFragment(fragment);
    expect(result).toBe(undefined);
  });

  test('readFragment() returns what we writeFragment() into the db', async () => {
    const fragment = { ownerId: 'r1', id: 'a', type: 'text/plain', size: 5 };
    await writeFragment(fragment);
    expect(await readFragment('r1', 'a')).toEqual(fragment);
  });

  test('readFragment() with the wrong id returns nothing', async () => {
    await writeFragment({ ownerId: 'r2', id: 'a', type: 'text/plain', size: 0 });
    expect(await readFragment('r2', 'b')).toBe(undefined);
  });

  test('readFragment() with the wrong ownerId returns nothing', async () => {
    await writeFragment({ ownerId: 'r3', id: 'a', type: 'text/plain', size: 0 });
    expect(await readFragment('someone-else', 'a')).toBe(undefined);
  });

  test('writeFragment() stores a copy, so changing the original has no effect', async () => {
    const fragment = { ownerId: 'r4', id: 'a', type: 'text/plain', size: 1 };
    await writeFragment(fragment);
    fragment.size = 999;
    expect((await readFragment('r4', 'a')).size).toBe(1);
  });

  test('writeFragmentData() returns nothing', async () => {
    const result = await writeFragmentData('d1', 'a', Buffer.from('hi'));
    expect(result).toBe(undefined);
  });

  test('readFragmentData() returns what we writeFragmentData() into the db', async () => {
    const buffer = Buffer.from([1, 2, 3]);
    await writeFragmentData('d2', 'a', buffer);
    expect(await readFragmentData('d2', 'a')).toEqual(buffer);
  });

  test('readFragmentData() with the wrong id returns nothing', async () => {
    await writeFragmentData('d3', 'a', Buffer.from('x'));
    expect(await readFragmentData('d3', 'b')).toBe(undefined);
  });

  test('metadata and data are stored separately', async () => {
    await writeFragment({ ownerId: 's1', id: 'a', type: 'text/plain', size: 0 });
    expect(await readFragmentData('s1', 'a')).toBe(undefined);
  });

  test('listFragments() returns ids by default', async () => {
    await writeFragment({ ownerId: 'l1', id: 'x', type: 'text/plain', size: 0 });
    await writeFragment({ ownerId: 'l1', id: 'y', type: 'text/plain', size: 0 });
    expect(await listFragments('l1')).toEqual(['x', 'y']);
  });

  test('listFragments(ownerId, true) returns all of the fragment metadata', async () => {
    const fragment = { ownerId: 'l2', id: 'x', type: 'text/plain', size: 0 };
    await writeFragment(fragment);
    const results = await listFragments('l2', true);
    expect(results.map((value) => JSON.parse(value))).toEqual([fragment]);
  });

  test('listFragments() returns an empty array for a user with no fragments', async () => {
    expect(await listFragments('nobody')).toEqual([]);
  });

  test('deleteFragment() removes both metadata and data', async () => {
    await writeFragment({ ownerId: 'x1', id: 'a', type: 'text/plain', size: 1 });
    await writeFragmentData('x1', 'a', Buffer.from('a'));
    await deleteFragment('x1', 'a');
    expect(await readFragment('x1', 'a')).toBe(undefined);
    expect(await readFragmentData('x1', 'a')).toBe(undefined);
  });

  test('deleteFragment() throws for a fragment that does not exist', async () => {
    await expect(deleteFragment('x2', 'missing')).rejects.toThrow();
  });
});
