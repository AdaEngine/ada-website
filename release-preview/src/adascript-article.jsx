import React from 'react';
import { createRoot } from 'react-dom/client';
import { CodeExample, counter } from './adascript-code.jsx';
import { adaScriptGuide } from './content.js';
import { isLocalDraft, mediaPath, releaseBase } from './site-paths.js';
import './style.css';

const source = 'https://github.com/AdaEngine/Ada/blob/2c8b930e/';
const scriptingDocs = source + 'Sources/AdaScripting/AdaScripting.docc/';

const hud = String.raw`@scriptable(id: "game.coin-hud")
class CoinHUD {
    @export var coins = 0;

    @uiAction
    func addCoin() {
        coins += 1;
    }
}`;

const swiftRule = String.raw`@implements("arcade.score-rule", id: "arcade.combo-score")
class ComboScore {
    func points(combo: Int) -> Int {
        return combo * 100;
    }
}`;

function AdaScriptArticle() {
  return <>
    <header className="top">
      <div className="top-wrap">
        <a className="brand" href="/"><img width="28" height="22" src={mediaPath('ada.svg')} alt="" /> AdaEngine</a>
        {isLocalDraft && <span className="draft">Local release draft</span>}
      </div>
    </header>
    <main className="page-width">
      <article className="release-article">
        <a className="article-back" href={releaseBase + '#adascript'}>← AdaEngine 1.1.0</a>
        <h1>What’s new in AdaScript</h1>
        <p className="article-intro">Test your gameplay systems in isolation, connect AdaUI controls to script handlers, and let AdaScript implement contracts that Swift code can call.</p>
        <nav className="jump" aria-label="In this article">
          <a href="#tests">Gameplay tests</a>
          <a href="#ui-bindings">UI bindings</a>
          <a href="#swift">Swift protocols</a>
          <a href="#modules">Modules and ECS</a>
        </nav>

        <section id="tests">
          <h2>Run gameplay tests in a world you control</h2>
          <p>Mark a parameterless function with <code>@test</code>. Use assertions such as <code>expectEqual</code> and <code>expectNear</code> to check results. Use <code>require</code> when continuing after a failure would make the rest of the test meaningless.</p>
          <p>This example registers a counter and a system that increments it. <code>TestWorld()</code> gives the test a fresh world. The test inserts one counter, runs only <code>CountTicks</code> for three fixed steps, and reads the resulting value.</p>
          <CodeExample file="Counter.ada" code={counter} />
          <p>In desktop Ada Studio, open the <strong>Tests</strong> panel and select <strong>Run All Tests</strong>. From a terminal, point the Studio CLI at the saved project.</p>
          <CodeExample file="Terminal" language="bash" code="adastudio test --project ./MyGame --format json" />
          <p>Run synchronous <code>TestWorld</code> steps on a host such as desktop Studio or the CLI. Keep tests beside the code they exercise or under <code>Tests/</code>. Shipped modules exclude test functions and test-only sources.</p>
          <p><a href={scriptingDocs + 'AdaScriptTesting.md'}>Testing guide</a></p>
        </section>

        <section id="ui-bindings">
          <h2>Connect a UI scene to gameplay code</h2>
          <p>A <code>.ui</code> scene can read a field marked <code>@export</code> and invoke a method marked <code>@uiAction</code>. Here a single script owns the coin count and handles the event that changes it.</p>
          <CodeExample file="CoinHUD.ada" code={hud} />
          <ol>
            <li>In the UI scene’s <strong>Inputs &amp; actions</strong>, add an action named <code>addCoin</code> and assign it to the Button’s <strong>Action</strong> slot.</li>
            <li>Attach the UI Component and <code>CoinHUD</code> to the same entity. In <strong>Script action bindings</strong>, connect the named action to <code>game.coin-hud</code> and its <code>addCoin</code> handler.</li>
            <li>To display the count, bind a UI input to the exported <code>coins</code> field through the UI Component’s field bindings. Save the scene and press Play.</li>
          </ol>
          <p>Text fields can also send insertion and deletion events. A handler can accept one untyped argument to read the event payload, for example <code>edit.text</code>.</p>
          <p><a href={source + 'Editor/Documentation/UIScenes.md#bind-a-button-to-an-adascript-method'}>UI scene binding guide</a></p>
        </section>

        <section id="swift">
          <h2>Implement a Swift protocol in AdaScript</h2>
          <p>A Swift host can expose a main-actor protocol with <code>@AdaScriptInterface</code>. AdaScript implements the registered contract with <code>@implements</code>. The first ID identifies the protocol and the second identifies the script implementation.</p>
          <CodeExample file="ComboScore.ada" code={swiftRule} />
          <p>In this example, Swift owns the scoring contract while the script supplies the rule. The host links the plugin, registers the contract before installing the script module, and calls the rule through a Swift adapter. Keep the generated protocol schema with the project so Studio and the build plugin can validate the implementation.</p>
          <p><a href={scriptingDocs + 'AdaScriptSwiftProtocols.md'}>Swift protocol integration guide</a></p>
        </section>

        <section id="modules">
          <h2>Organize logic with modules and ECS annotations</h2>
          <p>Split gameplay code across <code>.ada</code> files and use explicit imports for shared rules. Use <code>@component</code> for entity data, <code>@query</code> to select matching entities inside a system, and <code>@res</code> to bind shared world resources. An optional resource binding can check <code>available()</code> before accessing a service such as input, which lets the same system run in an isolated test world.</p>
          <p><a href={scriptingDocs + 'AdaScriptLanguage.md'}>AdaScript language reference</a> · <a href={adaScriptGuide}>AdaScript in the 1.1.0 documentation</a></p>
        </section>
      </article>
    </main>
  </>;
}

createRoot(document.getElementById('root')).render(<AdaScriptArticle />);
