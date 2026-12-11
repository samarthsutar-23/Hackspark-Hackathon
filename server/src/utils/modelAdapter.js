import mongoose from 'mongoose';
import { isPrimaryDbConnected } from '../config/db.js';

const stores = new Map();

function getStore(name) {
  if (!stores.has(name)) {
    stores.set(name, new Map());
  }
  return stores.get(name);
}

function normalizeId(val) {
  if (val === null || val === undefined) return val;
  if (typeof val === 'object' && val._id !== undefined) return String(val._id);
  return String(val);
}

function getNestedValue(obj, path) {
  return path.split('.').reduce((acc, part) => (acc == null ? undefined : acc[part]), obj);
}

function matchesCondition(docValue, cond) {
  if (cond instanceof RegExp) {
    return typeof docValue === 'string' && cond.test(docValue);
  }
  if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof Date) && !(cond instanceof mongoose.Types.ObjectId)) {
    if ('$in' in cond) {
      const set = cond.$in.map(normalizeId);
      if (Array.isArray(docValue)) {
        return docValue.some((v) => set.includes(normalizeId(v)));
      }
      return set.includes(normalizeId(docValue));
    }
    if ('$gte' in cond || '$gt' in cond || '$lte' in cond || '$lt' in cond) {
      const v = docValue instanceof Date ? docValue.getTime() : Number(docValue);
      if ('$gte' in cond && !(v >= (cond.$gte instanceof Date ? cond.$gte.getTime() : Number(cond.$gte)))) return false;
      if ('$gt' in cond && !(v > (cond.$gt instanceof Date ? cond.$gt.getTime() : Number(cond.$gt)))) return false;
      if ('$lte' in cond && !(v <= (cond.$lte instanceof Date ? cond.$lte.getTime() : Number(cond.$lte)))) return false;
      if ('$lt' in cond && !(v < (cond.$lt instanceof Date ? cond.$lt.getTime() : Number(cond.$lt)))) return false;
      return true;
    }
  }
  if (docValue instanceof Date || cond instanceof Date) {
    return new Date(docValue).getTime() === new Date(cond).getTime();
  }
  return normalizeId(docValue) === normalizeId(cond);
}

function matchesQuery(doc, query = {}) {
  for (const [key, val] of Object.entries(query)) {
    if (key === '$or' && Array.isArray(val)) {
      if (!val.some((sub) => matchesQuery(doc, sub))) return false;
      continue;
    }
    if (val === undefined) continue;
    const docVal = getNestedValue(doc, key);
    if (!matchesCondition(docVal, val)) return false;
  }
  return true;
}

function normalizePlain(val) {
  if (val === null || val === undefined) return val;
  if (val instanceof mongoose.Types.ObjectId || val?._bsontype === 'ObjectId') {
    return String(val);
  }
  if (val instanceof Date) {
    return new Date(val.getTime());
  }
  if (Array.isArray(val)) {
    return val.map(normalizePlain);
  }
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = normalizePlain(v);
    }
    return out;
  }
  return val;
}

function cloneDoc(doc) {
  return normalizePlain(doc);
}

function applyDefaultsFromSchema(MongooseModel, raw) {
  const instance = new MongooseModel(raw);
  const obj = normalizePlain(instance.toObject({ depopulate: true }));
  const now = new Date();
  if (!obj._id) obj._id = String(new mongoose.Types.ObjectId());
  if (!obj.createdAt) obj.createdAt = now;
  obj.updatedAt = now;
  return obj;
}

function wrapInMemoryDoc(storeName, raw) {
  if (!raw) return null;
  const doc = cloneDoc(raw);
  doc.toObject = () => {
    const copy = { ...doc };
    delete copy.toObject;
    delete copy.save;
    return copy;
  };
  doc.save = async () => {
    doc.updatedAt = new Date();
    const plain = doc.toObject();
    getStore(storeName).set(String(plain._id), plain);
    return doc;
  };
  return doc;
}

