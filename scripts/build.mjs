import { build } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

function safeSwapyPlugin() {
  return {
    name: 'safe-swapy-dom-guards',
    transform(code, id) {
      const normalized = id.replace(/\\/g, '/');
      if (!normalized.endsWith('node_modules/swapy/dist/swapy.js')) {
        return null;
      }

      let out = code;

      // 1. Guard layoutRect helper J(t) against undefined / non-HTMLElement nodes
      const origJ = `function J(t) {
  let e = t, n = 0, o = 0;
  for (; e; )
    n += e.offsetTop, o += e.offsetLeft, e = e.offsetParent;
  return {
    x: o,
    y: n,
    width: t.offsetWidth,
    height: t.offsetHeight
  };
}`;
      const safeJ = `function J(t) {
  if (!t) return { x: 0, y: 0, width: 0, height: 0 };
  if (typeof t.offsetWidth !== "number") {
    const r = typeof t.getBoundingClientRect === "function" ? t.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
    return { x: r.left || 0, y: r.top || 0, width: r.width || 0, height: r.height || 0 };
  }
  let e = t, n = 0, o = 0;
  for (; e; )
    n += e.offsetTop || 0, o += e.offsetLeft || 0, e = e.offsetParent;
  return {
    x: o,
    y: n,
    width: t.offsetWidth || 0,
    height: t.offsetHeight || 0
  };
}`;
      if (!out.includes(origJ)) {
        throw new Error('safeSwapyPlugin: could not match J(t) in swapy.js');
      }
      out = out.replace(origJ, safeJ);

      // 2. Guard FlipView readFinalAndReverse against dynamic Web Component / MutationObserver child changes
      const origFlip = `    c = t.layoutRect(), u = o.width / c.width, a = o.height / c.height, i = o.x - c.x - n.dragX + l.x, d = o.y - c.y - n.dragY + l.y, h = ht(
      t.borderRadius(),
      u,
      a
    );
    const r = ct(t.el());
    f = f.map(
      ({ parent: E, children: p }, w) => {
        const A = r[w].parent;
        return {
          parent: {
            ...E,
            el: A,
            finalRect: J(A)
          },
          children: p.map((x, X) => {
            const M = r[w].children[X];
            let D = J(M);
            return M.hasAttribute("data-swapy-text") && (D = {
              ...D,
              width: x.initialRect.width,
              height: x.initialRect.height
            }), {
              ...x,
              el: M,
              finalRect: D
            };
          })
        };
      }
    );`;
      const safeFlip = `    c = t.layoutRect(), u = c.width > 0 ? o.width / c.width : 1, a = c.height > 0 ? o.height / c.height : 1, i = o.x - c.x - n.dragX + l.x, d = o.y - c.y - n.dragY + l.y, h = ht(
      t.borderRadius(),
      u,
      a
    );
    const r = ct(t.el());
    f = f.flatMap(
      ({ parent: E, children: p }, w) => {
        const matched = r.find((entry) => entry.parent === E.el) || r[w];
        if (!matched || !matched.parent) return [];
        const A = matched.parent;
        return [{
          parent: {
            ...E,
            el: A,
            finalRect: J(A)
          },
          children: p.flatMap((x, X) => {
            const M = matched.children.includes(x.el) ? x.el : matched.children[X];
            if (!M) return [];
            let D = J(M);
            return M.hasAttribute("data-swapy-text") && (D = {
              ...D,
              width: x.initialRect.width,
              height: x.initialRect.height
            }), [{
              ...x,
              el: M,
              finalRect: D
            }];
          })
        }];
      }
    );`;
      if (!out.includes(origFlip)) {
        throw new Error('safeSwapyPlugin: could not match FlipView in swapy.js');
      }
      out = out.replace(origFlip, safeFlip);

      // 3. Guard Ct child scale division by zero and use atomic moveBefore when available in ft
      const origMove = `o.readInitial(), e.view().el().appendChild(t.view().el()), o.readFinalAndReverse(), tt(t, o);`;
      const safeMove = `o.readInitial();
  const _slotEl = e.view().el(), _itemEl = t.view().el();
  if (typeof _slotEl.moveBefore === "function") {
    try { _slotEl.moveBefore(_itemEl, null); } catch { _slotEl.appendChild(_itemEl); }
  } else {
    _slotEl.appendChild(_itemEl);
  }
  o.readFinalAndReverse(), tt(t, o);`;
      if (!out.includes(origMove)) {
        throw new Error('safeSwapyPlugin: could not match ft appendChild in swapy.js');
      }
      out = out.replace(origMove, safeMove);

      // 4. Guard Ct child scale division by zero
      const origCt = `const d = l.width / i.width, u = l.height / i.height, a = e.width / n.width, h = e.height / n.height`;
      const safeCt = `const d = i.width > 0 ? l.width / i.width : 1, u = i.height > 0 ? l.height / i.height : 1, a = n.width > 0 ? e.width / n.width : 1, h = n.height > 0 ? e.height / n.height : 1`;
      if (!out.includes(origCt)) {
        throw new Error('safeSwapyPlugin: could not match Ct in swapy.js');
      }
      out = out.replace(origCt, safeCt);

      // 5. Optional chaining on slot parentElement lookup
      const origSlotLookup = `  function K() {
    return e.slotById(n.el().parentElement.dataset.swapySlot);
  }
  function ot() {
    return n.el().parentElement.dataset.swapySlot;
  }`;
      const safeSlotLookup = `  function K() {
    var _p, _d;
    return e.slotById((_p = n.el().parentElement) == null || (_d = _p.dataset) == null ? void 0 : _d.swapySlot);
  }
  function ot() {
    var _p, _d;
    return ((_p = n.el().parentElement) == null || (_d = _p.dataset) == null ? void 0 : _d.swapySlot) || "";
  }`;
      if (!out.includes(origSlotLookup)) {
        throw new Error('safeSwapyPlugin: could not match slot lookup in swapy.js');
      }
      out = out.replace(origSlotLookup, safeSlotLookup);

      return { code: out, map: null };
    },
  };
}

async function main() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  // 1. Build content script as self-contained IIFE
  await build({
    root: rootDir,
    configFile: false,
    plugins: [react(), safeSwapyPlugin()],
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: false,
      minify: 'esbuild',
      lib: {
        entry: path.join(rootDir, 'src/content/index.tsx'),
        name: 'WebLegoContent',
        formats: ['iife'],
        fileName: () => 'content.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  // 2. Build background service worker as self-contained IIFE
  await build({
    root: rootDir,
    configFile: false,
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    build: {
      outDir: distDir,
      emptyOutDir: false,
      sourcemap: false,
      minify: 'esbuild',
      lib: {
        entry: path.join(rootDir, 'src/background/background.ts'),
        name: 'WebLegoBackground',
        formats: ['iife'],
        fileName: () => 'background.js',
      },
      rollupOptions: {
        output: {
          inlineDynamicImports: true,
        },
      },
    },
  });

  // 3. Copy public assets (manifest.json and icons)
  const publicDir = path.join(rootDir, 'public');
  copyDir(publicDir, distDir);

  console.log('Web Lego build complete -> dist/');
}

function copyDir(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
