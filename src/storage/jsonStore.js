import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

/**
 * Atomic JSON file store with per-file serialized write queue and external-change awareness.
 */
export class JsonStore {
  constructor(filePath, defaultValueFactory) {
    this.filePath = filePath;
    this.defaultValueFactory = defaultValueFactory;
    this.cache = null;
    this.lastMtimeMs = 0;
    this.writeChain = Promise.resolve();
  }

  async ensureLoaded() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });

    try {
      const stat = await fs.stat(this.filePath);
      if (this.cache !== null && stat.mtimeMs === this.lastMtimeMs) {
        return this.cache;
      }
      const raw = await fs.readFile(this.filePath, 'utf8');
      this.cache = JSON.parse(raw);
      this.lastMtimeMs = stat.mtimeMs;
    } catch (error) {
      if (error.code === 'ENOENT') {
        this.cache = structuredClone(
          typeof this.defaultValueFactory === 'function'
            ? this.defaultValueFactory()
            : this.defaultValueFactory
        );
        await this.persist(this.cache);
      } else {
        throw error;
      }
    }

    return this.cache;
  }

  async read() {
    const data = await this.ensureLoaded();
    return structuredClone(data);
  }

  async update(mutator) {
    const run = async () => {
      const current = await this.ensureLoaded();
      const draft = structuredClone(current);
      const result = await mutator(draft);
      this.cache = draft;
      await this.persist(draft);
      return result;
    };

    const next = this.writeChain.then(run, run);
    this.writeChain = next.then(
      () => undefined,
      () => undefined
    );
    return next;
  }

  async persist(data) {
    const dir = path.dirname(this.filePath);
    await fs.mkdir(dir, { recursive: true });
    const tmpFile = path.join(
      dir,
      `.${path.basename(this.filePath)}.${process.pid}.${crypto.randomBytes(6).toString('hex')}.tmp`
    );
    const payload = JSON.stringify(data, null, 2);
    await fs.writeFile(tmpFile, payload, 'utf8');
    await fs.rename(tmpFile, this.filePath);
    const stat = await fs.stat(this.filePath);
    this.lastMtimeMs = stat.mtimeMs;
  }
}
