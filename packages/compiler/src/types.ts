export interface ProjectSource {
  entry: string;
  files: Record<string, string>;
}

export interface CompileOutput {
  code: string;
  css: string;
  warnings: string[];
}

export type CompilerRequest = {
  id: string;
  project: ProjectSource;
};

export type CompilerResponse =
  { id: string; ok: true; output: CompileOutput } | { id: string; ok: false; message: string };
