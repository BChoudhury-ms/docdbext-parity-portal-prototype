"use strict";

// Monaco setup for the Query Playground prototype. It mirrors the approach used by vscode-documentdb:
// a custom language that reuses Monaco's JavaScript tokenizer (no TypeScript worker is loaded),
// small completion and hover providers, and Escape handling so keyboard users can leave the editor.
window.QueryEditor = (() => {
  const LANGUAGE = "documentdb-query";
  const databaseMethods = ["getCollection", "getCollectionNames", "getSiblingDB", "getName", "stats", "createCollection"];
  const collectionMethods = ["find({$0})", "findOne({$0})", "aggregate([$0])", "countDocuments({$0})", "estimatedDocumentCount()", "distinct('$0')", "insertOne({$0})", "insertMany([$0])", "updateOne({$1}, { \\$set: {$0} })", "updateMany({$1}, { \\$set: {$0} })", "replaceOne({$1}, {$0})", "deleteOne({$0})", "deleteMany({$0})", "getIndexes()", "createIndex({$0})", "drop()"];
  const cursorMethods = ["sort({$0})", "limit($0)", "skip($0)", "project({$0})", "toArray()", "forEach(doc => $0)", "map(doc => $0)", "count()", "pretty()"];
  const operatorDocs = {
    $eq: "Matches values equal to the specified value.", $ne: "Matches values not equal to the specified value.",
    $gt: "Matches values greater than the specified value.", $gte: "Matches values greater than or equal to the specified value.",
    $lt: "Matches values less than the specified value.", $lte: "Matches values less than or equal to the specified value.",
    $in: "Matches any value in the specified array.", $nin: "Matches none of the values in the specified array.",
    $and: "Joins clauses with a logical AND.", $or: "Joins clauses with a logical OR.", $nor: "Joins clauses with a logical NOR.", $not: "Inverts the effect of a query expression.",
    $exists: "Matches documents that have, or lack, the field.", $regex: "Matches strings against a regular expression.",
    $set: "Sets field values.", $unset: "Removes fields.", $inc: "Increments numeric fields.", $push: "Appends a value to an array.", $pull: "Removes matching values from an array.",
    $match: "Aggregation stage: filters documents.", $group: "Aggregation stage: groups documents and applies accumulators.", $sort: "Aggregation stage: orders documents.",
    $project: "Aggregation stage: reshapes documents.", $limit: "Aggregation stage: limits the number of documents.", $skip: "Aggregation stage: skips documents.",
    $count: "Aggregation stage: counts documents.", $unwind: "Aggregation stage: outputs one document per array element.", $sum: "Accumulator: sums numeric values.", $avg: "Accumulator: averages numeric values.",
  };
  const constructors = ["ObjectId('')", "ISODate('')", "NumberInt()", "NumberLong()", "NumberDecimal('')"];
  let languageRegistered = false;

  function blocksOf(text) {
    const lines = text.split("\n");
    const blocks = [];
    let start = -1;
    let depth = 0;
    const flush = (end) => {
      if (start < 0) return;
      const body = lines.slice(start, end + 1);
      const code = body.some((line) => { const trimmed = line.trim(); return trimmed && !trimmed.startsWith("//") && !trimmed.startsWith("/*") && !trimmed.startsWith("*"); });
      blocks.push({ start: start + 1, end: end + 1, code, text: body.join("\n") });
      start = -1;
    };
    lines.forEach((line, index) => {
      if (!line.trim() && depth <= 0) {
        flush(index - 1);
        depth = 0;
        return;
      }
      if (start < 0) start = index;
      const stripped = line.replace(/(["'`])(?:\\.|(?!\1).)*\1/g, "").replace(/\/\/.*$/, "");
      for (const character of stripped) {
        if ("([{".includes(character)) depth += 1;
        else if (")]}".includes(character)) depth -= 1;
      }
    });
    flush(lines.length - 1);
    return blocks;
  }

  function registerLanguage(monaco, javascript, host) {
    if (languageRegistered) return;
    languageRegistered = true;
    monaco.languages.register({ id: LANGUAGE });
    monaco.languages.setMonarchTokensProvider(LANGUAGE, javascript.language);
    monaco.languages.setLanguageConfiguration(LANGUAGE, javascript.conf);
    const item = (label, insertText, kind, detail, range, snippet = true) => ({ label, kind, insertText, detail, range, insertTextRules: snippet ? monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet : undefined });
    monaco.languages.registerCompletionItemProvider(LANGUAGE, {
      triggerCharacters: [".", "$", "'", '"'],
      provideCompletionItems(model, position) {
        const word = model.getWordUntilPosition(position);
        const line = model.getLineContent(position.lineNumber);
        const before = line.slice(0, position.column - 1);
        const dollar = line[word.startColumn - 2] === "$";
        const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: dollar ? word.startColumn - 1 : word.startColumn, endColumn: word.endColumn };
        const context = host.getContext();
        const Kind = monaco.languages.CompletionItemKind;
        // Plain strings get completions only for collection names, as in the extension.
        const quoted = before.match(/getCollection\(\s*['"][\w.-]*$/) || before.match(/getSiblingDB\(\s*['"][\w.-]*$/);
        if (quoted) {
          const names = before.includes("getSiblingDB") ? context.databases : context.collections;
          return { suggestions: names.map((name) => item(name, name, Kind.Value, "Sample name", range, false)) };
        }
        const quotes = (before.match(/(["'`])/g) || []).length % 2 === 1;
        if (quotes) return { suggestions: [] };
        if (/\bdb\.\w*$/.test(before)) {
          return { suggestions: [...databaseMethods.map((name) => item(name, name === "getCollection" || name === "getSiblingDB" || name === "createCollection" ? `${name}('$0')` : `${name}()`, Kind.Method, "Database method", range)), ...context.collections.map((name) => item(name, name, Kind.Field, "Collection", range, false))] };
        }
        if (/(\bdb\.\w+|\))\.\w*$/.test(before)) {
          return { suggestions: [...collectionMethods.map((text) => item(text.split("(")[0], text, Kind.Method, "Collection method", range)), ...cursorMethods.map((text) => item(text.split("(")[0], text, Kind.Method, "Cursor method", range))] };
        }
        return { suggestions: [item("db", "db", Kind.Variable, "Current database", range, false), ...constructors.map((text) => item(text.split("(")[0], text.replace("('')", "('$0')").replace("()", "($0)"), Kind.Constructor, "BSON helper", range)), ...Object.keys(operatorDocs).map((name) => item(name, name, Kind.Operator, operatorDocs[name], range, false))] };
      },
    });
    monaco.languages.registerHoverProvider(LANGUAGE, {
      provideHover(model, position) {
        const line = model.getLineContent(position.lineNumber);
        const word = model.getWordAtPosition(position);
        if (!word) return null;
        const name = line[word.startColumn - 2] === "$" ? `$${word.word}` : word.word;
        if (!operatorDocs[name]) return null;
        return { range: new monaco.Range(position.lineNumber, word.startColumn - (name.startsWith("$") && !word.word.startsWith("$") ? 1 : 0), position.lineNumber, word.endColumn), contents: [{ value: `**${name}**\n\n${operatorDocs[name]}` }] };
      },
    });
  }

  function loadMonaco() {
    return new Promise((resolve, reject) => {
      if (typeof window.require !== "function" || !window.require.config) {
        reject(new Error("The editor loader is unavailable."));
        return;
      }
      if (location.protocol.startsWith("http")) {
        window.MonacoEnvironment = {
          getWorkerUrl() {
            const base = new URL("vendor/monaco-editor/", document.baseURI).href;
            return URL.createObjectURL(new Blob([`self.MonacoEnvironment={baseUrl:'${base}'};importScripts('${base}vs/base/worker/workerMain.js');`], { type: "text/javascript" }));
          },
        };
      }
      window.require.config({ paths: { vs: "vendor/monaco-editor/vs" } });
      window.require(["vs/editor/editor.main"], (monaco) => {
        // The JavaScript tokenizer module depends on editor.api, so it loads after the editor core.
        window.require(["vs/basic-languages/javascript/javascript"], (javascript) => resolve({ monaco, javascript }), reject);
      }, reject);
    });
  }

  function fallback(container, host, reason) {
    const area = document.createElement("textarea");
    area.className = "query-fallback";
    area.setAttribute("aria-label", "Query Playground script editor (basic fallback)");
    area.spellcheck = false;
    area.addEventListener("input", () => host.onChange(area.value));
    area.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && (event.ctrlKey || event.metaKey) && !event.isComposing) {
        event.preventDefault();
        if (event.shiftKey) host.onRunAll();
        else host.onRunBlock(null);
      }
    });
    container.replaceChildren(area);
    return {
      fallback: true,
      reason,
      getValue: () => area.value,
      setValue(value) { area.value = value; host.onChange(value); },
      focus: () => area.focus(),
      layout() {},
      cursorLine: () => area.value.slice(0, area.selectionStart).split("\n").length,
      refreshLenses() {},
    };
  }

  async function create(container, host) {
    let loaded;
    try {
      loaded = await loadMonaco();
    } catch (error) {
      return fallback(container, host, "The code editor could not be loaded in this browser context, so a basic text editor is shown. Run actions still work.");
    }
    const { monaco, javascript } = loaded;
    registerLanguage(monaco, javascript, host);
    container.replaceChildren();
    const model = monaco.editor.createModel(host.initialValue, LANGUAGE);
    const editor = monaco.editor.create(container, {
      model,
      theme: "vs-dark",
      minimap: { enabled: false },
      automaticLayout: true,
      scrollBeyondLastLine: false,
      fontSize: 13,
      lineNumbersMinChars: 3,
      tabSize: 2,
      wordWrap: "on",
      fixedOverflowWidgets: true,
      ariaLabel: "Query Playground script editor. Press Escape to exit the editor.",
      codeLens: true,
      accessibilitySupport: "auto",
    });
    model.onDidChangeContent(() => host.onChange(model.getValue()));

    const runId = editor.addCommand(0, (_accessor, line) => host.onRunBlock(line));
    const viewId = editor.addCommand(0, (_accessor, line) => host.onCollectionView(line));
    const shellId = editor.addCommand(0, (_accessor, line) => host.onShell(line));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => host.onRunBlock(null));
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.Enter, () => host.onRunAll());
    // Escape only leaves the editor when no suggestion, find or snippet UI needs it first.
    editor.addCommand(monaco.KeyCode.Escape, () => host.onEscape(), "!suggestWidgetVisible && !inSnippetMode && !findWidgetVisible && !parameterHintsVisible");
    let announced = false;
    editor.onDidFocusEditorText(() => {
      if (!announced) {
        announced = true;
        host.announce("Press Escape to exit editor.");
      }
    });
    editor.onDidBlurEditorText(() => { announced = false; });

    const lensChanged = new monaco.Emitter();
    monaco.languages.registerCodeLensProvider(LANGUAGE, {
      onDidChange: lensChanged.event,
      provideCodeLenses(lensModel) {
        if (lensModel !== model) return { lenses: [], dispose() {} };
        const context = host.getContext();
        const lenses = [];
        blocksOf(lensModel.getValue()).filter((block) => block.code).forEach((block) => {
          const range = { startLineNumber: block.start, endLineNumber: block.start, startColumn: 1, endColumn: 1 };
          lenses.push({ range, command: { id: runId, title: "$(play) Run", arguments: [block.start] } });
          if (host.collectionOf(block.text, context)) lenses.push({ range, command: { id: viewId, title: "Collection View", arguments: [block.start] } });
          lenses.push({ range, command: { id: shellId, title: "Shell", arguments: [block.start] } });
        });
        return { lenses, dispose() {} };
      },
    });

    return {
      fallback: false,
      getValue: () => model.getValue(),
      setValue(value) { model.setValue(value); },
      focus: () => editor.focus(),
      layout: () => editor.layout(),
      cursorLine: () => editor.getPosition()?.lineNumber ?? 1,
      refreshLenses: () => lensChanged.fire(),
    };
  }

  return { create, blocksOf };
})();
