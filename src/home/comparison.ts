import { t } from '../localization'
import type { LinkBuilder } from './index'

function supportRow(title: string, supported: string[]) {
  const cells = ['ada', 'three', 'roblox', 'godot', 'unity', 'unreal'].map((engine) => {
    const yes = supported.includes(engine)
    return `<td data-engine="${engine}">
      <svg class="mark ${yes ? 'yes' : 'no'}" aria-hidden="true"><use href="#${yes ? 'check' : 'close'}"/></svg>
      <span class="sr-only">${yes ? t('Yes') : t('No')}</span>
    </td>`
  })
  return `<tr><th scope="row">${title}</th>${cells.join('')}</tr>`
}

export function renderComparison(assetFor: LinkBuilder) {
  return `
    <section class="chapter" id="engines" aria-labelledby="engines-title">
      <div class="wrap">
        <h2 id="engines-title">${t('How AdaEngine compares')}</h2>
        <table id="engine-table" aria-labelledby="engines-title">
          <thead>
            <tr>
              <td></td>
              <th scope="col" data-engine="ada"><img src="${assetFor('images/ae_logo_white.svg')}" alt="" width="36" height="26">AdaEngine</th>
              <th scope="col" data-engine="three">Three.js</th>
              <th scope="col" data-engine="roblox">Roblox Studio</th>
              <th scope="col" data-engine="godot">Godot</th>
              <th scope="col" data-engine="unity">Unity</th>
              <th scope="col" data-engine="unreal">Unreal Engine</th>
              <th scope="col" id="engine-pair" hidden>
                <label class="engine-picker">
                  <span id="engine-name" aria-hidden="true">Godot</span>
                  <svg aria-hidden="true"><use href="#down"/></svg>
                  <select id="engine-choice" aria-label="${t('Compare AdaEngine with')}" aria-controls="engine-table">
                    <option value="three">Three.js</option>
                    <option value="roblox">Roblox Studio</option>
                    <option value="godot" selected>Godot</option>
                    <option value="unity">Unity</option>
                    <option value="unreal">Unreal Engine</option>
                  </select>
                </label>
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">${t('AI in the editor')}</th>
              <td data-engine="ada"><span class="fact violet" lang="en">Agent Mode</span></td>
              <td data-engine="three"><span class="fact gold">${t('External')}</span></td>
              <td data-engine="roblox"><span class="fact violet" lang="en">Assistant</span></td>
              <td data-engine="godot"><span class="fact gold">${t('Add-on')}</span></td>
              <td data-engine="unity"><span class="fact blue">${t('Package')}</span></td>
              <td data-engine="unreal"><span class="fact gold">${t('Plugin')}</span></td>
            </tr>
            <tr>
              <th scope="row">${t('Gameplay code')}</th>
              <td data-engine="ada"><span class="fact coral">Swift</span></td>
              <td data-engine="three"><span class="fact gold">JavaScript</span></td>
              <td data-engine="roblox"><span class="fact blue">Luau</span></td>
              <td data-engine="godot"><span class="fact blue">GDScript</span></td>
              <td data-engine="unity"><span class="fact violet">C#</span></td>
              <td data-engine="unreal"><span class="fact coral">C++</span></td>
            </tr>
            <tr>
              <th scope="row">${t('Scene object')}</th>
              <td data-engine="ada"><span class="fact green">Entity</span></td>
              <td data-engine="three"><span class="fact blue">Object3D</span></td>
              <td data-engine="roblox"><span class="fact violet">Instance</span></td>
              <td data-engine="godot"><span class="fact blue">Node</span></td>
              <td data-engine="unity"><span class="fact green">GameObject</span></td>
              <td data-engine="unreal"><span class="fact green">Actor</span></td>
            </tr>
            ${supportRow(t('Desktop app export'), ['ada', 'godot', 'unity', 'unreal'])}
            ${supportRow(t('Self-hosted web build'), ['ada', 'three', 'godot', 'unity', 'unreal'])}
            <tr>
              <th scope="row">${t('iPhone editor')}</th>
              <td data-engine="ada"><span class="editor-app native">Ada Studio</span></td>
              <td data-engine="three"><span class="editor-app absent">${t('No')}</span></td>
              <td data-engine="roblox"><span class="editor-app absent">${t('No')}</span></td>
              <td data-engine="godot"><span class="editor-app separate">Xogot</span></td>
              <td data-engine="unity"><span class="editor-app absent">${t('No')}</span></td>
              <td data-engine="unreal"><span class="editor-app absent">${t('No')}</span></td>
            </tr>
            ${supportRow(t('Android APK export'), ['ada', 'godot', 'unity', 'unreal'])}
            ${supportRow(t('MIT-licensed core'), ['ada', 'three', 'godot'])}
          </tbody>
        </table>
        <details class="engine-notes">
          <summary><span>${t('How we compared')}</span><svg aria-hidden="true"><use href="#down"/></svg></summary>
          <p>${t('We show one language and one scene object per engine. A check in an export row means you can ship without a third-party wrapper. Web export means you can host the build yourself. For iPhone, we looked for native apps that can edit a scene on the device.')}</p>
          <div class="engine-source" data-engine="ada">
            <h3>AdaEngine</h3>
            <div>
              <p>${t('On iPhone, the agent runs inside Ada Studio. On macOS, Agent Mode connects to external agents via ACP. The Mac app exports AdaScript projects to macOS, Android and the web.')}</p>
              <div class="source-links">
                <a href="${assetFor('articles/introducing-adaengine-1-0-0/')}?lang=en#agent-mode" hreflang="en">Agent Mode</a>
                <a href="${assetFor('articles/introducing-adaengine-1-0-0/')}?lang=en#adascript-a-language-for-game-logic" hreflang="en">Swift &amp; AdaScript</a>
                <a href="${assetFor('articles/introducing-adaengine-1-0-0/')}?lang=en#entity-data-component" hreflang="en">Entity</a>
                <a href="${assetFor('articles/introducing-adaengine-1-0-0/')}?lang=en#studio-on-desktop-and-mobile" hreflang="en">Ada Studio Mobile</a>
                <a href="${assetFor('articles/introducing-adaengine-1-0-0/')}?lang=en#mobile-agents-and-background-tasks" hreflang="en">${t('Agent on iPhone')}</a>
                <a href="${assetFor('articles/introducing-adaengine-1-0-0/')}?lang=en#automation-through-the-cli" hreflang="en">adastudio export</a>
                <a href="https://github.com/AdaEngine/Ada" hreflang="en">MIT</a>
              </div>
            </div>
          </div>
          <div class="engine-source" data-engine="three">
            <h3>Three.js</h3>
            <div>
              <p>${t('Three.js runs in the browser. You can use a coding agent in your IDE. Packaging a desktop app or APK takes a separate wrapper.')}</p>
              <div class="source-links">
                <a href="https://github.com/mrdoob/three.js" hreflang="en">${t('Library')}</a>
                <a href="https://threejs.org/manual/pages/fundamentals.html" hreflang="en">JavaScript</a>
                <a href="https://threejs.org/docs/pages/Object3D.html" hreflang="en">Object3D</a>
                <a href="https://threejs.org/editor/" hreflang="en">${t('Web editor')}</a>
                <a href="https://threejs.org/manual/pages/installation.html" hreflang="en">${t('Building')}</a>
                <a href="https://github.com/mrdoob/three.js/blob/dev/LICENSE" hreflang="en">MIT</a>
              </div>
            </div>
          </div>
          <div class="engine-source" data-engine="roblox">
            <h3>Roblox Studio</h3>
            <div>
              <p>${t('Assistant edits objects and scripts in Roblox Studio on Windows and macOS. Games stay on Roblox, even when played in a browser.')}</p>
              <div class="source-links">
                <a href="https://create.roblox.com/docs/assistant/guide" hreflang="en">Assistant</a>
                <a href="https://create.roblox.com/docs/luau" hreflang="en">Luau</a>
                <a href="https://create.roblox.com/docs/projects/data-model" hreflang="en">Instance</a>
                <a href="https://create.roblox.com/docs/studio/setup" hreflang="en">${t('Editor')}</a>
                <a href="https://create.roblox.com/docs/production/publishing/publish-games-and-places" hreflang="en">${t('Publishing')}</a>
                <a href="https://en.help.roblox.com/hc/en-us/articles/115004647846-Roblox-Terms-of-Use" hreflang="en">${t('Terms')}</a>
                <a href="https://en.help.roblox.com/hc/en-us/articles/56268653893524-Play-Roblox-in-Your-Web-Browser-Web-Play-Beta" hreflang="en">${t('Web Play')}</a>
              </div>
            </div>
          </div>
          <div class="engine-source" data-engine="godot">
            <h3>Godot</h3>
            <div>
              <p>${t('Xogot is an independent editor for Godot projects on iPhone. Godot MCP connects agents through a community add-on. The Godot 4 web build here uses GDScript.')}</p>
              <div class="source-links">
                <a href="https://godotengine.org/asset-library/asset/5470" hreflang="en">Godot MCP</a>
                <a href="https://docs.godotengine.org/en/stable/getting_started/step_by_step/scripting_languages.html" hreflang="en">GDScript &amp; C#</a>
                <a href="https://docs.godotengine.org/en/stable/getting_started/step_by_step/nodes_and_scenes.html" hreflang="en">Node</a>
                <a href="https://xogot.com/ios/" hreflang="en">Xogot</a>
                <a href="https://docs.godotengine.org/en/stable/tutorials/editor/command_line_tutorial.html" hreflang="en">godot --export-release</a>
                <a href="https://godotengine.org/license/" hreflang="en">MIT</a>
                <a href="https://docs.godotengine.org/en/stable/tutorials/export/index.html" hreflang="en">${t('Platforms')}</a>
                <a href="https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html" hreflang="en">${t('Web')}</a>
              </div>
            </div>
          </div>
          <div class="engine-source" data-engine="unity">
            <h3>Unity</h3>
            <div>
              <p>${t('The Unity AI package includes Assistant. In Agent mode it can edit scenes and assets. The editor runs on Windows, macOS and Linux.')}</p>
              <div class="source-links">
                <a href="https://docs.unity.com/en-us/engine/6000.5/manual/packages-list/packages-all/pack-safe/com-unity-ai-assistant" hreflang="en">Assistant</a>
                <a href="https://docs.unity.com/en-us/engine/6000.5/manual/scripting/get-started/intro-to" hreflang="en">C#</a>
                <a href="https://docs.unity.com/en-us/engine/6000.7/manual/working-with-gameobjects/gameobject-fundamentals/class-game-object" hreflang="en">GameObject</a>
                <a href="https://docs.unity.com/en-us/engine/6000.0/manual/get-started/install-and-upgrade/getting-started-installing-unity/system-requirements" hreflang="en">${t('System requirements')}</a>
                <a href="https://docs.unity.com/en-us/unity-cli/reference/editor-project-commands" hreflang="en">unity build</a>
                <a href="https://unity.com/legal/editor-terms-of-service/software" hreflang="en">${t('Terms')}</a>
                <a href="https://docs.unity.com/en-us/engine/6000.7/script-reference/unityeditor/buildtarget" hreflang="en">${t('Platforms')}</a>
                <a href="https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/webgl/building-distribution/deploying" hreflang="en">${t('Web')}</a>
              </div>
            </div>
          </div>
          <div class="engine-source" data-engine="unreal">
            <h3>Unreal Engine</h3>
            <div>
              <p>${t('The experimental Unreal MCP plugin connects agents to the editor. WebAssembly builds in Unreal Engine 5.9 require at least one C++ class.')}</p>
              <div class="source-links">
                <a href="https://dev.epicgames.com/documentation/unreal-engine/unreal-mcp-in-unreal-editor" hreflang="en">Unreal MCP</a>
                <a href="https://dev.epicgames.com/documentation/unreal-engine/coding-in-unreal-engine-blueprint-vs-cplusplus" hreflang="en">C++ &amp; Blueprints</a>
                <a href="https://dev.epicgames.com/documentation/en-us/unreal-engine/components-in-unreal-engine" hreflang="en">Actor</a>
                <a href="https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine" hreflang="en">${t('System requirements')}</a>
                <a href="https://dev.epicgames.com/documentation/unreal-engine/build-operations-cooking-packaging-deploying-and-running-projects-in-unreal-engine?lang=en-US" hreflang="en">RunUAT BuildCookRun</a>
                <a href="https://www.unrealengine.com/eula/unreal?lang=en-US" hreflang="en">${t('Terms')}</a>
                <a href="https://dev.epicgames.com/documentation/unreal-engine/packaging-android-projects-in-unreal-engine?lang=en-US" hreflang="en">Android</a>
                <a href="https://dev.epicgames.com/documentation/unreal-engine/packaging-your-project-for-webassembly" hreflang="en">WebAssembly</a>
              </div>
            </div>
          </div>
        </details>
      </div>
    </section>
  `
}
