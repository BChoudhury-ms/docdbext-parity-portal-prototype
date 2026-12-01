"use strict";

// Restricted runtime for the Query Playground prototype. The user's script runs in a Web Worker
// created from a Blob, against a simulated mongosh-style `db` over in-memory sample data.
// The worker never receives credentials or connection data, and its network globals are removed.
// The page CSP (connect-src 'none') is the real barrier; this is not a production sandbox.
window.QueryRuntime = (() => {
  function workerMain() {
    "use strict";
    for (const name of ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "importScripts", "Worker", "SharedWorker", "BroadcastChannel", "indexedDB", "caches"]) {
      try { Object.defineProperty(self, name, { value: undefined, configurable: false, writable: false }); } catch (error) { /* already unavailable */ }
    }
    const post = self.postMessage.bind(self);
    const MAX_ROWS = 1000;
    const logs = [];
    let changed = false;
    let catalog = [];
    const stores = new Map();
    const hex = () => Array.from({ length: 24 }, () => "0123456789abcdef"[Math.floor(Math.random() * 16)]).join("");

    class ObjectIdValue {
      constructor(value) { this.value = value === undefined ? hex() : String(value); }
      toString() { return this.value; }
      toJSON() { return { $oid: this.value }; }
      equals(other) { return String(other) === this.value; }
    }
    self.ObjectId = function ObjectId(value) { return new ObjectIdValue(value); };
    self.ISODate = (value) => (value === undefined ? new Date() : new Date(value));
    self.NumberInt = (value) => Math.trunc(Number(value));
    self.NumberLong = (value) => Number(value);
    self.NumberDecimal = (value) => Number(value);

    const text = (value) => { try { return typeof value === "string" ? value : serialize(value, 0) === undefined ? "undefined" : JSON.stringify(serialize(value, 0)); } catch (error) { return String(value); } };
    const logger = (level) => (...args) => { logs.push({ level, text: args.map(text).join(" ").slice(0, 4000) }); if (logs.length > 200) logs.shift(); };
    self.console = { log: logger("log"), info: logger("info"), warn: logger("warn"), error: logger("error"), debug: logger("log") };
    self.print = self.console.log;
    self.printjson = self.console.log;

    function serialize(value, depth) {
      if (depth > 8) return "[max depth]";
      if (value === undefined) return null;
      if (value === null || typeof value === "boolean" || typeof value === "string") return value;
      if (typeof value === "number") return Number.isFinite(value) ? value : String(value);
      if (typeof value === "bigint") return String(value);
      if (typeof value === "function") return `[Function ${value.name || "anonymous"}]`;
      if (value instanceof ObjectIdValue) return { $oid: value.value };
      if (value instanceof Date) return { $date: Number.isNaN(value.getTime()) ? "Invalid Date" : value.toISOString() };
      if (value instanceof RegExp) return { $regex: value.source, $options: value.flags };
      if (Array.isArray(value)) return value.map((item) => serialize(item, depth + 1));
      if (value instanceof Cursor) return "[Cursor]";
      const output = {};
      for (const key of Object.keys(value)) output[key] = serialize(value[key], depth + 1);
      return output;
    }

    const clone = (value) => {
      if (value instanceof ObjectIdValue) return new ObjectIdValue(value.value);
      if (value instanceof Date) return new Date(value.getTime());
      if (value instanceof RegExp || value === null || typeof value !== "object") return value;
      if (Array.isArray(value)) return value.map(clone);
      const copy = {};
      for (const key of Object.keys(value)) copy[key] = clone(value[key]);
      return copy;
    };

    const getPath = (document, path) => {
      let current = document;
      for (const part of String(path).split(".")) {
        if (current === null || current === undefined) return undefined;
        current = Array.isArray(current) && !/^\d+$/.test(part) ? current.map((item) => (item === null || item === undefined ? undefined : item[part])) : current[part];
      }
      return current;
    };
    const setPath = (document, path, value) => {
      const parts = String(path).split(".");
      let current = document;
      parts.slice(0, -1).forEach((part) => {
        if (current[part] === null || typeof current[part] !== "object") current[part] = {};
        current = current[part];
      });
      current[parts[parts.length - 1]] = value;
    };
    const unsetPath = (document, path) => {
      const parts = String(path).split(".");
      let current = document;
      for (const part of parts.slice(0, -1)) {
        current = current?.[part];
        if (current === null || typeof current !== "object") return;
      }
      delete current[parts[parts.length - 1]];
    };

    const same = (a, b) => {
      if (a instanceof ObjectIdValue || b instanceof ObjectIdValue) return String(a) === String(b);
      if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
      if (a === b) return true;
      if (a && b && typeof a === "object" && typeof b === "object") return JSON.stringify(serialize(a, 0)) === JSON.stringify(serialize(b, 0));
      return false;
    };
    const order = (a, b) => {
      if (a === undefined || a === null) return b === undefined || b === null ? 0 : -1;
      if (b === undefined || b === null) return 1;
      if (a instanceof Date && b instanceof Date) return a.getTime() - b.getTime();
      if (typeof a === "number" && typeof b === "number") return a - b;
      return String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0;
    };
    const comparable = (a, b) => (typeof a === typeof b) || (a instanceof Date && b instanceof Date);

    function matchOperators(actual, condition) {
      return Object.entries(condition).every(([operator, value]) => {
        const values = Array.isArray(actual) ? actual : [actual];
        switch (operator) {
          case "$eq": return values.some((item) => same(item, value)) || same(actual, value);
          case "$ne": return !values.some((item) => same(item, value));
          case "$gt": return values.some((item) => item !== undefined && item !== null && comparable(item, value) && order(item, value) > 0);
          case "$gte": return values.some((item) => item !== undefined && item !== null && comparable(item, value) && order(item, value) >= 0);
          case "$lt": return values.some((item) => item !== undefined && item !== null && comparable(item, value) && order(item, value) < 0);
          case "$lte": return values.some((item) => item !== undefined && item !== null && comparable(item, value) && order(item, value) <= 0);
          case "$in": return values.some((item) => value.some((candidate) => (candidate instanceof RegExp ? typeof item === "string" && candidate.test(item) : same(item, candidate))));
          case "$nin": return !values.some((item) => value.some((candidate) => same(item, candidate)));
          case "$exists": return (actual !== undefined) === Boolean(value);
          case "$regex": return values.some((item) => typeof item === "string" && new RegExp(value instanceof RegExp ? value.source : value, condition.$options || (value instanceof RegExp ? value.flags : "")).test(item));
          case "$options": return true;
          case "$not": return !(value instanceof RegExp ? values.some((item) => typeof item === "string" && value.test(item)) : matchOperators(actual, value));
          case "$size": return Array.isArray(actual) && actual.length === value;
          case "$all": return Array.isArray(actual) && value.every((candidate) => actual.some((item) => same(item, candidate)));
          case "$elemMatch": return Array.isArray(actual) && actual.some((item) => (item && typeof item === "object" ? matches(item, value) : matchOperators(item, value)));
          case "$mod": return typeof actual === "number" && actual % value[0] === value[1];
          default: throw new Error(`Unsupported query operator ${operator} in the simulated engine.`);
        }
      });
    }

    function matches(document, filter) {
      return Object.entries(filter || {}).every(([field, condition]) => {
        if (field === "$and") return condition.every((part) => matches(document, part));
        if (field === "$or") return condition.some((part) => matches(document, part));
        if (field === "$nor") return !condition.some((part) => matches(document, part));
        if (field.startsWith("$")) throw new Error(`Unsupported top-level operator ${field} in the simulated engine.`);
        const actual = getPath(document, field);
        if (condition instanceof RegExp) return (Array.isArray(actual) ? actual : [actual]).some((item) => typeof item === "string" && condition.test(item));
        if (condition && typeof condition === "object" && !Array.isArray(condition) && !(condition instanceof Date) && !(condition instanceof ObjectIdValue) && Object.keys(condition).some((key) => key.startsWith("$"))) return matchOperators(actual, condition);
        return (Array.isArray(actual) ? [actual, ...actual] : [actual]).some((item) => same(item, condition));
      });
    }

    function project(document, projection) {
      if (!projection || !Object.keys(projection).length) return document;
      const entries = Object.entries(projection);
      const inclusive = entries.some(([key, value]) => key !== "_id" && Boolean(value));
      const output = {};
      if (inclusive) {
        if (projection._id !== 0 && projection._id !== false && "_id" in document) output._id = document._id;
        for (const [key, value] of entries) if (key !== "_id" && value) { const found = getPath(document, key); if (found !== undefined) setPath(output, key, clone(found)); }
        return output;
      }
      const copy = clone(document);
      for (const [key, value] of entries) if (!value) unsetPath(copy, key);
      return copy;
    }

    function sortDocuments(documents, spec) {
      const keys = Object.entries(spec || {});
      if (!keys.length) return documents;
      return documents.slice().sort((a, b) => {
        for (const [key, direction] of keys) {
          const result = order(getPath(a, key), getPath(b, key));
          if (result !== 0) return direction < 0 ? -result : result;
        }
        return 0;
      });
    }

    function evaluate(expression, document) {
      if (typeof expression === "string" && expression.startsWith("$$")) return expression === "$$ROOT" ? document : undefined;
      if (typeof expression === "string" && expression.startsWith("$")) return getPath(document, expression.slice(1));
      if (Array.isArray(expression)) return expression.map((item) => evaluate(item, document));
      if (expression && typeof expression === "object" && !(expression instanceof Date) && !(expression instanceof ObjectIdValue) && !(expression instanceof RegExp)) {
        const keys = Object.keys(expression);
        if (keys.length === 1 && keys[0].startsWith("$")) {
          const operator = keys[0];
          const args = expression[operator];
          const list = Array.isArray(args) ? args.map((item) => evaluate(item, document)) : [evaluate(args, document)];
          switch (operator) {
            case "$add": return list.reduce((sum, item) => sum + item, 0);
            case "$subtract": return list[0] - list[1];
            case "$multiply": return list.reduce((product, item) => product * item, 1);
            case "$divide": return list[0] / list[1];
            case "$mod": return list[0] % list[1];
            case "$concat": return list.join("");
            case "$toUpper": return String(list[0]).toUpperCase();
            case "$toLower": return String(list[0]).toLowerCase();
            case "$size": return Array.isArray(list[0]) ? list[0].length : null;
            case "$literal": return args;
            case "$eq": return same(list[0], list[1]);
            case "$gt": return order(list[0], list[1]) > 0;
            case "$gte": return order(list[0], list[1]) >= 0;
            case "$lt": return order(list[0], list[1]) < 0;
            case "$lte": return order(list[0], list[1]) <= 0;
            case "$cond": return Array.isArray(args) ? (evaluate(args[0], document) ? evaluate(args[1], document) : evaluate(args[2], document)) : (evaluate(args.if, document) ? evaluate(args.then, document) : evaluate(args.else, document));
            default: throw new Error(`Unsupported expression ${operator} in the simulated engine.`);
          }
        }
        const output = {};
        for (const key of keys) output[key] = evaluate(expression[key], document);
        return output;
      }
      return expression;
    }

    function accumulate(accumulator, group) {
      const [operator] = Object.keys(accumulator);
      const expression = accumulator[operator];
      const values = group.map((document) => evaluate(expression, document));
      const numbers = values.filter((item) => typeof item === "number");
      switch (operator) {
        case "$sum": return numbers.reduce((sum, item) => sum + item, 0);
        case "$avg": return numbers.length ? numbers.reduce((sum, item) => sum + item, 0) / numbers.length : null;
        case "$min": return values.length ? values.reduce((low, item) => (order(item, low) < 0 ? item : low)) : null;
        case "$max": return values.length ? values.reduce((high, item) => (order(item, high) > 0 ? item : high)) : null;
        case "$first": return values[0] === undefined ? null : values[0];
        case "$last": return values.length ? values[values.length - 1] : null;
        case "$push": return values;
        case "$addToSet": return values.filter((item, index) => values.findIndex((other) => same(other, item)) === index);
        case "$count": return group.length;
        default: throw new Error(`Unsupported accumulator ${operator} in the simulated engine.`);
      }
    }

    function aggregate(documents, pipeline) {
      let rows = documents.map(clone);
      for (const stage of pipeline) {
        const keys = Object.keys(stage);
        if (keys.length !== 1) throw new Error("Each pipeline stage must contain exactly one operator.");
        const [name] = keys;
        const spec = stage[name];
        if (name === "$match") rows = rows.filter((row) => matches(row, spec));
        else if (name === "$sort") rows = sortDocuments(rows, spec);
        else if (name === "$limit") rows = rows.slice(0, spec);
        else if (name === "$skip") rows = rows.slice(spec);
        else if (name === "$count") rows = [{ [spec]: rows.length }];
        else if (name === "$project") rows = rows.map((row) => { const output = {}; const plain = Object.entries(spec).every(([, value]) => value === 0 || value === 1 || value === true || value === false); if (plain) return project(row, spec); if (spec._id !== 0 && "_id" in row) output._id = row._id; for (const [key, value] of Object.entries(spec)) if (key !== "_id" && value !== 0 && value !== false) setPath(output, key, value === 1 || value === true ? getPath(row, key) : evaluate(value, row)); return output; });
        else if (name === "$addFields" || name === "$set") rows = rows.map((row) => { for (const [key, value] of Object.entries(spec)) setPath(row, key, evaluate(value, row)); return row; });
        else if (name === "$unset") rows = rows.map((row) => { (Array.isArray(spec) ? spec : [spec]).forEach((key) => unsetPath(row, key)); return row; });
        else if (name === "$unwind") {
          const path = (typeof spec === "string" ? spec : spec.path).slice(1);
          rows = rows.flatMap((row) => { const value = getPath(row, path); if (!Array.isArray(value)) return value === undefined || value === null ? [] : [row]; return value.map((item) => { const copy = clone(row); setPath(copy, path, item); return copy; }); });
        } else if (name === "$group") {
          const groups = new Map();
          for (const row of rows) {
            const key = evaluate(spec._id, row);
            const id = JSON.stringify(serialize(key, 0));
            if (!groups.has(id)) groups.set(id, { key, rows: [] });
            groups.get(id).rows.push(row);
          }
          rows = Array.from(groups.values()).map((group) => { const output = { _id: group.key }; for (const [field, accumulator] of Object.entries(spec)) if (field !== "_id") output[field] = accumulate(accumulator, group.rows); return output; });
        } else throw new Error(`Unsupported aggregation stage ${name} in the simulated engine.`);
      }
      return rows;
    }

    class Cursor {
      constructor(supplier) { this.supplier = supplier; this.sortSpec = null; this.limitCount = null; this.skipCount = 0; this.projection = null; this.position = 0; this.cache = null; }
      sort(spec) { this.sortSpec = spec; return this; }
      limit(count) { this.limitCount = count; return this; }
      skip(count) { this.skipCount = count; return this; }
      project(spec) { this.projection = spec; return this; }
      pretty() { return this; }
      materialize() {
        if (!this.cache) {
          let rows = sortDocuments(this.supplier(), this.sortSpec).slice(this.skipCount);
          if (this.limitCount !== null && this.limitCount > 0) rows = rows.slice(0, this.limitCount);
          this.cache = rows.map((row) => project(row, this.projection));
        }
        return this.cache;
      }
      toArray() { return this.materialize().slice(); }
      forEach(callback) { this.materialize().forEach((row) => callback(row)); }
      map(callback) { return this.materialize().map((row) => callback(row)); }
      count() { return this.materialize().length; }
      itcount() { return this.materialize().length; }
      hasNext() { return this.position < this.materialize().length; }
      next() { if (!this.hasNext()) throw new Error("Cursor has no more documents."); return this.materialize()[this.position++]; }
    }

    const seed = (database, collection) => Array.from({ length: 75 }, (_, index) => ({
      _id: index + 1,
      phase: 1 + (index + database.id + collection.id) % 3,
      seed: index % 2 === 0,
      v: (database.id + 1) * 1000 + (collection.id + 1) * 100 + index + 1,
    }));

    function documentsOf(databaseName, collectionName) {
      const key = `${databaseName}\u0000${collectionName}`;
      if (!stores.has(key)) {
        const database = catalog.find((item) => item.name === databaseName);
        const collection = database?.collections.find((item) => item.name === collectionName);
        stores.set(key, collection?.sampleRows ? clone(collection.sampleRows) : database && collection && !collection.created ? seed(database, collection) : []);
      }
      return stores.get(key);
    }

    const note = () => { changed = true; };
    const applyUpdate = (document, update) => {
      const operators = Object.keys(update);
      if (!operators.length || !operators.every((key) => key.startsWith("$"))) throw new Error("Update documents must use update operators such as $set. Use replaceOne to replace a document.");
      for (const operator of operators) {
        for (const [path, value] of Object.entries(update[operator])) {
          const current = getPath(document, path);
          if (operator === "$set") setPath(document, path, clone(value));
          else if (operator === "$unset") unsetPath(document, path);
          else if (operator === "$inc") setPath(document, path, (typeof current === "number" ? current : 0) + value);
          else if (operator === "$mul") setPath(document, path, (typeof current === "number" ? current : 0) * value);
          else if (operator === "$min") { if (current === undefined || order(value, current) < 0) setPath(document, path, value); }
          else if (operator === "$max") { if (current === undefined || order(value, current) > 0) setPath(document, path, value); }
          else if (operator === "$push") setPath(document, path, [...(Array.isArray(current) ? current : []), clone(value)]);
          else if (operator === "$addToSet") { const list = Array.isArray(current) ? current : []; if (!list.some((item) => same(item, value))) setPath(document, path, [...list, clone(value)]); }
          else if (operator === "$pull") setPath(document, path, (Array.isArray(current) ? current : []).filter((item) => !same(item, value)));
          else if (operator === "$rename") { setPath(document, value, current); unsetPath(document, path); }
          else throw new Error(`Unsupported update operator ${operator} in the simulated engine.`);
        }
      }
    };

    class Collection {
      constructor(databaseName, name) { this.databaseName = databaseName; this.name = name; }
      get rows() { return documentsOf(this.databaseName, this.name); }
      find(filter, projection) { return new Cursor(() => this.rows.filter((row) => matches(row, filter)).map(clone)).project(projection || null); }
      findOne(filter, projection) { const row = this.rows.find((item) => matches(item, filter)); return row ? project(clone(row), projection) : null; }
      aggregate(pipeline) { if (!Array.isArray(pipeline)) throw new Error("aggregate() expects an array of pipeline stages."); return new Cursor(() => aggregate(this.rows, pipeline)); }
      countDocuments(filter) { return this.rows.filter((row) => matches(row, filter)).length; }
      estimatedDocumentCount() { return this.rows.length; }
      distinct(field, filter) { const values = []; this.rows.filter((row) => matches(row, filter)).forEach((row) => { const value = getPath(row, field); (Array.isArray(value) ? value : [value]).forEach((item) => { if (item !== undefined && !values.some((other) => same(other, item))) values.push(item); }); }); return values; }
      insertOne(document) { const copy = clone(document); if (copy._id === undefined) copy._id = new ObjectIdValue(); this.rows.push(copy); note(); return { acknowledged: true, insertedId: copy._id }; }
      insertMany(documents) { const ids = documents.map((document) => this.insertOne(document).insertedId); return { acknowledged: true, insertedIds: ids }; }
      updateOne(filter, update) { const row = this.rows.find((item) => matches(item, filter)); if (row) { applyUpdate(row, update); note(); } return { acknowledged: true, matchedCount: row ? 1 : 0, modifiedCount: row ? 1 : 0 }; }
      updateMany(filter, update) { const hits = this.rows.filter((item) => matches(item, filter)); hits.forEach((row) => applyUpdate(row, update)); if (hits.length) note(); return { acknowledged: true, matchedCount: hits.length, modifiedCount: hits.length }; }
      replaceOne(filter, replacement) { const index = this.rows.findIndex((item) => matches(item, filter)); if (index >= 0) { const copy = clone(replacement); copy._id = this.rows[index]._id; this.rows[index] = copy; note(); } return { acknowledged: true, matchedCount: index >= 0 ? 1 : 0, modifiedCount: index >= 0 ? 1 : 0 }; }
      deleteOne(filter) { const index = this.rows.findIndex((item) => matches(item, filter)); if (index >= 0) { this.rows.splice(index, 1); note(); } return { acknowledged: true, deletedCount: index >= 0 ? 1 : 0 }; }
      deleteMany(filter) { const keep = this.rows.filter((item) => !matches(item, filter)); const deleted = this.rows.length - keep.length; this.rows.splice(0, this.rows.length, ...keep); if (deleted) note(); return { acknowledged: true, deletedCount: deleted }; }
      getIndexes() {
        const collection = catalog.find((item) => item.name === this.databaseName)?.collections.find((item) => item.name === this.name);
        return collection?.indexDefinitions ? clone(collection.indexDefinitions) : [{ v: 2, key: { _id: 1 }, name: "_id_" }];
      }
      createIndex(keys) { note(); return Object.entries(keys).map(([key, direction]) => `${key}_${direction}`).join("_"); }
      drop() { this.rows.splice(0, this.rows.length); note(); return true; }
    }

    function makeDatabase(name) {
      const methods = {
        getName: () => name,
        getCollection: (collection) => new Collection(name, String(collection)),
        getCollectionNames: () => { const base = (catalog.find((item) => item.name === name)?.collections || []).map((item) => item.name); stores.forEach((_, key) => { const [database, collection] = key.split("\u0000"); if (database === name && !base.includes(collection)) base.push(collection); }); return base; },
        getSiblingDB: (other) => makeDatabase(String(other)),
        createCollection: (collection) => { documentsOf(name, String(collection)); note(); return { ok: 1 }; },
        stats: () => ({ db: name, collections: methods.getCollectionNames().length, simulated: true, ok: 1 }),
      };
      return new Proxy(methods, { get: (target, property) => (typeof property !== "string" ? undefined : property in target ? target[property] : new Collection(name, property)) });
    }

    function finish(value) {
      if (value instanceof Cursor) {
        const rows = value.toArray();
        return { kind: "documents", documents: rows.slice(0, MAX_ROWS).map((row) => serialize(row, 0)), total: rows.length, truncated: rows.length > MAX_ROWS };
      }
      if (Array.isArray(value) && value.length && value.every((item) => item && typeof item === "object" && !Array.isArray(item) && !(item instanceof Date) && !(item instanceof ObjectIdValue))) {
        return { kind: "documents", documents: value.slice(0, MAX_ROWS).map((row) => serialize(row, 0)), total: value.length, truncated: value.length > MAX_ROWS };
      }
      if (value === undefined) return { kind: "none" };
      return { kind: "value", value: serialize(value, 0) };
    }

    self.onmessage = (event) => {
      const message = event.data;
      if (message.type === "init") { catalog = message.catalog; return; }
      if (message.type !== "run") return;
      logs.length = 0;
      changed = false;
      const started = performance.now();
      try {
        self.db = makeDatabase(message.database);
        const value = (0, eval)(message.script);
        const result = finish(value);
        post({ id: message.id, ok: true, result, logs: logs.slice(), changed, elapsed: Math.round(performance.now() - started) });
      } catch (error) {
        post({ id: message.id, ok: false, error: `${error && error.name ? error.name : "Error"}: ${String(error && error.message ? error.message : error).slice(0, 500)}`, logs: logs.slice(), changed, elapsed: Math.round(performance.now() - started) });
      }
    };
  }

  let worker = null;
  let url = null;
  let current = null;
  let counter = 0;

  function stop() {
    if (worker) worker.terminate();
    worker = null;
    if (url) URL.revokeObjectURL(url);
    url = null;
    if (current) {
      const { resolve } = current;
      current = null;
      resolve({ cancelled: true });
    }
  }

  function ensure(catalog) {
    if (worker) return;
    url = URL.createObjectURL(new Blob([`(${workerMain.toString()})()`], { type: "text/javascript" }));
    worker = new Worker(url);
    worker.postMessage({ type: "init", catalog: catalog.map((database) => ({ id: database.id, name: database.name, collections: database.collections.map((collection) => ({ id: collection.id, name: collection.name, created: Boolean(collection.created), sampleRows: collection.sampleRows, indexDefinitions: collection.indexDefinitions })) })) });
    worker.onmessage = (event) => {
      if (!current || event.data.id !== current.id) return;
      const { resolve, timer } = current;
      clearTimeout(timer);
      current = null;
      resolve(event.data);
    };
    worker.onerror = (event) => {
      event.preventDefault();
      if (!current) return;
      const { resolve, timer } = current;
      clearTimeout(timer);
      current = null;
      stop();
      resolve({ ok: false, error: "The simulated runtime stopped unexpectedly. Simulated changes were reset.", logs: [], changed: false, elapsed: 0, restarted: true });
    };
  }

  // Resolves with the worker response, `{ cancelled: true }`, or a timeout error. Timeout and cancel terminate the worker.
  function run(catalog, database, script, timeout) {
    if (current) stop();
    ensure(catalog);
    return new Promise((resolve) => {
      const id = ++counter;
      const timer = setTimeout(() => {
        if (!current || current.id !== id) return;
        current = null;
        stop();
        resolve({ ok: false, error: `Timed out after ${Math.round(timeout / 1000)} seconds. The simulated runtime was stopped and its changes were reset.`, logs: [], changed: false, elapsed: timeout, restarted: true });
      }, timeout);
      current = { id, resolve, timer };
      worker.postMessage({ type: "run", id, database, script });
    });
  }

  function cancel() {
    if (current) clearTimeout(current.timer);
    stop();
  }

  return { run, cancel, dispose: cancel };
})();
