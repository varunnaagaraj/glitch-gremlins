import * as React from 'react';
import * as ReactDOMClient from 'react-dom/client';
import * as ReactDOM from 'react-dom';
import * as JSXRuntime from 'react/jsx-runtime';
import * as JSXDevRuntime from 'react/jsx-dev-runtime';

(globalThis as typeof globalThis & { __GG_VENDOR__?: unknown }).__GG_VENDOR__ = Object.freeze({
  React,
  ReactDOMClient,
  ReactDOM,
  JSXRuntime,
  JSXDevRuntime,
});
