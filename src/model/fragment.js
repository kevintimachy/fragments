// Use crypto.randomUUID() to create unique IDs, see:
// https://nodejs.org/api/crypto.html#cryptorandomuuidoptions
const { randomUUID } = require('crypto');
// Use https://www.npmjs.com/package/content-type to create/parse Content-Type headers
const contentType = require('content-type');
// Use https://www.npmjs.com/package/markdown-it to convert Markdown to HTML
const markdownIt = require('markdown-it');

// Functions for working with fragment metadata/data using our DB
const {
  readFragment,
  writeFragment,
  readFragmentData,
  writeFragmentData,
  listFragments,
  deleteFragment,
} = require('./data');

// Use https://www.npmjs.com/package/sharp to convert between image formats
const sharp = require('sharp');
// Use https://www.npmjs.com/package/js-yaml to convert JSON to YAML
const yaml = require('js-yaml');
// Use https://www.npmjs.com/package/csv-parse to convert CSV to JSON
const { parse: parseCsv } = require('csv-parse/sync');

const md = markdownIt();

const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];

// Every image type can be returned as any image type, with its own type first
const imageFormats = (type) => [type, ...IMAGE_TYPES.filter((t) => t !== type)];

// The supported fragment types, and the formats each one can be returned as
// (see spec 4.5.2). The original type comes first, so content negotiation
// prefers it whenever the client accepts it (e.g., Accept: */*).
const FORMATS = {
  'text/plain': ['text/plain'],
  'text/markdown': ['text/markdown', 'text/html', 'text/plain'],
  'text/html': ['text/html', 'text/plain'],
  'text/csv': ['text/csv', 'text/plain', 'application/json'],
  'application/json': ['application/json', 'application/yaml', 'text/plain'],
  'application/yaml': ['application/yaml', 'text/plain'],
  ...Object.fromEntries(IMAGE_TYPES.map((type) => [type, imageFormats(type)])),
};

const isSupportedMimeType = (type) => Object.hasOwn(FORMATS, type);

class Fragment {
  constructor({ id, ownerId, created, updated, type, size = 0 }) {
    if (!ownerId) {
      throw new Error('ownerId is required');
    }
    if (!type) {
      throw new Error('type is required');
    }
    if (typeof size !== 'number') {
      throw new Error('size must be a number');
    }
    if (size < 0) {
      throw new Error('size cannot be negative');
    }
    if (!Fragment.isSupportedType(type)) {
      throw new Error(`unsupported type: ${type}`);
    }

    this.id = id || randomUUID();
    this.ownerId = ownerId;
    this.created = created || new Date().toISOString();
    this.updated = updated || new Date().toISOString();
    this.type = type;
    this.size = size;
  }

  /**
   * Get all fragments (id or full) for the given user
   * @param {string} ownerId user's hashed email
   * @param {boolean} expand whether to expand ids to full fragments
   * @returns Promise<Array<Fragment>>
   */
  static async byUser(ownerId, expand = false) {
    const fragments = await listFragments(ownerId, expand);

    if (!expand) {
      return fragments;
    }

    // The db gives us back serialized JSON, so turn each one back into a Fragment
    return fragments.map(
      (value) => new Fragment(typeof value === 'string' ? JSON.parse(value) : value)
    );
  }

  /**
   * Gets a fragment for the user by the given id.
   * @param {string} ownerId user's hashed email
   * @param {string} id fragment's id
   * @returns Promise<Fragment>
   */
  static async byId(ownerId, id) {
    const fragment = await readFragment(ownerId, id);
    if (!fragment) {
      throw new Error(`fragment not found: ownerId=${ownerId}, id=${id}`);
    }
    // Re-create a full Fragment instance from the plain object we got from the db
    return new Fragment(fragment);
  }

  /**
   * Delete the user's fragment data and metadata for the given id
   * @param {string} ownerId user's hashed email
   * @param {string} id fragment's id
   * @returns Promise<void>
   */
  static delete(ownerId, id) {
    return deleteFragment(ownerId, id);
  }

  /**
   * Saves the current fragment (metadata) to the database
   * @returns Promise<void>
   */
  save() {
    this.updated = new Date().toISOString();
    return writeFragment(this);
  }

  /**
   * Gets the fragment's data from the database
   * @returns Promise<Buffer>
   */
  getData() {
    return readFragmentData(this.ownerId, this.id);
  }

  /**
   * Set's the fragment's data in the database
   * @param {Buffer} data
   * @returns Promise<void>
   */
  async setData(data) {
    if (!Buffer.isBuffer(data)) {
      throw new Error('data must be a Buffer');
    }

    // Keep the metadata in sync with the data: new size, and save() updates the timestamp
    this.size = data.length;
    await this.save();
    return writeFragmentData(this.ownerId, this.id, data);
  }

  /**
   * Returns the mime type (e.g., without encoding) for the fragment's type:
   * "text/html; charset=utf-8" -> "text/html"
   * @returns {string} fragment's mime type (without encoding)
   */
  get mimeType() {
    const { type } = contentType.parse(this.type);
    return type;
  }

  /**
   * Returns true if this fragment is a text/* mime type
   * @returns {boolean} true if fragment's type is text/*
   */
  get isText() {
    return this.mimeType.startsWith('text/');
  }

  /**
   * Returns the formats into which this fragment type can be converted
   * @returns {Array<string>} list of supported mime types
   */
  get formats() {
    return FORMATS[this.mimeType];
  }

  /**
   * Returns true if this fragment is an image/* mime type
   * @returns {boolean} true if fragment's type is image/*
   */
  get isImage() {
    return this.mimeType.startsWith('image/');
  }

  /**
   * Converts this fragment's data into another one of its supported formats.
   * Only the original data is stored: conversions happen on every request.
   * @param {Buffer} data the fragment's data
   * @param {string} mimeType the format to convert to (e.g., 'text/html')
   * @returns {Promise<Buffer>} the converted data
   */
  async convert(data, mimeType) {
    if (mimeType === this.mimeType) {
      return data;
    }
    if (!this.formats.includes(mimeType)) {
      throw new Error(`unable to convert ${this.mimeType} to ${mimeType}`);
    }

    // image/* -> image/*: sharp's format names match the subtypes (png, jpeg, ...)
    if (this.isImage) {
      return sharp(data).toFormat(mimeType.split('/')[1]).toBuffer();
    }

    // Every text format can be returned as-is as plain text
    if (mimeType === 'text/plain') {
      return data;
    }

    const text = data.toString();
    switch (`${this.mimeType} -> ${mimeType}`) {
      case 'text/markdown -> text/html':
        return Buffer.from(md.render(text));
      case 'text/csv -> application/json':
        return Buffer.from(
          JSON.stringify(parseCsv(text, { columns: true, skip_empty_lines: true }))
        );
      case 'application/json -> application/yaml':
        return Buffer.from(yaml.dump(JSON.parse(text)));
    }
    // Unreachable as long as every entry in FORMATS has a conversion above
    throw new Error(`unable to convert ${this.mimeType} to ${mimeType}`);
  }

  /**
   * Returns true if we know how to work with this content type
   * @param {string} value a Content-Type value (e.g., 'text/plain' or 'text/plain: charset=utf-8')
   * @returns {boolean} true if we support this Content-Type (i.e., type/subtype)
   */
  static isSupportedType(value) {
    try {
      const { type } = contentType.parse(value);
      return isSupportedMimeType(type);
    } catch {
      // A missing or malformed Content-Type is not supported
      return false;
    }
  }
}

module.exports.Fragment = Fragment;
