import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

// Minimal AI Dungeon sandbox emulation and Library.js loader

const projectRoot = process.cwd();
const srcLibraryPath = path.resolve(projectRoot, 'src', 'Library.js');
const srcInputPath = path.resolve(projectRoot, 'src', 'Input.js');
const srcContextPath = path.resolve(projectRoot, 'src', 'Context.js');
const srcOutputPath = path.resolve(projectRoot, 'src', 'Output.js');

// Persisted state across runs; each run creates a fresh VM context then copies back
const persist = {
  stop: false,
  text: ' ',
  history: [],
  storyCards: [],
  info: { actionCount: 0, characters: [] },
  state: { memory: {}, message: '', messageHistory: [] }
};

// Compile options for VM
const vmOpts = { filename: 'Library.js', displayErrors: true };

function loadLibraryOnce() {
  let code = fs.readFileSync(srcLibraryPath, 'utf8');
  // Strip TS type-only import to avoid ESM loader issues in Node
  code = code.replace(/^\s*import\s+['"][.]{2}\/types\/MagicCards\.d\.ts['"];?\s*$/m, '');
  // Fresh context per run
  const context = vm.createContext({
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
    // Seed persisted globals
    stop: persist.stop,
    text: persist.text,
    history: JSON.parse(JSON.stringify(persist.history)),
    storyCards: JSON.parse(JSON.stringify(persist.storyCards)),
    info: JSON.parse(JSON.stringify(persist.info)),
    state: JSON.parse(JSON.stringify(persist.state))
  });
  const script = new vm.Script(code, vmOpts);
  script.runInContext(context, { displayErrors: true });
  // After execution, globalThis.mc and globalThis.MagicCards should exist in context
  return context;
}

function loadHookScript(context, hook) {
  let filePath;
  if (hook === 'input') filePath = srcInputPath;
  else if (hook === 'context') filePath = srcContextPath;
  else if (hook === 'output') filePath = srcOutputPath;
  if (!filePath || !fs.existsSync(filePath)) return;
  const code = fs.readFileSync(filePath, 'utf8');
  const script = new vm.Script(code, { filename: path.basename(filePath), displayErrors: true });
  script.runInContext(context, { displayErrors: true });
}

export function resetGlobals() {
  persist.stop = false;
  persist.text = ' ';
  persist.history = [];
  persist.storyCards = [];
  persist.info = { actionCount: 0, characters: [] };
  persist.state = { memory: {}, message: '', messageHistory: [] };
}

export function setText(t) {
  persist.text = t;
}

export function setInfo(overrides = {}) {
  persist.info = { actionCount: persist.info?.actionCount ?? 0, characters: [], ...overrides };
}

export function bumpTurn() {
  const ac = (persist.info.actionCount ?? 0) + 1;
  persist.info.actionCount = ac;
}

export function getContext() {
  return persist;
}

function runWithHook(hook, { text, info } = {}) {
  if (text !== undefined) setText(text);
  if (info !== undefined) setInfo(info);
  // Seed last-used hook so Library picks it when info.maxChars isn't present
  persist.state.MagicCards = persist.state.MagicCards || {};
  persist.state.MagicCards.hook = hook;
  // Context detection prefers info.maxChars; set for context explicitly
  if (hook === 'context') {
    persist.info.maxChars = 2000;
  } else {
    delete persist.info.maxChars;
  }
  const ctx = loadLibraryOnce();
  // Load the corresponding hook script so its modifier runs
  loadHookScript(ctx, hook);
  // Call global modifier to finalize/save and get final text/stop
  const out = ctx.modifier();
  // Persist back mutated globals
  persist.stop = ctx.stop;
  persist.text = ctx.text;
  persist.history = ctx.history;
  persist.storyCards = ctx.storyCards;
  persist.info = ctx.info;
  persist.state = ctx.state;
  return { ctx, out };
}

export function runInput(opts = {}) {
  return runWithHook('input', opts);
}

export function runContext(opts = {}) {
  return runWithHook('context', opts);
}

export function runOutput(opts = {}) {
  return runWithHook('output', opts);
}

export function getMc() {
  // mc exists only inside the last context; we expose via state snapshot
  return /** @type {any} */ ({
    cache: persist.state?.MagicCards || {},
    installed: !!persist.state?.MagicCards
  });
}

export function getStoryCards() {
  return /** @type {any[]} */ (persist.storyCards);
}

export function getState() {
  return /** @type {any} */ (persist.state);
}

// Direct ACS debug logger for tests: loads Library, invokes mc.acsLog, then persists mutated globals
export function acsLog(message) {
  const ctx = loadLibraryOnce();
  if (ctx?.mc?.acsLog) {
    try {
      ctx.mc.acsLog(message);
    } catch {
      /* ignore */
    }
  }
  // Persist changes (mirrors runWithHook persistence logic)
  persist.stop = ctx.stop;
  persist.text = ctx.text;
  persist.history = ctx.history;
  persist.storyCards = ctx.storyCards;
  persist.info = ctx.info;
  persist.state = ctx.state;
}

// Log many lines within a single VM instance to avoid re-init each call
export function acsLogMany(count = 1, prefix = 'line') {
  const ctx = loadLibraryOnce();
  if (ctx?.mc?.acsLog) {
    try {
      ctx.mc.cache.settings.acsDebug = true;
    } catch {
      /* ignore */
    }
    for (let i = 1; i <= count; i++) {
      try {
        ctx.mc.acsLog(`${prefix}-${i.toString().padStart(2, '0')}`);
      } catch {
        /* ignore */
      }
    }
    // Force flush of buffered lines / persistence
    try {
      ctx.mc.ensureAcsDebug();
    } catch {
      /* ignore */
    }
    // Make sure ACS DEBUG card is present in storyCards collection
    try {
      const sc = ctx.mc?.acsDebugCard?.card;
      if (sc) {
        const exists = ctx.storyCards.some((c) => /ACS DEBUG/i.test(c.title));
        if (!exists) ctx.storyCards.push(sc);
      }
    } catch {
      /* ignore */
    }
  }
  // Run modifier finalize to persist mc.cache into state for subsequent hook VMs
  try {
    if (ctx?.modifier) ctx.modifier();
  } catch {
    /* ignore */
  }
  persist.stop = ctx.stop;
  persist.text = ctx.text;
  persist.history = ctx.history;
  persist.storyCards = ctx.storyCards;
  persist.info = ctx.info;
  persist.state = ctx.state;
}
