import { resolve, dirname } from 'node:path';
import { build } from 'esbuild';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { challenges, type SourceProject } from '../src';
import { createBuildOptions, outputFromBuild } from '../../compiler/src/project';

const projects = challenges.flatMap((challenge) =>
  (['react', 'vanilla'] as const).flatMap((template) =>
    (['starter', 'solution'] as const).map((kind) => ({
      name: `${challenge.id} / ${template} / ${kind}`,
      project: challenge[kind][template],
    })),
  ),
);

function typecheck(project: SourceProject) {
  const directory = resolve('packages/curriculum/.typecheck-project');
  const files = new Map(
    Object.entries(project.files).map(([name, source]) => [resolve(directory, name), source]),
  );
  const directories = new Set<string>();
  for (const file of files.keys()) {
    let path = dirname(file);
    while (path.startsWith(directory)) {
      directories.add(path);
      path = dirname(path);
    }
  }
  const options: ts.CompilerOptions = {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    esModuleInterop: true,
    lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: ['react', 'react-dom'],
  };
  const host = ts.createCompilerHost(options);
  const sourceFile = host.getSourceFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const readFile = host.readFile.bind(host);
  const directoryExists = host.directoryExists?.bind(host);
  host.fileExists = (file) => files.has(file) || fileExists(file);
  host.readFile = (file) => files.get(file) ?? readFile(file);
  host.directoryExists = (path) => directories.has(path) || !!directoryExists?.(path);
  host.getSourceFile = (file, languageVersion, onError, shouldCreateNewSourceFile) => {
    const content = files.get(file);
    return content === undefined
      ? sourceFile(file, languageVersion, onError, shouldCreateNewSourceFile)
      : ts.createSourceFile(file, content, languageVersion, true);
  };
  const program = ts.createProgram(
    [...files.keys()].filter((file) => /\.tsx?$/.test(file)),
    options,
    host,
  );
  return ts.getPreEmitDiagnostics(program).map((diagnostic) => {
    const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, ' ');
    if (!diagnostic.file || diagnostic.start === undefined) return message;
    const location = diagnostic.file.getLineAndCharacterOfPosition(diagnostic.start);
    return `${diagnostic.file.fileName.replace(directory, '')}:${location.line + 1}:${location.character + 1} ${message}`;
  });
}

describe('every included learner project', () => {
  it.each(projects)('compiles through the real browser compiler: $name', async ({ project }) => {
    const result = outputFromBuild(await build(createBuildOptions(project)));
    expect(result.code.length).toBeGreaterThan(100);
    expect(result.css).toContain('box-sizing');
    expect(result.warnings).toEqual([]);
  });

  it.each(projects)('has valid strict TypeScript: $name', ({ project }) => {
    expect(typecheck(project)).toEqual([]);
  });
});
