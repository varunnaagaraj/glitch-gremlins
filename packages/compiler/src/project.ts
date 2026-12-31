import type { BuildOptions, Plugin } from 'esbuild-wasm';
import type { CompileOutput, ProjectSource } from './types';
import { guardPrelude, instrumentSource } from './instrument';

const MAX_FILES = 40;
const MAX_SOURCE_BYTES = 1_000_000;

export function normalizePath(path: string): string {
  const segments: string[] = [];
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') {
      if (!segments.length) throw new Error('Imports must stay inside your project.');
      segments.pop();
    } else segments.push(part);
  }
  return `/${segments.join('/')}`;
}

const reactNames = [
  'Children',
  'Component',
  'Fragment',
  'Profiler',
  'PureComponent',
  'StrictMode',
  'Suspense',
  'Activity',
  'ViewTransition',
  'cache',
  'cacheSignal',
  'cloneElement',
  'createContext',
  'createElement',
  'createRef',
  'forwardRef',
  'isValidElement',
  'lazy',
  'memo',
  'startTransition',
  'use',
  'useActionState',
  'useCallback',
  'useContext',
  'useDebugValue',
  'useDeferredValue',
  'useEffect',
  'useEffectEvent',
  'useId',
  'useImperativeHandle',
  'useInsertionEffect',
  'useLayoutEffect',
  'useMemo',
  'useOptimistic',
  'useReducer',
  'useRef',
  'useState',
  'useSyncExternalStore',
  'useTransition',
  'version',
];

function vendorShim(key: string, names: string[], defaultExport = false): string {
  return (
    `const vendor = globalThis.__GG_VENDOR__.${key};\n` +
    names.map((name) => `export const ${name} = vendor.${name};`).join('\n') +
    (defaultExport ? '\nexport default vendor;' : '')
  );
}

const vendorModules: Record<string, string> = {
  react: vendorShim('React', reactNames, true),
  'react-dom/client': `
    const vendor = globalThis.__GG_VENDOR__.ReactDOMClient;
    const track = root => {
      (globalThis.__ggReactRoots ??= new Set()).add(root);
      return root;
    };
    export const createRoot = (...args) => track(vendor.createRoot(...args));
    export const hydrateRoot = (...args) => track(vendor.hydrateRoot(...args));
    export const version = vendor.version;
    export default { ...vendor, createRoot, hydrateRoot };
  `,
  'react/jsx-runtime': vendorShim('JSXRuntime', ['jsx', 'jsxs', 'Fragment']),
  'react/jsx-dev-runtime': vendorShim('JSXDevRuntime', ['jsxDEV', 'Fragment']),
  'react-dom': vendorShim(
    'ReactDOM',
    [
      'createPortal',
      'flushSync',
      'preconnect',
      'prefetchDNS',
      'preinit',
      'preinitModule',
      'preload',
      'preloadModule',
      'requestFormReset',
      'useFormState',
      'useFormStatus',
      'version',
    ],
    true,
  ),
};

function validateProject(project: ProjectSource): Map<string, string> {
  if (
    !project ||
    typeof project.entry !== 'string' ||
    !project.files ||
    typeof project.files !== 'object'
  ) {
    throw new Error('A project needs an entry file and a map of source files.');
  }
  const entries = Object.entries(project.files);
  if (!entries.length || entries.length > MAX_FILES)
    throw new Error(`Use between 1 and ${MAX_FILES} files per challenge.`);
  let size = 0;
  const files = new Map<string, string>();
  for (const [name, source] of entries) {
    if (typeof source !== 'string') throw new Error(`The contents of ${name} must be text.`);
    size += new TextEncoder().encode(source).length;
    if (size > MAX_SOURCE_BYTES) throw new Error('This project exceeds the 1 MB source limit.');
    const path = normalizePath(name);
    if (files.has(path)) throw new Error(`Two files resolve to ${path}. Rename one of them.`);
    files.set(path, source);
  }
  return files;
}