function createCursor(storeName, MongooseModel, initialList, isSingle = false) {
  let sortSpec = null;
  let limitCount = null;
  let selectFields = null;
  const populates = [];
  let useLean = false;

  const resolvePopulates = async (items) => {
    if (!populates.length) return items;
    const schemaPaths = MongooseModel.schema.paths;
    return items.map((item) => {
      const next = { ...item };
      for (const { path, select } of populates) {
        const refModelName = schemaPaths[path]?.options?.ref;
        const refId = next[path];
        if (refModelName && refId) {
          const refDoc = getStore(refModelName).get(normalizeId(refId));
          if (refDoc) {
            let populated = cloneDoc(refDoc);
            if (select) {
              const fields = select.split(/\s+/).filter(Boolean);
              const filtered = { _id: populated._id };
              for (const f of fields) {
                if (f in populated) filtered[f] = populated[f];
              }
              populated = filtered;
            }
            next[path] = populated;
          }
        }
      }
      return next;
    });
  };

  const execute = async () => {
    let list = initialList.map(cloneDoc);

    if (sortSpec) {
      const entries = Object.entries(sortSpec);
      list.sort((a, b) => {
        for (const [field, dir] of entries) {
          const va = a[field];
          const vb = b[field];
          const na = va instanceof Date ? va.getTime() : va;
          const nb = vb instanceof Date ? vb.getTime() : vb;
          if (na < nb) return dir >= 0 ? -1 : 1;
          if (na > nb) return dir >= 0 ? 1 : -1;
        }
        return 0;
      });
    }

    if (limitCount !== null) {
      list = list.slice(0, limitCount);
    }

    list = await resolvePopulates(list);

    if (selectFields) {
      const tokens = selectFields.split(/\s+/).filter(Boolean);
      const excludePassword = !tokens.includes('+passwordHash');
      const includeOnly = tokens.filter((t) => !t.startsWith('+') && !t.startsWith('-'));
      list = list.map((item) => {
        if (includeOnly.length > 0) {
          const picked = { _id: item._id };
          for (const f of includeOnly) {
            if (f in item) picked[f] = item[f];
          }
          return picked;
        }
        if (excludePassword && 'passwordHash' in item) {
          const copy = { ...item };
          delete copy.passwordHash;
          return copy;
        }
        return item;
      });
    } else if (MongooseModel.modelName === 'User') {
      list = list.map((item) => {
        const copy = { ...item };
        delete copy.passwordHash;
        return copy;
      });
    }

    if (isSingle) {
      const first = list[0] || null;
      return useLean ? first : wrapInMemoryDoc(storeName, first);
    }

    return useLean ? list : list.map((d) => wrapInMemoryDoc(storeName, d));
  };

  const cursor = {
    sort(spec) {
      sortSpec = spec;
      return cursor;
    },
    limit(n) {
      limitCount = n;
      return cursor;
    },
    select(fields) {
      selectFields = fields;
      return cursor;
    },
    populate(path, select) {
      populates.push({ path, select });
      return cursor;
    },
    lean() {
      useLean = true;
      return cursor;
    },
    then(resolve, reject) {
      return execute().then(resolve, reject);
    },
  };

  return cursor;
}

export function withMemoryFallback(MongooseModel) {
  const storeName = MongooseModel.modelName;

  return new Proxy(MongooseModel, {
    get(target, prop) {
      if (isPrimaryDbConnected()) {
        const val = target[prop];
        return typeof val === 'function' ? val.bind(target) : val;
      }

      const store = getStore(storeName);

      if (prop === 'find') {
        return (query = {}) => {
          const matched = Array.from(store.values()).filter((d) => matchesQuery(d, query));
          return createCursor(storeName, MongooseModel, matched, false);
        };
      }
      if (prop === 'findOne') {
        return (query = {}) => {
          const matched = Array.from(store.values()).filter((d) => matchesQuery(d, query));
          return createCursor(storeName, MongooseModel, matched, true);
        };
      }
      if (prop === 'findById') {
        return (id) => {
          const doc = id ? store.get(normalizeId(id)) : null;
          return createCursor(storeName, MongooseModel, doc ? [doc] : [], true);
        };
      }
      if (prop === 'countDocuments') {
        return async (query = {}) =>
          Array.from(store.values()).filter((d) => matchesQuery(d, query)).length;
      }
      if (prop === 'create') {
        return async (payload) => {
          if (Array.isArray(payload)) {
            const created = [];
            for (const item of payload) {
              const obj = applyDefaultsFromSchema(MongooseModel, item);
              store.set(String(obj._id), obj);
              created.push(wrapInMemoryDoc(storeName, obj));
            }
            return created;
          }
          const obj = applyDefaultsFromSchema(MongooseModel, payload);
          store.set(String(obj._id), obj);
          return wrapInMemoryDoc(storeName, obj);
        };
      }
      if (prop === 'insertMany') {
        return async (arr) => {
          const created = [];
          for (const item of arr) {
            const obj = applyDefaultsFromSchema(MongooseModel, item);
            store.set(String(obj._id), obj);
            created.push(wrapInMemoryDoc(storeName, obj));
          }
          return created;
        };
      }
      if (prop === 'findByIdAndUpdate') {
        return async (id, update = {}, opts = {}) => {
          const existing = store.get(normalizeId(id));
          if (!existing) return null;
          const updated = { ...existing, ...update, updatedAt: new Date() };
          store.set(String(existing._id), updated);
          return wrapInMemoryDoc(storeName, opts.new ? updated : existing);
        };
      }
      if (prop === 'findOneAndUpdate') {
        return async (query = {}, update = {}, opts = {}) => {
          const existing = Array.from(store.values()).find((d) => matchesQuery(d, query));
          if (!existing && opts.upsert) {
            const obj = applyDefaultsFromSchema(MongooseModel, { ...query, ...update });
            store.set(String(obj._id), obj);
            return wrapInMemoryDoc(storeName, obj);
          }
          if (!existing) return null;
          const updated = { ...existing, ...update, updatedAt: new Date() };
          store.set(String(existing._id), updated);
          return wrapInMemoryDoc(storeName, opts.new ? updated : existing);
        };
      }
      if (prop === 'updateOne') {
        return async (query = {}, update = {}) => {
          const existing = Array.from(store.values()).find((d) => matchesQuery(d, query));
          if (!existing) return { matchedCount: 0, modifiedCount: 0 };
          const updated = { ...existing, ...update, updatedAt: new Date() };
          store.set(String(existing._id), updated);
          return { matchedCount: 1, modifiedCount: 1 };
        };
      }
      if (prop === 'updateMany') {
        return async (query = {}, update = {}) => {
          let count = 0;
          for (const existing of store.values()) {
            if (matchesQuery(existing, query)) {
              const updated = { ...existing, ...update, updatedAt: new Date() };
              store.set(String(existing._id), updated);
              count += 1;
            }
          }
          return { matchedCount: count, modifiedCount: count };
        };
      }

      const val = target[prop];
      return typeof val === 'function' ? val.bind(target) : val;
    },
  });
}
