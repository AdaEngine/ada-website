import React from 'react';
import { renderHighlightedCodeLines } from '../../src/codeHighlight.ts';
import counter from './Counter.ada?raw';

export { counter };

export function CodeExample({ file, code, language = 'ada' }) {
  return <figure className="code-example">
    <figcaption>{file}</figcaption>
    <pre tabIndex={0}><code dangerouslySetInnerHTML={{ __html: renderHighlightedCodeLines(code, language) }} /></pre>
  </figure>;
}

export function AdaScriptTilePreview() {
  const test = counter.slice(counter.indexOf('@test(')).trimEnd();
  return <div className="card-media adascript-media">
    <CodeExample file="Counter.ada" code={test} />
  </div>;
}
