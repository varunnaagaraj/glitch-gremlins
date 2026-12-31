'use client';
import CodeMirror from '@uiw/react-codemirror';
import { javascript } from '@codemirror/lang-javascript';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { Prec } from '@codemirror/state';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { useMemo } from 'react';

const editorTheme = EditorView.theme({
  '&': { fontSize: '12px', backgroundColor: '#202724', height: '100%' },
  '.cm-content': {
    fontFamily: '"JetBrains Mono Variable", monospace',
    padding: '18px 0',
    lineHeight: '1.85',
  },
  '.cm-gutters': { backgroundColor: '#202724', color: '#768278', border: 'none', minWidth: '44px' },
  '.cm-activeLineGutter': { backgroundColor: '#2d3830' },
  '.cm-activeLine': { backgroundColor: '#2c352d66' },
  '.cm-scroller': { fontFamily: '"JetBrains Mono Variable", monospace', overflow: 'auto' },
  '.cm-focused': { outline: 'none' },
  '&.cm-focused .cm-cursor': { borderLeftColor: '#d3ed8b' },
  '.cm-selectionBackground, &.cm-focused .cm-selectionBackground': { backgroundColor: '#52634777' },
});
const readableSyntax = syntaxHighlighting(
  HighlightStyle.define([
    { tag: tags.comment, color: '#a6b89b' },
    { tag: tags.keyword, color: '#d89ce8' },
    { tag: [tags.propertyName, tags.variableName], color: '#ef9a9f' },
    { tag: tags.function(tags.variableName), color: '#8fcdf7' },
  ]),
);
export default function Editor({
  value,
  filename,
  onChange,
  readOnly = false,
}: {
  value: string;
  filename: string;
  onChange?: (code: string) => void;
  readOnly?: boolean;
}) {
  const extensions = useMemo(
    () => [
      filename.endsWith('.css')
        ? css()
        : filename.endsWith('.html')
          ? html()
          : javascript({ typescript: true, jsx: true }),
      Prec.high(editorTheme),
      Prec.high(readableSyntax),
      EditorView.contentAttributes.of({ 'aria-label': `Code editor: ${filename}`, tabindex: '0' }),
    ],
    [filename],
  );
  return (
    <CodeMirror
      value={value}
      height="100%"
      theme={oneDark}
      extensions={extensions}
      onChange={onChange}
      readOnly={readOnly}
      indentWithTab={false}
      basicSetup={{
        lineNumbers: true,
        foldGutter: true,
        highlightActiveLine: true,
        autocompletion: true,
        tabSize: 2,
      }}
    />
  );
}