export function createBuildOptions(project: ProjectSource): BuildOptions {
  const files = validateProject(project);
  const entry = normalizePath(project.entry);
  if (!files.has(entry)) throw new Error(`Entry file ${project.entry} does not exist.`);
  const resolveFile = (candidate: string): string | undefined =>
    [
      candidate,
      `${candidate}.ts`,
      `${candidate}.tsx`,
      `${candidate}.js`,
      `${candidate}.jsx`,
      `${candidate}.json`,
      `${candidate}.css`,
      `${candidate}/index.ts`,
      `${candidate}/index.tsx`,
      `${candidate}/index.js`,
      `${candidate}/index.jsx`,
    ].find((path) => files.has(path));

  const plugin: Plugin = {
    name: 'glitch-gremlins-local-project',
    setup(build) {
      build.onResolve({ filter: /.*/ }, (args) => {
        if (Object.prototype.hasOwnProperty.call(vendorModules, args.path)) {
          return { path: args.path, namespace: 'vendor' };
        }
        const isEntry = args.kind === 'entry-point';
        if (!isEntry && !args.path.startsWith('.') && !args.path.startsWith('/')) {
          return {
            errors: [
              {
                text: `Package "${args.path}" is not included. Use local files, React, or browser APIs; this playground does not download npm packages.`,
              },
            ],
          };
        }
        const directory = args.importer
          ? args.importer.slice(0, args.importer.lastIndexOf('/'))
          : '';
        const candidate = normalizePath(
          args.path.startsWith('/') ? args.path : `${directory}/${args.path}`,
        );
        const found = resolveFile(candidate);
        if (!found)
          return {
            errors: [
              {
                text: `Cannot find "${args.path}"${args.importer ? ` imported by ${args.importer}` : ''}. Check its filename and relative path.`,
              },
            ],
          };
        return { path: found, namespace: 'project' };
      });
      build.onLoad({ filter: /.*/, namespace: 'vendor' }, (args) => ({
        contents: vendorModules[args.path],
        loader: 'js',
      }));
      build.onLoad({ filter: /.*/, namespace: 'project' }, (args) => {
        const source = files.get(args.path)!;
        const extension = args.path.split('.').pop();
        if (extension === 'css') return { contents: source, loader: 'css' };
        if (extension === 'json') return { contents: source, loader: 'json' };
        if (extension && ['ts', 'tsx', 'js', 'jsx'].includes(extension)) {
          return {
            contents: instrumentSource(source, args.path),
            loader: extension as 'ts' | 'tsx' | 'js' | 'jsx',
          };
        }
        return {
          errors: [
            { text: `Unsupported file ${args.path}. Use TypeScript, JavaScript, CSS, or JSON.` },
          ],
        };
      });
    },
  };

  return {
    entryPoints: [entry],
    bundle: true,
    write: false,
    outfile: '/output/learner.js',
    format: 'iife',
    platform: 'browser',
    target: ['es2022'],
    jsx: 'automatic',
    jsxImportSource: 'react',
    define: { 'process.env.NODE_ENV': '"production"' },
    sourcemap: 'inline',
    banner: { js: guardPrelude },
    logLevel: 'silent',
    plugins: [plugin],
  };
}

export function outputFromBuild(result: {
  outputFiles?: { path: string; text: string }[];
  warnings?: { text: string; location?: { file: string; line: number; column: number } | null }[];
}): CompileOutput {
  const code = result.outputFiles?.find((file) => file.path.endsWith('.js'))?.text;
  if (!code) throw new Error('The compiler did not produce JavaScript.');
  return {
    code,
    css: result.outputFiles?.find((file) => file.path.endsWith('.css'))?.text || '',
    warnings: (result.warnings || []).map((warning) => warning.text),
  };
}

export function describeCompileError(error: unknown): string {
  const buildError = error as {
    errors?: { text: string; location?: { file: string; line: number; column: number } | null }[];
    message?: string;
  };
  if (buildError?.errors?.length) {
    return buildError.errors
      .slice(0, 5)
      .map((item) =>
        item.location
          ? `${item.location.file.replace('project:', '')}:${item.location.line}:${item.location.column + 1} — ${item.text}`
          : item.text,
      )
      .join('\n');
  }
  return buildError?.message || String(error);
}
