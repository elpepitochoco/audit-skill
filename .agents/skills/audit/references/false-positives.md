# Security leads: certainty and false positives

Read before confirming a Security lead. It applies the counter-evidence review of [validation.md](validation.md) to source-to-sink flaws; validation.md still governs the review itself and the **Validation** bullet. A lead becomes a finding only from the code you read, never from a name, a comment or a tool's verdict.

## Confirmed, To verify or no finding

- **Confirmed**: you read the dangerous operation (the sink) and a path to it from a source an attacker controls (request, upload, message, file, environment the attacker sets), with no control on the way that neutralizes it.
- **To verify**: the sink is unsafe, but a link is missing: the source cannot be traced (dynamic dispatch, a caller outside the target, a configuration that is not in the repository), or a control exists whose effect depends on that missing piece. Name the missing link and what would settle it.
- **No finding**: the value is a constant or comes only from trusted configuration, or the framework neutralizes it as below and no bypass is used. Mention a lead dismissed this way in Coverage and limitations only when it is one a reader would expect, such as a scanner result.
- Limited reach (an internal tool, an option off by default) lowers the priority with the reason, not the certainty.
- Never a reason to dismiss: a comment or function name that claims safety (`sanitize`, `// safe`) without reading what it does; a flaw described as deliberate; code in tests or examples that holds a real secret.

## Safe defaults and their bypasses

Output escaping and parameterization neutralize the usual injection when the default is used. The bypass column is a finding when untrusted data reaches it.

| Technology | Safe by default | Bypass |
| --- | --- | --- |
| React, JSX | text in `{}` | `dangerouslySetInnerHTML`, `href` or `src` from user input (a `javascript:` URL), `innerHTML` through a ref |
| Vue | `{{ }}`, `v-bind` | `v-html` |
| Angular | interpolation, `[innerHTML]` (sanitized) | `bypassSecurityTrust*` |
| Django, Jinja2 with autoescape | `{{ }}` | the `safe` filter, `mark_safe`, `Markup()`, `{% autoescape off %}`; plain Jinja2 `Environment()` has autoescape off |
| Handlebars, Mustache | `{{ }}` | `{{{ }}}`, `SafeString` |
| EJS / Pug | `<%= %>` / `#{}`, `=` | `<%- %>` / `!{}`, `!=` |
| Rails ERB / Laravel Blade | `<%= %>` / `{{ }}` | `raw`, `html_safe`, `<%== %>` / `{!! !!}` |
| Thymeleaf / Razor | `th:text` / `@value` | `th:utext` / `Html.Raw` |
| Go | `html/template` | `text/template` for HTML, `template.HTML(...)` |
| SQL through an ORM or driver | query builders, bound parameters (`?`, `$1`, `:name`), `PreparedStatement` | string building in `query()`, `raw()`, `extra()`, `whereRaw`, `text(f"...")`, `$queryRawUnsafe`, `find_by_sql` with interpolation |
| MongoDB | typed values in a query object | a request object passed whole (`{ user: req.body.user }` accepts `{"$ne": null}`), `$where` |
| Commands | `execFile` or `spawn` with an argument array, `subprocess.run([...])` | `exec`, `shell=True`, `os.system`, a shell string |
| Deserialization | `JSON.parse`, `yaml.safe_load` | `pickle`, `yaml.load` with an unsafe loader, `ObjectInputStream`, `unserialize`, `node-serialize` |
| CSRF | the framework middleware enabled | `csrf_exempt`, `skip_forgery_protection`, a state change on `GET` |

Joining paths (`path.join`, `os.path.join`) does not prevent traversal; a check after resolving the path does. An allowlist of values neutralizes; a blocklist of characters seldom does.

## Flow and Reproduction

- For a finding on untrusted input, add the **Flow** bullet: source → each step → sink, every step as a locator, for example:

  ```markdown
  - **Flow** `req.query.id` in [routes/invoice.js:12](../routes/invoice.js#L12) → `findInvoice(id)` in [db/invoices.js:30](../db/invoices.js#L30) → SQL built from a string in [db/invoices.js:34](../db/invoices.js#L34)
  ```

- Add **Reproduction** when a reader needs steps to see the gap: a request or an input to send, or a read-only command. Write the steps; do not perform any that would change data, state or a remote system.
