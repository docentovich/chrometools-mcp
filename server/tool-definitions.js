/**
 * server/tool-definitions.js
 *
 * MCP tool definitions for ListTools handler
 */

export const toolDefinitions = [
      {
        name: "ping",
        description: "Simple ping-pong tool for testing. Returns 'pong' with optional message.",
        inputSchema: {
          type: "object",
          properties: {
            message: { type: "string", description: "Optional message to include in response" },
          },
        },
      },
      {
        name: "openBrowser",
        description: "Open browser and navigate to URL. Window persists for further interactions.",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "URL to navigate to" },
          },
          required: ["url"],
        },
      },
      {
        name: "click",
        description: "Click element by APOM ID (preferred) or CSS selector. Handles React/Vue/Angular events, waits for navigation.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "APOM element ID from analyzePage (e.g., 'button_45'). Either id or selector required." },
            selector: { type: "string", description: "CSS selector (e.g., '.submit-btn'). Either id or selector required." },
            waitAfter: { type: "number", description: "Extra wait ms after click (default: 0)" },
            screenshot: { type: "boolean", description: "Screenshot (default: false)" },
            timeout: { type: "number", description: "Max wait ms (default: 30000)" },
            waitForSelector: { type: "string", description: "CSS selector to wait for after click (atomic click+wait). Use for dropdowns/popups that render into portals." },
            waitTimeoutMs: { type: "number", description: "Timeout for waitForSelector in ms (default: 2000)." },
            waitForRouteChange: { type: "boolean", description: "SPA route wait: after click, wait for location.pathname+search to change vs before; reports 'routeChanged:true/false'. Does not fail click on timeout. For URL-less view changes use waitForSelector." },
            autoAnalyzeAfter: { type: "boolean", description: "After click, diff APOM and append '+N appeared: id:\"text\"' delta to result. New ids are pre-registered for follow-up clicks. Use for dropdowns/menus opening with new options." },
            observeDom: { type: "boolean", description: "Watch DOM during the action, append '** DOM EVENTS **' (toasts/inline errors that appeared or vanished, ms from start). Default: true with autoAnalyzeAfter." },
            observeMs: { type: "number", description: "Observation window ms from action start (default: 3000, max: 10000)" },
          },
        },
      },
      {
        name: "type",
        description: "Type text into input by APOM ID (preferred) or CSS selector. Updates React/Vue/Angular state automatically.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "APOM element ID from analyzePage (e.g., 'input_20'). Either id or selector required." },
            selector: { type: "string", description: "CSS selector (e.g., '#email'). Either id or selector required." },
            text: { type: "string", description: "Text to type" },
            delay: { type: "number", description: "Keystroke delay ms (default: 30)" },
            clearFirst: { type: "boolean", description: "Clear first (default: true)" },
            observeDom: { type: "boolean", description: "Watch DOM during the action, append '** DOM EVENTS **' (toasts/inline errors that appeared or vanished, ms from start). Default: false." },
            observeMs: { type: "number", description: "Observation window ms from action start (default: 3000, max: 10000)" },
          },
          required: ["text"],
        },
      },
      {
        name: "typeCredential",
        description: "Type a saved login or password into an input. Credentials are stored by the user in the ChromeTools extension (Passwords tab); you pass only the credential name, the value is never returned. Works only on the site the credential is saved for; password goes only into input[type=password]. Use listCredentials to get names.",
        inputSchema: {
          type: "object",
          properties: {
            name: { type: "string", description: "Credential name from listCredentials" },
            field: { type: "string", enum: ["password", "username"], description: "'password' (default) or 'username'" },
            id: { type: "string", description: "APOM element ID from analyzePage. Either id or selector required." },
            selector: { type: "string", description: "CSS selector. Either id or selector required." },
            allowNonPasswordField: { type: "boolean", description: "Allow password into non-password input (custom widgets). Default: false" },
          },
          required: ["name"],
        },
      },
      {
        name: "listCredentials",
        description: "List credentials saved by the user in the ChromeTools extension: name, login, allowed sites. Passwords are not included. If nothing fits, ask the user to add one in the extension popup (Passwords tab).",
        inputSchema: {
          type: "object",
          properties: {
            currentPageOnly: { type: "boolean", description: "Only credentials allowed on the current page (default: false)" },
          },
        },
      },
      {
        name: "getComputedCss",
        description: "Get computed CSS styles for element. For layout debugging and responsive design.",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            selectors: { type: "array", items: { type: "string" }, description: "Batch: many selectors, table output" },
            all: { type: "boolean", description: "Batch: all matches of each selector (max 100)" },
            selector: { type: "string", description: "CSS selector (default: body)" },
            category: {
              type: "string",
              enum: ["all", "layout", "typography", "colors", "visual"],
              description: "Filter: 'layout', 'typography', 'colors', 'visual', 'all' (default)"
            },
            properties: {
              type: "array",
              items: { type: "string" },
              description: "Specific properties. Overrides category."
            },
            includeDefaults: {
              type: "boolean",
              description: "Include defaults (default: false)"
            },
          },
        },
      },
      {
        name: "getBoxModel",
        description: "Get element box model: dimensions, positioning, margins, padding, borders.",
        inputSchema: {
          type: "object",
          properties: {
            selector: { type: "string", description: "CSS selector" },
          },
          required: ["selector"],
        },
      },
      {
        name: "screenshot",
        description: "Capture element image (5-10k tokens), or full viewport when no id/selector is given. Use analyzePage for form data/validation (8-10k tokens).",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            id: { type: "string", description: "APOM element ID. Mutually exclusive with selector. Omit both for viewport screenshot." },
            selector: { type: "string", description: "CSS selector. Mutually exclusive with id. Omit both for viewport screenshot." },
            padding: { type: "number", description: "Padding px (default: 0). Ignored for viewport." },
            maxWidth: { type: "number", description: "Max width px (default: 1024, null=original)" },
            maxHeight: { type: "number", description: "Max height px (default: 8000, null=original)" },
            quality: { type: "number", minimum: 1, maximum: 100, description: "JPEG quality (default: 40)" },
            format: { type: "string", enum: ["png", "jpeg", "auto"], description: "Format (default: jpeg)" },
          },
        },
      },
      {
        name: "saveScreenshot",
        description: "Save screenshot of an element or the viewport to file without returning in context. Auto-scales and compresses. For pixel checks use maxWidth: null, maxHeight: null, format: 'png'.",
        inputSchema: {
          type: "object",
          properties: {
            clip: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, width: { type: "number" }, height: { type: "number" } }, description: "Area in CSS px relative to the viewport" },
            hideSelectors: { type: "array", items: { type: "string" }, description: "Hide elements for the shot (chat widget etc.)" },
            selector: { type: "string", description: "CSS selector (or viewport: true)" },
            viewport: { type: "boolean", description: "Capture exactly innerWidth x innerHeight" },
            excludeScrollbar: { type: "boolean", description: "With viewport: capture without scrollbars (clientWidth x clientHeight)" },
            scale: { type: "string", enum: ["device", "css"], description: "device (default): px x DPR; css: 1 px = 1 CSS px" },
            filePath: { type: "string", description: "Save path (extension auto-adjusted)" },
            padding: { type: "number", description: "Padding px (default: 0)" },
            maxWidth: { type: "number", description: "Max width px (default: 1024, null=original)" },
            maxHeight: { type: "number", description: "Max height px (default: 8000, null=original)" },
            quality: { type: "number", minimum: 1, maximum: 100, description: "JPEG quality (default: 80)" },
            format: { type: "string", enum: ["png", "jpeg", "auto"], description: "Format (default: auto)" },
          },
          required: ["filePath"],
        },
      },
      {
        name: "scrollTo",
        description: "Scroll to element. For lazy loading and visibility testing.",
        inputSchema: {
          type: "object",
          properties: {
            selector: { type: "string", description: "CSS selector" },
            behavior: { type: "string", enum: ["auto", "smooth"], description: "Behavior (default: auto)" },
          },
          required: ["selector"],
        },
      },
      {
        name: "waitForElement",
        description: "Wait for element to appear. For dynamic content and lazy-loaded elements.",
        inputSchema: {
          type: "object",
          properties: {
            selector: { type: "string", description: "CSS selector" },
            timeout: { type: "number", description: "Max wait ms (default: 5000)" },
            visible: { type: "boolean", description: "Wait for visible (default: true)" },
          },
          required: ["selector"],
        },
      },
      {
        name: "executeScript",
        description: "⚠️ LAST RESORT tool - use ONLY when ALL specialized tools failed. NEVER use for: clicking (use click), typing (use type), scrolling (use scrollTo), reading page elements (use analyzePage), finding elements (use findElementsByText), fetching API data (use listNetworkRequests + getNetworkRequest). May break React/Vue/Angular synthetic events. ALWAYS try specialized tools first.",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            script: { type: "string", description: "JavaScript code" },
            waitAfter: { type: "number", description: "Wait ms (default: 500)" },
            screenshot: { type: "boolean", description: "Screenshot (default: false)" },
            timeout: { type: "number", description: "Max wait ms (default: 30000)" },
          },
          required: ["script"],
        },
      },
      {
        name: "getConsoleLogs",
        description: "Get browser console messages. For debugging JS errors and tracking behavior.",
        inputSchema: {
          type: "object",
          properties: {
            types: { type: "array", items: { type: "string", enum: ["log", "warn", "error", "info", "debug", "verbose", "warning"] }, description: "Filter types (default: all)" },
            clear: { type: "boolean", description: "Clear after read (default: false)" },
          },
        },
      },
      {
        name: "listNetworkRequests",
        description: "List network requests (method, URL, status). Use getNetworkRequest for details. Supports pagination.",
        inputSchema: {
          type: "object",
          properties: {
            types: { type: "array", items: { type: "string", enum: ["Document", "Stylesheet", "Image", "Media", "Font", "Script", "XHR", "Fetch", "WebSocket", "Other"] }, description: "Filter types (default: Fetch, XHR)" },
            status: { type: "string", enum: ["pending", "completed", "failed", "all"], description: "Filter status (default: all)" },
            limit: { type: "number", description: "Max requests (default: 50)" },
            offset: { type: "number", description: "Skip requests (default: 0)" },
            clear: { type: "boolean", description: "Clear after read (default: false)" },
          },
        },
      },
      {
        name: "getNetworkRequest",
        description: "Get network request details (headers, payload, response). Use requestId from listNetworkRequests.",
        inputSchema: {
          type: "object",
          properties: {
            requestId: { type: "string", description: "Request ID" },
          },
          required: ["requestId"],
        },
      },
      {
        name: "filterNetworkRequests",
        description: "Filter network requests by URL pattern. Returns matching requests with full details.",
        inputSchema: {
          type: "object",
          properties: {
            urlPattern: { type: "string", description: "URL pattern (regex or partial)" },
            types: { type: "array", items: { type: "string", enum: ["Document", "Stylesheet", "Image", "Media", "Font", "Script", "XHR", "Fetch", "WebSocket", "Other"] }, description: "Filter types (default: Fetch, XHR)" },
            clear: { type: "boolean", description: "Clear after read (default: false)" },
          },
          required: ["urlPattern"],
        },
      },
      {
        name: "hover",
        description: "Hover over element by APOM ID or CSS selector. For hover effects, tooltips, :hover states.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "APOM element ID from analyzePage. Either id or selector required." },
            selector: { type: "string", description: "CSS selector. Either id or selector required." },
          },
        },
      },
      {
        name: "pressKey",
        description: "Press keyboard key on focused element or page. For form submission (Enter), closing dialogs (Escape), navigation (Tab, Arrow keys), shortcuts (Ctrl+A).",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "APOM element ID to focus before pressing. Optional." },
            selector: { type: "string", description: "CSS selector to focus before pressing. Optional." },
            key: { type: "string", description: "Key to press: 'Enter', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Backspace', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Space'" },
            modifiers: {
              type: "array",
              items: { type: "string", enum: ["Control", "Shift", "Alt", "Meta"] },
              description: "Modifier keys to hold while pressing (e.g., ['Control'] for Ctrl+key)"
            },
          },
          required: ["key"],
        },
      },
      {
        name: "selectOption",
        description: "Select dropdown option by APOM ID or CSS selector. Specify value, text, or index.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "APOM element ID from analyzePage for select element. Either id or selector required." },
            selector: { type: "string", description: "CSS selector for select element. Either id or selector required." },
            value: { type: "string", description: "Option value attribute (priority 1)" },
            text: { type: "string", description: "Option text content (priority 2)" },
            index: { type: "number", description: "Option index, 0-based (priority 3)" },
            observeDom: { type: "boolean", description: "Watch DOM during the action, append '** DOM EVENTS **' (toasts/inline errors that appeared or vanished, ms from start). Default: false." },
            observeMs: { type: "number", description: "Observation window ms from action start (default: 3000, max: 10000)" },
          },
        },
      },
      {
        name: "executeModelAction",
        description: `Universal tool to execute any model-specific action on element.

This tool works with element models (Strategy Pattern) and can execute any action defined by the model.
Use analyzePage() first to see element's model and available actions in the 'models' map.

Models: TxtInp (text input), Sel (select), Btn (button), Chk (checkbox), Radio (radio), TxtArea (textarea), Link (link), Range (range), DatePicker (custom date picker), DateInp (HTML5 date), FileInp (file), ColorInp (color).

Examples:
- executeModelAction({id: "input_20", action: "type", params: {text: "hello"}})
- executeModelAction({id: "select_5", action: "selectOption", params: {value: "US"}})
- executeModelAction({id: "datepicker_3", action: "SetDate", params: {date: "2024-03-15"}})
- executeModelAction({id: "checkbox_7", action: "check"})`,
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "Element APOM ID (e.g., 'input_20') from analyzePage. Either id or selector required." },
            selector: { type: "string", description: "CSS selector (alternative to id). Either id or selector required." },
            action: { type: "string", description: "Action name to execute (e.g., 'type', 'click', 'SetDate'). See element's model in analyzePage 'models' map for available actions." },
            params: { type: "object", description: "Action parameters (depends on action). Examples: {text: 'hello'} for type, {date: '2024-03-15'} for SetDate, {value: 'US'} for selectOption" },
          },
          required: ["action"],
        },
      },
      {
        name: "drag",
        description: "Drag element in any direction. For maps, charts, SVG, canvas, sliders. Use mode='synthetic' for JS libraries (frappe-gantt, jQuery UI). Use scrollHorizontal for scrollbars.",
        inputSchema: {
          type: "object",
          properties: {
            selector: { type: "string", description: "CSS selector for element to drag" },
            direction: { type: "string", enum: ["up", "down", "left", "right", "up-left", "up-right", "down-left", "down-right"], description: "Drag direction" },
            distance: { type: "number", description: "Distance in pixels (default: 100)" },
            duration: { type: "number", description: "Drag duration in ms (default: 500)" },
            mode: { type: "string", enum: ["native", "synthetic"], description: "Drag mode: 'native' (default, faster) or 'synthetic' (better for JS libraries)" },
          },
          required: ["selector", "direction"],
        },
      },
      {
        name: "scrollHorizontal",
        description: "Scroll element horizontally by pixels or to end. For tables, carousels, scrollable containers.",
        inputSchema: {
          type: "object",
          properties: {
            selector: { type: "string", description: "CSS selector for element to scroll" },
            direction: { type: "string", enum: ["left", "right"], description: "Scroll direction" },
            amount: { description: "Pixels to scroll or 'full' for end" },
            behavior: { type: "string", enum: ["auto", "smooth"], description: "Scroll behavior (default: auto)" },
          },
          required: ["selector", "direction", "amount"],
        },
      },
      {
        name: "setStyles",
        description: "Apply inline CSS to element. For live editing and prototyping.",
        inputSchema: {
          type: "object",
          properties: {
            selector: { type: "string", description: "CSS selector" },
            styles: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string", description: "Property name" },
                  value: { type: "string", description: "Property value" },
                },
                required: ["name", "value"],
              },
              description: "CSS property name-value pairs",
            },
          },
          required: ["selector", "styles"],
        },
      },
      {
        name: "setViewport",
        description: "Change viewport dimensions. Test responsive layouts across screen sizes.",
        inputSchema: {
          type: "object",
          properties: {
            matchFigmaFrame: { type: "object", properties: { fileKey: { type: "string" }, nodeId: { type: "string" }, figmaSpecPath: { type: "string" } }, description: "Use the size of this Figma frame as width/height" },
            width: { type: "number", minimum: 320, maximum: 4000, description: "Width px" },
            height: { type: "number", minimum: 200, maximum: 3000, description: "Height px" },
            deviceScaleFactor: { type: "number", minimum: 0.5, maximum: 3, description: "Pixel ratio (default: 1)" },
          },
          required: [],
        },
      },
      {
        name: "getViewport",
        description: "Get viewport size and pixel ratio. For responsive design testing.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "navigateTo",
        description: "Navigate to new URL. Reuses browser instance.",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "URL to navigate to" },
            waitUntil: { type: "string", enum: ["load", "domcontentloaded", "networkidle0", "networkidle2"], description: "Wait event (default: networkidle2)" },
          },
          required: ["url"],
        },
      },
      {
        name: "listFrames",
        description: "List all frames (main + iframes) on the current page with url/name/isMain, plus the currently active frame. Use to discover cross-origin iframes (e.g. app.example.com), then switchFrame into one.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "switchFrame",
        description: "Set the active frame so click/type/hover/analyzePage/find/executeScript/waitForElement run INSIDE it — required to automate cross-origin iframes (resolved via CDP, bypassing Same-Origin Policy). Call with no args to reset to the main frame. Auto-resets on navigateTo.",
        inputSchema: {
          type: "object",
          properties: {
            frameUrl: { type: "string", description: "Substring matched against each frame's URL (e.g. 'app.example.com'). Mutually exclusive with frameSelector." },
            frameSelector: { type: "string", description: "CSS selector of the <iframe> element; its content frame becomes active. Mutually exclusive with frameUrl." },
          },
        },
      },
      {
        name: "watchDom",
        description: "Log DOM changes on the current tab over time: text that appeared or disappeared (toasts, validation messages, banners) with ms timestamps, even if gone by the time you read. Use when feedback is not tied to a single click (timer, network reply, Enter key): start, do actions, then read/stop. For a single click prefer click({observeDom: true}).",
        inputSchema: {
          type: "object",
          properties: {
            action: { type: "string", enum: ["start", "read", "stop"], description: "start: install observer; read: log so far (keeps watching); stop: log + remove observer" },
            filter: { type: "string", description: "Only events whose text contains this substring (case-insensitive), or /regex/" },
            since: { type: "string", enum: ["start", "last"], description: "read/stop: 'start' (default) all events, 'last' only after previous read" },
            frame: { type: "string", enum: ["all", "active", "top"], description: "start: frames to watch (default: all = active frame + top page)" },
          },
          required: ["action"],
        },
      },
      {
        name: "getFigmaFrame",
        description: "Export Figma frame as PNG. Cached on disk: repeated calls make no API request.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key" },
            nodeId: { type: "string", description: "Frame/component ID" },
            nodeIds: { type: "array", items: { type: "string" }, description: "Several nodes, one /images request (instead of nodeId)" },
            outputDir: { type: "string", description: "Save renders as files here instead of inline images" },
            scale: { type: "number", minimum: 0.1, maximum: 4, description: "Scale (default: 2)" },
            format: { type: "string", enum: ["png", "jpg", "svg"], description: "Format (default: png)" },
          },
          required: ["fileKey"],
        },
      },
      {
        name: "compareFigmaToElement",
        description: "Compare Figma design with browser element. Pixel-perfect validation. Images are aligned top-left without scaling (size mismatch counts as difference); returns figma, page, overlay and diff images. Figma render is cached; figmaImagePath works without the API.",
        inputSchema: {
          type: "object",
          properties: {
            hideSelectors: { type: "array", items: { type: "string" }, description: "Hide page elements for the shot (chat widget etc.)" },
            cropToBounds: { type: "boolean", description: "Cut render to frame box (stroke/shadow); default on with cached tree, true fetches tree, false off" },
            figmaImagePath: { type: "string", description: "Local PNG instead of Figma API (fileKey/nodeId not needed)" },
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key" },
            nodeId: { type: "string", description: "Frame/component ID" },
            selector: { type: "string", description: "CSS selector" },
            threshold: { type: "number", minimum: 0, maximum: 1, description: "Diff threshold (default: 0.05)" },
            figmaScale: { type: "number", minimum: 0.1, maximum: 4, description: "Scale (default: page devicePixelRatio)" },
            outputDir: { type: "string", description: "Save figma.png, page.png, diff.png, overlay.png here (absolute path)" },
            nodeIds: { type: "array", items: { type: "string" }, description: "Batch: node IDs paired with selectors" },
            selectors: { type: "array", items: { type: "string" }, description: "Batch: selectors paired with nodeIds" },
            figmaChildNodeId: { type: "string", description: "Crop the render of nodeId to this child (keeps parent background)" },
            figmaCrop: { type: "object", properties: { x: { type: "number" }, y: { type: "number" }, width: { type: "number" }, height: { type: "number" } }, description: "Crop render to rect (Figma px relative to node)" },
            anchor: { type: "object", properties: { figmaNodeId: { type: "string" }, selector: { type: "string" } }, description: "Align so this Figma node and page element coincide; only overlap compared" },
            ignore: { type: "array", items: { type: "object", properties: { selector: { type: "string" }, x: { type: "number" }, y: { type: "number" }, width: { type: "number" }, height: { type: "number" } } }, description: "Masked areas: selectors or rects (CSS px relative to element)" },
            scaleToFit: { type: "boolean", description: "Resize Figma image to element width" },
            figmaSpecPath: { type: "string", description: "Saved node JSON: /nodes response {nodes:{id:{document}}}, {document} or a node; nodeId may be inside" },
          },
          required: [],
        },
      },
      {
        name: "getFigmaSpecs",
        description: "Extract design specs from Figma: colors, fonts, dimensions, spacing. Cached; child nodes are read from a cached parent tree; figmaSpecPath works without the API.",
        inputSchema: {
          type: "object",
          properties: {
            figmaSpecPath: { type: "string", description: "Saved node JSON: /nodes response {nodes:{id:{document}}}, {document} or a node; nodeId may be inside" },
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key" },
            nodeId: { type: "string", description: "Frame/component ID" },
          },
          required: [],
        },
      },
      {
        name: "compareFigmaSpecs",
        description: "Compare specs, not pixels: matches Figma text nodes (by text) and blocks (by position or explicit pairs) with page elements and lists differences: font-family (with rendered font / fallback), font-size, font-weight, line-height, letter-spacing, color, height, width, padding, gap, border-radius, background, border. Figma px = CSS px.",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            ignoreTexts: { type: "array", items: { type: "string" }, description: "Regexps of texts not compared (table data)" },
            ignoreSelectors: { type: "array", items: { type: "string" }, description: "Page subtrees not compared" },
            ignoreFigmaNodes: { type: "array", items: { type: "string" }, description: "Figma subtrees not compared" },
            maxPairDistancePx: { type: "number", description: "Max distance for repeated texts / prefix / role matches (default: 150)" },
            anchor: { type: "object", properties: { figmaNodeId: { type: "string" }, selector: { type: "string" } }, description: "Common anchor: positions compared as offsets from it" },
            tolerancePositionPx: { type: "number", description: "Position tolerance with anchor (default: 2)" },
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key" },
            nodeId: { type: "string", description: "Figma node (frame/section)" },
            figmaSpecPath: { type: "string", description: "Saved node JSON: /nodes response {nodes:{id:{document}}}, {document} or a node; nodeId may be inside" },
            selector: { type: "string", description: "Page element implementing the node" },
            match: { type: "string", enum: ["auto", "text", "order", "static"], description: "auto (text + nearest), static (skip numbers/dates), order" },
            pairs: { type: "array", items: { type: "object", properties: { figmaNodeId: { type: "string" }, selector: { type: "string" } } }, description: "Explicit block pairs" },
            properties: { type: "array", items: { type: "string" }, description: "Properties to compare (default: all; text-transform and position included, position needs anchor)" },
            tolerancePx: { type: "number", description: "Size tolerance px (default: 0.5)" },
            colorTolerance: { type: "number", description: "Color tolerance per channel (default: 2)" },
            maxRows: { type: "number", description: "Max rows (default: 80)" },
            onlyDiffs: { type: "boolean", description: "Only rows with differences (default: true)" },
          },
          required: ["selector"],
        },
      },
      {
        name: "getFontReport",
        description: "Which fonts are actually rendered: per declared font-family/weight the font Chrome used (web font, system font, or FALLBACK when the web font did not load / lacks the weight), plus document.fonts load status.",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            selector: { type: "string", description: "Root element (default: body)" },
            maxElements: { type: "number", description: "Max text elements (default: 300)" },
          },
        },
      },
      {
        name: "getFigmaNodeTree",
        description: "Figma node tree with styles, compact: boxes relative to the node, auto-layout padding/gap, radius, fill, stroke, effects, text font/size/weight/line-height/color. Cached; several nodes in one request.",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key" },
            nodeId: { type: "string", description: "Node ID" },
            nodeIds: { type: "array", items: { type: "string" }, description: "Several nodes" },
            figmaSpecPath: { type: "string", description: "Saved node JSON: /nodes response {nodes:{id:{document}}}, {document} or a node; nodeId may be inside" },
            depth: { type: "number", description: "Depth (default: 6)" },
            includeHidden: { type: "boolean", description: "Include hidden nodes" },
            textOnly: { type: "boolean", description: "Only TEXT nodes, flat" },
          },
        },
      },
      {
        name: "prefetchFigma",
        description: "Cache Figma node trees and renders in one go: one /nodes and one /images request for all nodes. After it compareFigmaToElement, getFigmaFrame, getFigmaSpecs work offline. Use before checking many states (rate limit of View/Collab seats is very low).",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached" },
            fileKey: { type: "string", description: "File key or Figma URL" },
            nodeIds: { type: "array", items: { type: "string" }, description: "Node IDs" },
            scales: { type: "array", items: { type: "number" }, description: "Render scales (default: [2])" },
            format: { type: "string", enum: ["png", "jpg", "svg"], description: "Format (default: png)" },
            tree: { type: "boolean", description: "Also cache node trees (default: true)" },
          },
          required: ["fileKey", "nodeIds"],
        },
      },
      {
        name: "importFigmaCache",
        description: "Put a Figma tree downloaded earlier into the cache (when the API is rate-limited): /nodes response, file response or node JSON. Nested nodes are then available by nodeId with offline: true.",
        inputSchema: {
          type: "object",
          properties: {
            fileKey: { type: "string", description: "File key or URL" },
            path: { type: "string", description: "JSON file path" },
          },
          required: ["fileKey", "path"],
        },
      },
      {
        name: "importFigmaRender",
        description: "Put a saved Figma render (PNG/JPG/SVG) into the cache for nodeId + scale, so compareFigmaToElement / getFigmaFrame work offline.",
        inputSchema: {
          type: "object",
          properties: {
            fileKey: { type: "string", description: "File key or URL" },
            nodeId: { type: "string", description: "Node ID" },
            path: { type: "string", description: "Image file path" },
            scale: { type: "number", description: "Image scale (default: 1)" },
            format: { type: "string", enum: ["png", "jpg", "svg"], description: "Default: from extension" },
          },
          required: ["fileKey", "nodeId", "path"],
        },
      },
      {
        name: "figmaCacheStatus",
        description: "Show the Figma disk cache: files, versions, cached trees and renders, size, active rate-limit block.",
        inputSchema: {
          type: "object",
          properties: {
            fileKey: { type: "string", description: "Only this file" },
          },
        },
      },
      {
        name: "figmaCacheClear",
        description: "Clear the Figma disk cache: all, one file, some nodes or one kind of entry.",
        inputSchema: {
          type: "object",
          properties: {
            fileKey: { type: "string", description: "Only this file" },
            nodeIds: { type: "array", items: { type: "string" }, description: "Only these nodes" },
            kind: { type: "string", enum: ["images", "nodes", "file", "rate-limit"], description: "Only this kind; rate-limit forgets a stored 429 block" },
          },
        },
      },
      {
        name: "parseFigmaUrl",
        description: "Parse Figma URL to extract fileKey and nodeId.",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Figma URL or fileKey" },
          },
          required: ["url"],
        },
      },
      {
        name: "listFigmaPages",
        description: "Get file structure: all pages and frames. Use first to discover file contents.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key or URL" },
          },
          required: ["fileKey"],
        },
      },
      {
        name: "searchFigmaFrames",
        description: "Search frames/components by name. Case-insensitive across all pages.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key or URL" },
            searchQuery: { type: "string", description: "Search query" },
          },
          required: ["fileKey", "searchQuery"],
        },
      },
      {
        name: "getFigmaComponents",
        description: "Get all components from file (Design System). For extracting design system.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key or URL" },
          },
          required: ["fileKey"],
        },
      },
      {
        name: "getFigmaStyles",
        description: "Get all styles: color, text, effect, grid. For extracting design tokens.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key or URL" },
          },
          required: ["fileKey"],
        },
      },
      {
        name: "getFigmaColorPalette",
        description: "Extract color palette. Returns unique colors with hex, rgba, usage count.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key or URL" },
          },
          required: ["fileKey"],
        },
      },
      {
        name: "convertFigmaToCode",
        description: "Convert Figma design to React/Tailwind code. Fetches node structure and rendered image, returns simplified design data with AI instructions for generating clean, semantic code. Focuses on React components with Tailwind CSS styling.",
        inputSchema: {
          type: "object",
          properties: {
            figmaToken: { type: "string", description: "Omit: server reads FIGMA_TOKEN / FIGMA_TOKEN_FILE. Pass only to override" },
            refresh: { type: "boolean", description: "Fetch again even if cached (cache lives until refresh/clear)" },
            offline: { type: "boolean", description: "Use only the cache, never call the API" },
            fileKey: { type: "string", description: "File key" },
            nodeId: { type: "string", description: "Frame/component ID (formats: '123:456' or '123-456')" },
            framework: { type: "string", enum: ["react", "react-typescript", "html"], description: "Target framework (default: react)" },
            includeComments: { type: "boolean", description: "Include comments (default: true)" },
          },
          required: ["fileKey", "nodeId"],
        },
      },
      {
        name: "smartFindElement",
        description: "Find elements with natural language. Returns ranked candidates. Prefer analyzePage for better performance.",
        inputSchema: {
          type: "object",
          properties: {
            description: { type: "string", description: "Natural language description" },
            maxResults: { type: "number", minimum: 1, maximum: 20, description: "Max candidates (default: 5)" },
            minConfidence: { type: "number", minimum: 0, maximum: 1, description: "Confidence threshold (default: 0.6) for auto-executing `action`. Below it (or too close to runner-up), action is skipped and candidates returned with 'actionSkipped'. Prevents auto-clicking the wrong control." },
            action: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["click", "type", "scrollTo", "screenshot", "hover", "setStyles"], description: "Action type" },
                text: { type: "string", description: "Text for 'type'" },
                styles: { type: "array", items: { type: "object", properties: { name: { type: "string" }, value: { type: "string" } } }, description: "Styles for 'setStyles'" },
                screenshot: { type: "boolean", description: "Screenshot (default: false)" },
                waitAfter: { type: "number", description: "Wait ms" },
                observeDom: { type: "boolean", description: "Watch DOM during the action, append '** DOM EVENTS **' (toasts/inline errors that appeared or vanished, ms from start). Default: false." },
                observeMs: { type: "number", description: "Observation window ms from action start (default: 3000, max: 10000)" },
              },
              required: ["type"],
              description: "Optional action on element",
            },
          },
          required: ["description"],
        },
      },
      {
        name: "analyzePage",
        description: "PRIMARY tool for reading page state. Returns APOM tree: {tree, metadata, groups}. Compact format (default): containers as \"tag_id\":[children] keys, interactive elements as {id, tag, type, position, metadata} without selectors. Use element IDs (e.g., button_45, input_20) with click/type tools. Selectors registered internally for resolution. Use refresh:true after clicks. Efficient: 8-10k tokens vs screenshot 15-25k. Legend: clickTarget format is \"tag:id\" (e.g., \"kp-chats-list-item:container_58\") - use the id part for clicking. No clickTarget = element handles its own click.",
        inputSchema: {
          type: "object",
          properties: {
            outputFile: { type: "string", description: "Write result to this file (absolute path), response has only path and size" },
            refresh: { type: "boolean", description: "Refresh cache (default: false)" },
            includeAll: { type: "boolean", description: "Include all elements with selectors - full debug format (default: false for compact format)" },
            useLegacyFormat: { type: "boolean", description: "Return legacy format instead of APOM (default: false - APOM is now default)" },
            registerElements: { type: "boolean", description: "Auto-register elements in selector resolver (default: true)" },
            groupBy: { type: "string", description: "Group elements: 'type' or 'flat' (default: 'type')", enum: ["type", "flat"] },
            viewportOnly: { type: "boolean", description: "Only analyze elements in current viewport (default: false). Reduces output for long pages." },
            diff: { type: "boolean", description: "Return only changes since last analysis: {added, removed, changed} (default: false)." },
            includePortals: { type: "boolean", description: "Include React Portal contents — menus, tooltips, popovers outside main root (default: true). Without this, dropdown items are invisible." },
            portalSelectors: { type: "array", items: { type: "string" }, description: "Custom portal root CSS selectors. Default: ['#modal-root', '#menu-popup-root', '#tooltip-root', '#popover-root', '[data-portal]']." },
          },
        },
      },
      {
        name: "getElementDetails",
        description: "Get detailed information about element by its APOM ID. Returns full element details including bounds, CSS selector, position, attributes, and computed styles. Can also analyze children elements tree structure. Use this when analyzePage output was simplified and you need complete information about specific element or analyze specific sections in detail.",
        inputSchema: {
          type: "object",
          properties: {
            id: { type: "string", description: "APOM element ID (e.g., 'input_20', 'button_45') from analyzePage result" },
            analyzeChildren: { type: "boolean", description: "Analyze children elements tree structure (default: false)" },
            includeAll: { type: "boolean", description: "When analyzing children, include all elements, not just interactive ones (default: false)" },
            refresh: { type: "boolean", description: "Force refresh of cached analysis (default: false)" },
          },
          required: ["id"],
        },
      },
      {
        name: "findElementsByText",
        description: "Find elements by visible text content and get their selectors. Use this INSTEAD of executeScript when you need to find elements. Returns working selectors that can be used with click/type tools. Can optionally perform actions directly.",
        inputSchema: {
          type: "object",
          properties: {
            text: { type: "string", description: "Search text" },
            exact: { type: "boolean", description: "Exact match (default: false)" },
            caseSensitive: { type: "boolean", description: "Case sensitive (default: false)" },
            action: {
              type: "object",
              properties: {
                type: { type: "string", enum: ["click", "type", "scrollTo", "screenshot", "hover", "setStyles"], description: "Action type" },
                text: { type: "string", description: "Text for 'type'" },
                styles: { type: "array", items: { type: "object", properties: { name: { type: "string" }, value: { type: "string" } } }, description: "Styles for 'setStyles'" },
                screenshot: { type: "boolean", description: "Screenshot (default: false)" },
                waitAfter: { type: "number", description: "Wait ms" },
              },
              required: ["type"],
              description: "Optional action on first match",
            },
          },
          required: ["text"],
        },
      },
      {
        name: "selectFromGroup",
        description: "Select option(s) from radio or checkbox group by name attribute. For radio groups: selects one option. For checkbox groups: supports multi-select with modes (set/add/remove/toggle). Use 'name' to identify the group, and 'value'/'text' to select by value or label. See groups in analyzePage output for available options.",
        inputSchema: {
          type: "object",
          properties: {
            name: { type: "string", description: "Name attribute of the radio/checkbox group (e.g., 'size', 'topping')" },
            value: { type: "string", description: "Single value to select (for radio or single checkbox)" },
            values: { type: "array", items: { type: "string" }, description: "Multiple values to select (for checkbox group)" },
            text: { type: "string", description: "Label text to match (alternative to value)" },
            texts: { type: "array", items: { type: "string" }, description: "Multiple label texts to match (for checkbox group)" },
            mode: { type: "string", enum: ["set", "add", "remove", "toggle"], description: "For checkboxes: 'set' (replace all), 'add', 'remove', 'toggle' (default: 'set')" },
            by: { type: "string", enum: ["value", "text", "auto"], description: "Match by value, label text, or auto-detect (default: 'auto')" },
          },
          required: ["name"],
        },
      },
      {
        name: "enableRecorder",
        description: "Check ChromeTools Extension connection for scenario recording. Use Chrome Extension popup (CT icon) for recording.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "startRecording",
        description: "Start recording user actions. Follows active tab automatically. Use stopRecording to finish.",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Scenario name (optional, can be set later when saving)",
            },
            description: {
              type: "string",
              description: "Scenario description (optional)",
            },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "Tags for organizing scenarios (optional)",
            },
          },
        },
      },
      {
        name: "stopRecording",
        description: "Stop recording and return recorded actions. Does not save the scenario - use this to review actions before saving with saveScenario.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "getRecorderState",
        description: "Get current recorder state: isRecording, isPaused, action count, current tab",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "saveScenario",
        description: "Save recorded actions as a scenario. Call this after stopRecording to persist the scenario to disk.",
        inputSchema: {
          type: "object",
          properties: {
            name: {
              type: "string",
              description: "Scenario name",
            },
            description: {
              type: "string",
              description: "Scenario description (optional)",
            },
            tags: {
              type: "array",
              items: { type: "string" },
              description: "Tags for organizing scenarios (optional)",
            },
            actions: {
              type: "array",
              description: "Array of recorded actions (from stopRecording)",
            },
            secrets: {
              type: "object",
              description: "Secrets object (from stopRecording)",
            },
          },
          required: ["name", "actions"],
        },
      },
      {
        name: "executeScenario",
        description: "Execute scenario by name with dependency resolution. Use projectId to disambiguate duplicate names.",
        inputSchema: {
          type: "object",
          properties: {
            name: { type: "string", description: "Scenario name" },
            projectId: { type: "string", description: "Optional: Project ID (domain) to disambiguate scenarios with same name. Examples: 'google', 'localhost-3000'" },
            parameters: { type: "object", description: "Execution parameters" },
            executeDependencies: { type: "boolean", description: "Execute dependencies (default: true)" },
          },
          required: ["name"],
        },
      },
      {
        name: "listScenarios",
        description: "List all scenarios with metadata.",
        inputSchema: {
          type: "object",
          properties: {
            allProjects: { type: "boolean", description: "List scenarios from all projects (default: false, shows only current project)" },
          },
        },
      },
      {
        name: "searchScenarios",
        description: "Search scenarios by text or tags.",
        inputSchema: {
          type: "object",
          properties: {
            text: { type: "string", description: "Search text" },
            tags: { type: "array", items: { type: "string" }, description: "Filter tags" },
            allProjects: { type: "boolean", description: "Search in all projects (default: false, searches only current project)" },
          },
        },
      },
      {
        name: "getScenarioInfo",
        description: "Get scenario details: actions, parameters, dependencies.",
        inputSchema: {
          type: "object",
          properties: {
            name: { type: "string", description: "Scenario name" },
            includeSecrets: { type: "boolean", description: "Include secrets (default: false)" },
          },
          required: ["name"],
        },
      },
      {
        name: "deleteScenario",
        description: "Delete scenario and secrets.",
        inputSchema: {
          type: "object",
          properties: {
            name: { type: "string", description: "Scenario name" },
          },
          required: ["name"],
        },
      },
      {
        name: "exportScenarioAsCode",
        description: "Export scenario as test code for NEW file. Supports Page Object integration: 'generate-integrated' generates POM + test using it, 'use-existing' generates test using existing POM file. Use appendScenarioToFile for existing files.",
        inputSchema: {
          type: "object",
          properties: {
            scenarioName: {
              type: "string",
              description: "Name of scenario to export"
            },
            language: {
              type: "string",
              enum: ["playwright-typescript", "playwright-python", "selenium-python", "selenium-java"],
              description: "Target test framework and language"
            },
            cleanSelectors: {
              type: "boolean",
              description: "Remove unstable CSS classes (default: true)"
            },
            includeComments: {
              type: "boolean",
              description: "Include descriptive comments (default: true)"
            },
            generatePageObject: {
              type: "boolean",
              description: "Also generate Page Object class for the page (default: false). Legacy - use pageObjectMode instead."
            },
            pageObjectClassName: {
              type: "string",
              description: "Page Object class name (optional, auto-generated if not provided)"
            },
            pageObjectMode: {
              type: "string",
              enum: ["none", "generate", "generate-integrated", "use-existing"],
              description: "POM integration: 'none' (default), 'generate' (separate POM), 'generate-integrated' (POM + test using it), 'use-existing' (test uses existing POM file)"
            },
            pageObjectFile: {
              type: "string",
              description: "Path to existing POM file (required for 'use-existing' mode)"
            },
          },
          required: ["scenarioName", "language"],
        },
      },
      {
        name: "appendScenarioToFile",
        description: "Append scenario as test code to EXISTING file. Supports Page Object integration: 'generate-integrated' generates POM + test using it, 'use-existing' generates test using existing POM file. Use exportScenarioAsCode for new files.",
        inputSchema: {
          type: "object",
          properties: {
            scenarioName: {
              type: "string",
              description: "Name of scenario to export"
            },
            language: {
              type: "string",
              enum: ["playwright-typescript", "playwright-python", "selenium-python", "selenium-java"],
              description: "Target test framework and language"
            },
            targetFile: {
              type: "string",
              description: "Path to existing test file to append to (REQUIRED)"
            },
            testName: {
              type: "string",
              description: "Override test name (default: from scenario name)"
            },
            insertPosition: {
              type: "string",
              enum: ["end", "before", "after"],
              description: "Where to insert test: 'end' (default - after all tests), 'before' (before reference test), or 'after' (after reference test)"
            },
            referenceTestName: {
              type: "string",
              description: "Reference test name for 'before'/'after' insertion. Required when insertPosition is 'before' or 'after'"
            },
            cleanSelectors: {
              type: "boolean",
              description: "Remove unstable CSS classes (default: true)"
            },
            includeComments: {
              type: "boolean",
              description: "Include descriptive comments (default: true)"
            },
            generatePageObject: {
              type: "boolean",
              description: "Also generate Page Object class for the page (default: false). Legacy - use pageObjectMode instead."
            },
            pageObjectMode: {
              type: "string",
              enum: ["none", "generate", "generate-integrated", "use-existing"],
              description: "POM integration: 'none' (default), 'generate' (separate POM), 'generate-integrated' (POM + test using it), 'use-existing' (test uses existing POM file)"
            },
            pageObjectFile: {
              type: "string",
              description: "Path to existing POM file (required for 'use-existing' mode)"
            },
            pageObjectClassName: {
              type: "string",
              description: "Page Object class name (optional, auto-generated if not provided)"
            },
          },
          required: ["scenarioName", "language", "targetFile"],
        },
      },
      {
        name: "generatePageObject",
        description: "Generate Page Object Model (POM) class from current page analysis. Analyzes page structure, extracts interactive elements (inputs, buttons, links), groups them by sections (header, nav, form, etc.), and generates framework-specific code. Supports Playwright (TypeScript/Python) and Selenium (Python/Java). Auto-generates smart element names and helper methods.",
        inputSchema: {
          type: "object",
          properties: {
            className: {
              type: "string",
              description: "Page Object class name (optional, auto-generated from page title/URL if not provided)"
            },
            framework: {
              type: "string",
              enum: ["playwright-typescript", "playwright-python", "selenium-python", "selenium-java"],
              description: "Target test framework (default: playwright-typescript)"
            },
            includeComments: {
              type: "boolean",
              description: "Include descriptive comments in generated code (default: true)"
            },
            groupElements: {
              type: "boolean",
              description: "Group elements by page sections (default: true)"
            },
          },
        },
      },
      {
        name: "resetBrowser",
        description: "Recover from a lost tab / detached frame without restarting the MCP server: forget tracked pages and the CDP connection (Chrome and its tabs stay open). Optional url opens a page right away.",
        inputSchema: {
          type: "object",
          properties: {
            url: { type: "string", description: "Open this URL after the reset" },
          },
        },
      },
      {
        name: "listTabs",
        description: "List all open browser tabs with their URLs, titles, and active status. Use this to see all tabs opened manually or via window.open/target='_blank'. Returns tab index for use with switchTab.",
        inputSchema: {
          type: "object",
          properties: {
            all: { type: "boolean", description: "Also list the user's own tabs (without titles). Default: only chrometools tabs" },
          },
        },
      },
      {
        name: "switchTab",
        description: "Switch active browser tab by index or URL pattern. After switch, all subsequent commands will target the new active tab. Use listTabs first to see available tabs.",
        inputSchema: {
          type: "object",
          properties: {
            tab: {
              oneOf: [
                { type: "number", minimum: 0, description: "Tab index (0-based)" },
                { type: "string", description: "URL pattern to match (partial match)" }
              ],
              description: "Tab identifier: index number or URL pattern to match"
            },
          },
          required: ["tab"],
        },
      },
      {
        name: "loadSwagger",
        description: "Load and parse OpenAPI/Swagger spec from URL or local file. Returns structured summary: endpoints, schemas, auth types, base URL. Supports both OpenAPI 2.0 (Swagger) and 3.x, JSON and YAML formats. Use this first to understand an API before generating models or client code.",
        inputSchema: {
          type: "object",
          properties: {
            source: { type: "string", description: "URL (http/https) or local file path to swagger.json / openapi.yaml" },
            format: { type: "string", enum: ["auto", "json", "yaml"], description: "Spec format. 'auto' (default) detects from extension/content" },
          },
          required: ["source"],
        },
      },
      {
        name: "generateApiModels",
        description: "Generate typed data models from OpenAPI/Swagger spec. Creates TypeScript interfaces/types or Python dataclasses/pydantic/TypedDict from API schemas. Handles $ref resolution, enums, allOf/oneOf, nested objects. Use after loadSwagger to generate model files.",
        inputSchema: {
          type: "object",
          properties: {
            source: { type: "string", description: "URL or file path to OpenAPI spec" },
            language: { type: "string", enum: ["typescript", "python"], description: "Target language for models" },
            format: { type: "string", enum: ["auto", "json", "yaml"], description: "Spec format (default: auto)" },
            style: { type: "string", enum: ["interface", "type"], description: "TypeScript only: 'interface' (default) or 'type' aliases" },
            pythonStyle: { type: "string", enum: ["dataclass", "pydantic", "typeddict"], description: "Python only: 'dataclass' (default), 'pydantic', or 'typeddict'" },
            includeEnums: { type: "boolean", description: "Generate enum types (default: true)" },
            includeValidation: { type: "boolean", description: "Include validation constraints as comments (default: false)" },
            schemas: { type: "array", items: { type: "string" }, description: "Generate only these schemas (default: all)" },
          },
          required: ["source", "language"],
        },
      },
];
