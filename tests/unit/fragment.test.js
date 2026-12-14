const sharp = require('sharp');
const { Fragment } = require('../../src/model/fragment');

// Wait for a certain number of ms (default 50). Feel free to change this value
// if it isn't long enough for your test runs. Returns a Promise.
const wait = async (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms));

const validTypes = [
  `text/plain`,
  `text/markdown`,
  `text/html`,
  `text/csv`,
  `application/json`,
  `application/yaml`,
  `image/png`,
  `image/jpeg`,
  `image/webp`,
  `image/gif`,
  `image/avif`,
];

describe('Fragment class', () => {
  test('common formats are supported', () => {
    validTypes.forEach((format) => expect(Fragment.isSupportedType(format)).toBe(true));
  });

  describe('Fragment()', () => {
    test('ownerId and type are required', () => {
      expect(() => new Fragment({})).toThrow();
    });

    test('ownerId is required', () => {
      expect(() => new Fragment({ type: 'text/plain', size: 1 })).toThrow();
    });

    test('type is required', () => {
      expect(() => new Fragment({ ownerId: '1234', size: 1 })).toThrow();
    });

    test('type can be a simple media type', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain', size: 0 });
      expect(fragment.type).toEqual('text/plain');
    });

    test('type can include a charset', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });
      expect(fragment.type).toEqual('text/plain; charset=utf-8');
    });

    test('size gets set to 0 if missing', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain' });
      expect(fragment.size).toBe(0);
    });

    test('size must be a number', () => {
      expect(() => new Fragment({ ownerId: '1234', type: 'text/plain', size: '1' })).toThrow();
    });

    test('size can be 0', () => {
      expect(() => new Fragment({ ownerId: '1234', type: 'text/plain', size: 0 })).not.toThrow();
    });

    test('size cannot be negative', () => {
      expect(() => new Fragment({ ownerId: '1234', type: 'text/plain', size: -1 })).toThrow();
    });

    test('invalid types throw', () => {
      expect(
        () => new Fragment({ ownerId: '1234', type: 'application/msword', size: 1 })
      ).toThrow();
    });

    test('valid types can be set', () => {
      validTypes.forEach((format) => {
        const fragment = new Fragment({ ownerId: '1234', type: format, size: 1 });
        expect(fragment.type).toEqual(format);
      });
    });

    test('fragments have an id', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain', size: 1 });
      expect(fragment.id).toMatch(
        /^[0-9a-fA-F]{8}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{4}\b-[0-9a-fA-F]{12}$/
      );
    });

    test('fragments use id passed in if present', () => {
      const fragment = new Fragment({
        id: 'id',
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });
      expect(fragment.id).toEqual('id');
    });

    test('fragments get a created datetime string', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });
      expect(Date.parse(fragment.created)).not.toBeNaN();
    });

    test('fragments get an updated datetime string', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain',
        size: 1,
      });
      expect(Date.parse(fragment.updated)).not.toBeNaN();
    });
  });

  describe('isSupportedType()', () => {
    test('common text types are supported, with and without charset', () => {
      expect(Fragment.isSupportedType('text/plain')).toBe(true);
      expect(Fragment.isSupportedType('text/plain; charset=utf-8')).toBe(true);
      expect(Fragment.isSupportedType('text/markdown; charset=utf-8')).toBe(true);
      expect(Fragment.isSupportedType('text/csv')).toBe(true);
    });

    test('application/json is supported', () => {
      expect(Fragment.isSupportedType('application/json')).toBe(true);
      expect(Fragment.isSupportedType('application/json; charset=utf-8')).toBe(true);
    });

    test('other types are not supported', () => {
      expect(Fragment.isSupportedType('application/octet-stream')).toBe(false);
      expect(Fragment.isSupportedType('application/msword')).toBe(false);
      expect(Fragment.isSupportedType('audio/webm')).toBe(false);
      expect(Fragment.isSupportedType('video/ogg')).toBe(false);
      expect(Fragment.isSupportedType('not-a-media-type')).toBe(false);
    });

    test('text types that are not in the spec are not supported', () => {
      expect(Fragment.isSupportedType('text/xyz')).toBe(false);
      expect(Fragment.isSupportedType('text/javascript')).toBe(false);
    });
  });

  describe('mimeType, isText', () => {
    test('mimeType returns the mime type without charset', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });
      expect(fragment.type).toEqual('text/plain; charset=utf-8');
      expect(fragment.mimeType).toEqual('text/plain');
    });

    test('mimeType returns the mime type if charset is missing', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain', size: 0 });
      expect(fragment.type).toEqual('text/plain');
      expect(fragment.mimeType).toEqual('text/plain');
    });

    test('isText return expected results', () => {
      // Text fragment
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });
      expect(fragment.isText).toBe(true);
    });
  });

  describe('formats', () => {
    test('formats returns the expected result for plain text', () => {
      const fragment = new Fragment({
        ownerId: '1234',
        type: 'text/plain; charset=utf-8',
        size: 0,
      });
      expect(fragment.formats).toEqual(['text/plain']);
    });

    test('markdown fragments can also be converted to html and plain text', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/markdown', size: 0 });
      expect(fragment.formats).toEqual(['text/markdown', 'text/html', 'text/plain']);
    });

    test('json fragments can be converted to yaml and plain text', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'application/json', size: 0 });
      expect(fragment.formats).toEqual(['application/json', 'application/yaml', 'text/plain']);
    });

    test('csv fragments can be converted to plain text and json', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/csv', size: 0 });
      expect(fragment.formats).toEqual(['text/csv', 'text/plain', 'application/json']);
    });

    test('image fragments can be converted to every image type, original first', () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'image/jpeg', size: 0 });
      expect(fragment.formats[0]).toBe('image/jpeg');
      expect([...fragment.formats].sort()).toEqual(
        ['image/avif', 'image/gif', 'image/jpeg', 'image/png', 'image/webp'].sort()
      );
    });
  });

  describe('isImage', () => {
    test('is true for images and false for text', () => {
      expect(new Fragment({ ownerId: '1234', type: 'image/png' }).isImage).toBe(true);
      expect(new Fragment({ ownerId: '1234', type: 'text/plain' }).isImage).toBe(false);
    });
  });

  describe('convert()', () => {
    const make = (type) => new Fragment({ ownerId: '1234', type, size: 0 });

    test('returns the data unchanged when converting to its own type', async () => {
      const data = Buffer.from('# Hello');
      expect(await make('text/markdown').convert(data, 'text/markdown')).toBe(data);
    });

    test('converts markdown to html', async () => {
      const html = await make('text/markdown').convert(Buffer.from('# Hello'), 'text/html');
      expect(Buffer.isBuffer(html)).toBe(true);
      expect(html.toString().trim()).toBe('<h1>Hello</h1>');
    });

    test.each(['text/markdown', 'text/html', 'text/csv', 'application/json', 'application/yaml'])(
      'returns %s data as-is for text/plain',
      async (type) => {
        const data = Buffer.from('some data');
        expect(await make(type).convert(data, 'text/plain')).toBe(data);
      }
    );

    test('converts csv to json', async () => {
      const json = await make('text/csv').convert(
        Buffer.from('name,qty\nbolt,10\nnut,20\n'),
        'application/json'
      );
      expect(JSON.parse(json.toString())).toEqual([
        { name: 'bolt', qty: '10' },
        { name: 'nut', qty: '20' },
      ]);
    });

    test('converts json to yaml', async () => {
      const out = await make('application/json').convert(
        Buffer.from('{"name":"bolt","sizes":[1,2]}'),
        'application/yaml'
      );
      expect(out.toString()).toBe('name: bolt\nsizes:\n  - 1\n  - 2\n');
    });

    test('rejects invalid json when converting to yaml', async () => {
      await expect(
        make('application/json').convert(Buffer.from('not json'), 'application/yaml')
      ).rejects.toThrow();
    });

    describe('images', () => {
      let png;
      beforeAll(async () => {
        png = await sharp({
          create: { width: 4, height: 4, channels: 3, background: { r: 255, g: 0, b: 0 } },
        })
          .png()
          .toBuffer();
      });

      test.each([
        ['image/jpeg', 'jpeg'],
        ['image/webp', 'webp'],
        ['image/gif', 'gif'],
        ['image/avif', 'heif'],
        ['image/png', 'png'],
      ])('converts png to %s', async (type, format) => {
        const out = await make('image/png').convert(png, type);
        expect((await sharp(out).metadata()).format).toBe(format);
      });

      test('converts other image types back to png', async () => {
        const jpeg = await sharp(png).jpeg().toBuffer();
        const out = await make('image/jpeg').convert(jpeg, 'image/png');
        expect((await sharp(out).metadata()).format).toBe('png');
      });
    });

    test('throws for unsupported conversions', async () => {
      await expect(make('text/plain').convert(Buffer.from('hi'), 'text/html')).rejects.toThrow();
      await expect(make('text/plain').convert(Buffer.from('hi'), 'image/png')).rejects.toThrow();
    });
  });

  describe('save(), getData(), setData(), byId(), byUser(), delete()', () => {
    test('byUser() returns an empty array if there are no fragments for this user', async () => {
      expect(await Fragment.byUser('1234')).toEqual([]);
    });

    test('a fragment can be created and save() stores a fragment for the user', async () => {
      const data = Buffer.from('hello');
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain', size: 0 });
      await fragment.save();
      await fragment.setData(data);

      const fragment2 = await Fragment.byId('1234', fragment.id);
      expect(fragment2).toEqual(fragment);
      expect(await fragment2.getData()).toEqual(data);
    });

    test('save() updates the updated date/time of a fragment', async () => {
      const ownerId = '7777';
      const fragment = new Fragment({ ownerId, type: 'text/plain', size: 0 });
      const modified1 = fragment.updated;
      await wait();
      await fragment.save();
      const fragment2 = await Fragment.byId(ownerId, fragment.id);
      expect(Date.parse(fragment2.updated)).toBeGreaterThan(Date.parse(modified1));
    });

    test('setData() updates the updated date/time of a fragment', async () => {
      const data = Buffer.from('hello');
      const ownerId = '7777';
      const fragment = new Fragment({ ownerId, type: 'text/plain', size: 0 });
      await fragment.save();
      const modified1 = fragment.updated;
      await wait();
      await fragment.setData(data);
      await wait();
      const fragment2 = await Fragment.byId(ownerId, fragment.id);
      expect(Date.parse(fragment2.updated)).toBeGreaterThan(Date.parse(modified1));
    });

    test("a fragment is added to the list of a user's fragments", async () => {
      const data = Buffer.from('hello');
      const ownerId = '5555';
      const fragment = new Fragment({ ownerId, type: 'text/plain', size: 0 });
      await fragment.save();
      await fragment.setData(data);

      expect(await Fragment.byUser(ownerId)).toEqual([fragment.id]);
    });

    test('full fragments are returned when requested for a user', async () => {
      const data = Buffer.from('hello');
      const ownerId = '6666';
      const fragment = new Fragment({ ownerId, type: 'text/plain', size: 0 });
      await fragment.save();
      await fragment.setData(data);

      expect(await Fragment.byUser(ownerId, true)).toEqual([fragment]);
    });

    test('setData() throws if not give a Buffer', () => {
      const fragment = new Fragment({ ownerId: '123', type: 'text/plain', size: 0 });
      expect(() => fragment.setData()).rejects.toThrow();
    });

    test('setData() updates the fragment size', async () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain', size: 0 });
      await fragment.save();
      await fragment.setData(Buffer.from('a'));
      expect(fragment.size).toBe(1);

      await fragment.setData(Buffer.from('aa'));
      const { size } = await Fragment.byId('1234', fragment.id);
      expect(size).toBe(2);
    });

    test('a fragment can be deleted', async () => {
      const fragment = new Fragment({ ownerId: '1234', type: 'text/plain', size: 0 });
      await fragment.save();
      await fragment.setData(Buffer.from('a'));

      await Fragment.delete('1234', fragment.id);
      expect(() => Fragment.byId('1234', fragment.id)).rejects.toThrow();
    });
  });
});
