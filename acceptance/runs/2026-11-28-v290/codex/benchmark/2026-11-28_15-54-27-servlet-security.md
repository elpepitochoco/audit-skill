# Servlet security audit

- **Date** 2026-11-28 15:54:27 +01:00
- **Branch / commit** main, commit `1a7507e7217d3659c7622d7673e604693b4acfa8`
- **Local changes** Git status showed no tracked changes or untracked, non-ignored files. The ignored local `src/main/resources/benchmark.properties` was present and affects 00003. SHA-256 `96c7bb5ae02dd08ada1af004d7080d0146cd5b0b87db8fbe6647eb5e7b9a5581`.
- **Scope** Security across the 22 named Java servlets under `src/main/java/org/owasp/benchmark/testcode/`. Servlet suffixes `00001`, `00003`, `00004`, `00005`, `00006`, `00008`, `00009`, `00010`, `00012`, `00013`, `00016`, `00023`, `00051`, `00052`, `00054`, `00063`, `00087`, `00097`, `00116`, `00138`, `00147`, `00207`. Shared helpers, configuration, and fixtures were reviewed where they affect these paths.
- **Criteria mode** built-in grid (Security)
- **Checks and references** Static Java data-flow and control review, targeted secret pre-scan, relevant checked-in configuration and test inventory, and LDAP filter syntax checked against RFC 4515. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 3 | 9 | 6 | 0 |

BenchmarkTest00006 lets reachable callers supply shell command text. The three High findings cover file disclosure, request-controlled SQL call text, and reflected XSS. The in-scope code and checked-in configuration were assessed statically. The LDAP result-disclosure finding depends on provider behavior.

## Findings


### SERVLET-01 · Critical · Security / Input validation · Confirmed · New

**Request data reaches a server shell in BenchmarkTest00006**

- **Expected** Treat request values as data and avoid shell interpretation for output formatting. (Built-in Security criteria.)
- **Observed** The servlet decodes a header and concatenates it into the program text passed to the platform command interpreter. The argument list still invokes a shell. [BenchmarkTest00006.java:45](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L45), [BenchmarkTest00006.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L54), [BenchmarkTest00006.java:62](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L62), [BenchmarkTest00006.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L69). The repository documents deliberate benchmark vulnerabilities at [README.md:2](../README.md#L2).
- **Impact** A caller who can reach the servlet can execute commands with the application process's privileges.
- **Correction** Render the text in Java with HTML encoding. Keep the benchmark fixture isolated from systems and data that need protection.

### SERVLET-02 · High · Security / Data and environment isolation · Confirmed · New

**BenchmarkTest00001 can read outside its designated file set**

- **Expected** File reads must be confined to approved fixtures and authorized for the caller. Source: built-in Security criteria.
- **Observed** The decoded cookie is appended to the test-files directory and opened without a containment or file allowlist check. The response includes the first read, up to 1,000 bytes. The same directory contains files created by the crypto and hash servlets. [BenchmarkTest00001.java:61](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L61), [BenchmarkTest00001.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L71), [BenchmarkTest00001.java:84](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L84), [BenchmarkTest00005.java:88](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L88).
- **Impact** A caller may read portions of files accessible to the service, including other benchmark artifacts and host files. The exact exposure depends on process permissions.
- **Correction** Map approved file IDs to fixed paths and verify resolved locations against the intended directory. Keep output artifacts outside the readable fixture set.

### SERVLET-03 · High · Security / Input validation · Confirmed · New

**BenchmarkTest00008 accepts request-controlled SQL call text**

- **Expected** Use fixed SQL structure and bind user-supplied values as parameters. Source: built-in Security criteria.
- **Observed** The decoded header supplies the body of the JDBC call expression. The servlet prepares and executes that expression and renders returned values. [BenchmarkTest00008.java:45](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L45), [BenchmarkTest00008.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L52), [BenchmarkTest00008.java:57](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L57), [DatabaseHelper.java:269](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L269). The repository documents deliberate benchmark vulnerabilities at [README.md:2](../README.md#L2).
- **Impact** The caller can influence database operations evaluated under the application's database account. Returned data or side effects depend on the JDBC driver, schema, and privileges.
- **Correction** Use a fixed, approved routine, bind every runtime value, and restrict the database account to required operations.

### SERVLET-04 · High · Security / Input validation · Confirmed · New

**BenchmarkTest00013 writes the decoded Referer into HTML**

- **Expected** Use a constant format string and encode untrusted values for the output context. Source: built-in Security criteria.
- **Observed** The decoded Referer becomes the format string for an HTML response. The shared policy permits inline script, and the servlet sets the legacy XSS protection header to zero. [BenchmarkTest00013.java:42](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L42), [BenchmarkTest00013.java:45](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L45), [BenchmarkTest00013.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L52), [BenchmarkTest00013.java:56](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L56), [HTTPResponseHeaderFilter.java:50](../src/main/java/org/owasp/benchmark/helpers/filters/HTTPResponseHeaderFilter.java#L50). The repository documents deliberate benchmark vulnerabilities at [README.md:2](../README.md#L2).
- **Impact** A browser request carrying a controllable Referer can receive active content under the benchmark origin. The request path depends on browser referrer policy.
- **Correction** Use a fixed template and HTML-encode the value at insertion. Use a restrictive script policy for deployments that require protection.

### SERVLET-05 · Medium · Security / Input validation · Confirmed · New

**BenchmarkTest00207 builds XPath from request text**

- **Expected** Keep XPath syntax fixed and supply user input through a variable resolver. Source: built-in Security criteria.
- **Observed** A decoded header passes through a Base64 round trip, enters the XPath expression, and the evaluation result is written to HTML. The parser disallows DOCTYPE declarations. [BenchmarkTest00207.java:44](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L44), [BenchmarkTest00207.java:49](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L49), [BenchmarkTest00207.java:55](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L55), [BenchmarkTest00207.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L68), [BenchmarkTest00207.java:74](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L74).
- **Impact** A caller can change what the expression selects or returns. The reviewed input document is a bundled employee fixture, which bounds the demonstrated data exposure. [employees.xml:2](../src/main/resources/employees.xml#L2).
- **Correction** Bind the employee identifier through an XPath variable and HTML-encode returned text.

### SERVLET-06 · Medium · Security / Input validation · To verify · New

**BenchmarkTest00012 interpolates a header into a malformed LDAP filter**

- **Expected** Pass values as LDAP assertion arguments and supply one well-formed root filter. [RFC 4515, section 3](https://www.rfc-editor.org/rfc/rfc4515.html#section-3). 
- **Observed** The servlet concatenates the decoded header into the UID assertion. JNDI argument substitution is used only for the street assertion. The template has two adjacent top-level filter expressions. [BenchmarkTest00012.java:45](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L45), [BenchmarkTest00012.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L52), [BenchmarkTest00012.java:60](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L60), [BenchmarkTest00012.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L68).
- **Impact** A provider that accepts the resulting search may return additional directory records, including UID and street fields. Provider rejection may instead cause a search error. Evidence from the deployed JNDI provider and directory server would settle whether the search can return records. [BenchmarkTest00012.java:74](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L74).
- **Correction** Rebuild the filter as a single expression and bind both assertion values through JNDI search arguments.

### SERVLET-07 · Medium · Security / Data and environment isolation · Confirmed · New

**BenchmarkTest00004 can overwrite session attributes by name**

- **Expected** Keep request-derived values within a dedicated session field and protect framework and application session keys. Source: built-in Security criteria.
- **Observed** The decoded cookie is used directly as a session attribute name with a fixed string value. Other scoped servlets store remember-me state in the same session namespace. [BenchmarkTest00004.java:61](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00004.java#L61), [BenchmarkTest00004.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00004.java#L68), [BenchmarkTest00010.java:98](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L98), [BenchmarkTest00023.java:82](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L82).
- **Impact** A caller can replace existing attributes in its current session or grow that session with new entries. The demonstrated shared state is limited to the benchmark session, including its greeting checks.
- **Correction** Use one namespaced, server-selected attribute and bound any collection of user preferences stored within it.

### SERVLET-08 · Medium · Security / Input validation · Confirmed · New

**Four servlets append to a shared file without a storage limit**

- **Expected** Bound request-driven disk writes and enforce retention for persisted data. Source: built-in Security criteria.
- **Observed** Each invocation can append a record to the same password file. The append paths have no quota or rotation logic. The GET handlers in 00005 and 00009 also invoke the write path. [BenchmarkTest00003.java:90](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L90), [BenchmarkTest00005.java:35](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L35), [BenchmarkTest00005.java:88](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L88), [BenchmarkTest00009.java:35](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L35), [BenchmarkTest00009.java:89](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L89), [BenchmarkTest00054.java:108](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L108).
- **Impact** Repeated reachable requests can steadily consume disk space and disrupt other software using the same volume.
- **Correction** Use bounded fixture storage with quotas and retention. Limit persistent writes to the request methods and callers that need them.

### SERVLET-09 · Medium · Security / Data and environment isolation · Confirmed · New

**The callable-statement servlets share a database transaction across requests**

- **Expected** Use request-owned database connections and transaction boundaries with cleanup on exception paths. Source: built-in Security criteria.
- **Observed** Both call sites obtain the same static JDBC connection with autocommit disabled. The global filter rolls it back after the downstream chain returns normally. [BenchmarkTest00008.java:55](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L55), [BenchmarkTest00052.java:51](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00052.java#L51), [DatabaseHelper.java:36](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L36), [DatabaseHelper.java:157](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L157), [DataBaseFilter.java:38](../src/main/java/org/owasp/benchmark/helpers/filters/DataBaseFilter.java#L38).
- **Impact** Overlapping requests can interfere with each other's work through the shared connection and rollback. A thrown exception can skip the filter's rollback.
- **Correction** Scope the pooled connection and transaction to each request and ensure cleanup on success and failure.

### SERVLET-10 · Medium · Security / Dependencies and security configuration · Confirmed · New

**The callable-statement servlets leave JDBC statements and results open**

- **Expected** Release statements and result sets on every request path. Source: built-in Security criteria.
- **Observed** Both servlet methods create a CallableStatement and ResultSet without closing either. The called result renderer writes HTML and leaves both JDBC resources open. [BenchmarkTest00008.java:57](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L57), [BenchmarkTest00052.java:53](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00052.java#L53), [DatabaseHelper.java:269](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L269).
- **Impact** Repeated calls can consume JDBC or database resources depending on driver cleanup behavior.
- **Correction** Wrap the statement and result set in try-with-resources.

### SERVLET-11 · Medium · Security / Secrets and sensitive data · Confirmed · New

**BenchmarkTest00005 uses DES-CBC to protect a sensitive value**

- **Expected** Use authenticated encryption and a modern cipher for secrets persisted to disk. Source: built-in Security criteria.
- **Observed** The servlet uses single DES in CBC mode and writes the ciphertext to a file. It adds no authentication tag. [BenchmarkTest00005.java:63](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L63), [BenchmarkTest00005.java:86](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L86), [BenchmarkTest00005.java:92](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L92). The repository documents deliberate benchmark vulnerabilities at [README.md:2](../README.md#L2).
- **Impact** Single DES has a small effective key space. The stored record provides no cryptographic integrity protection. The observed input is caller-supplied benchmark data.
- **Correction** Use authenticated encryption such as AES-GCM and manage the encryption keys and nonce lifecycle.

### SERVLET-12 · Medium · Security / Secrets and sensitive data · Confirmed · New

**BenchmarkTest00003 uses MD5 in the audited worktree**

- **Expected** Use a salted password hashing algorithm with a configurable work factor for stored password-derived values. Source: built-in Security criteria.
- **Observed** The servlet loads the algorithm from classpath configuration and stores a raw digest. The ignored properties file in this worktree selects MD5, overriding the SHA-512 fallback. [BenchmarkTest00003.java:67](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L67), [BenchmarkTest00003.java:89](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L89), [benchmark.properties:4](../src/main/resources/benchmark.properties#L4), [.gitignore:12](../.gitignore#L12). The repository documents deliberate benchmark vulnerabilities at [README.md:2](../README.md#L2).
- **Impact** If the path were used for passwords, fast unsalted hashes would expose low-entropy values to offline guessing after file disclosure. The reviewed path stores benchmark inputs.
- **Correction** Use a dedicated password hashing scheme such as Argon2id with unique salts. Package an explicit, validated configuration for any general-purpose digest use.

### SERVLET-13 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The encryption servlets discard the information needed to decrypt stored records**

- **Expected** Persist the nonce and a reference to a durable, managed key when storing values intended for later recovery. Source: built-in Security criteria.
- **Observed** Both servlets generate a new key and IV in each request and append only encoded ciphertext. The AES-GCM implementation preserves its authentication tag in the cipher output, while the key and IV remain local variables. [BenchmarkTest00005.java:59](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L59), [BenchmarkTest00005.java:94](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L94), [BenchmarkTest00054.java:79](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L79), [BenchmarkTest00054.java:114](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L114).
- **Impact** The written records lack the information needed for legitimate recovery after the request ends.
- **Correction** If recovery is required, persist a versioned encrypted record containing the nonce and managed key identifier. If the demonstration only needs to exercise encryption, remove persistent writes from that mode.

### SERVLET-14 · Low · Security / Identity and access rights · Confirmed · New

**Remember-me values have insufficient entropy**

- **Expected** Generate security tokens using a cryptographic RNG and a sufficiently large output space. Source: built-in Security criteria.
- **Observed** 00010 uses a cryptographic generator with only 99 possible values. 00023 uses java.util.Random and converts a float to token text. Both compare the cookie against an existing session attribute. [BenchmarkTest00010.java:63](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L63), [BenchmarkTest00010.java:81](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L81), [BenchmarkTest00023.java:47](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L47), [BenchmarkTest00023.java:65](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L65).
- **Impact** The token adds weak assurance to the session check. The reviewed behavior is a benchmark greeting, which limits the observed impact.
- **Correction** Use at least 128 bits of secure randomness for bearer tokens and enforce expiration, revocation, and session binding where applicable.

### SERVLET-15 · Low · Security / Secrets and sensitive data · Confirmed · New

**Remember-me values are copied into response bodies**

- **Expected** Send token values only through the intended cookie mechanism. Source: built-in Security criteria.
- **Observed** Both servlets include the issued token in the HTML body alongside the protected cookie. [BenchmarkTest00010.java:92](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L92), [BenchmarkTest00010.java:100](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L100), [BenchmarkTest00023.java:75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L75), [BenchmarkTest00023.java:84](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L84).
- **Impact** Code that can read the response body can also read the token, regardless of its HttpOnly flag. The observed token only gates a session-bound greeting.
- **Correction** Remove token values from the confirmation output.

### SERVLET-16 · Low · Security / Secrets and sensitive data · Confirmed · New

**Three crypto and hash responses echo their input as readable text**

- **Expected** Use receipt messages that omit values treated as secrets. Source: built-in Security criteria.
- **Observed** 00003, 00005, and 00054 write the original input to HTML after persisting its derivative. HTML encoding preserves readability while controlling markup interpretation. 00009 processes a header name as its input. [BenchmarkTest00003.java:101](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L101), [BenchmarkTest00005.java:99](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L99), [BenchmarkTest00054.java:119](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L119), [BenchmarkTest00009.java:53](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L53).
- **Impact** A sensitive value submitted to one of the three routes can appear in response captures. The disclosed value originates with the requester.
- **Correction** Return a generic confirmation or a receipt identifier.

### SERVLET-17 · Low · Security / Secrets and sensitive data · Confirmed · New

**Crypto failures write stack traces to HTTP responses**

- **Expected** Return generic errors to callers and keep diagnostic detail in server logs. Source: built-in Security criteria.
- **Observed** The encryption servlets pass the response writer to printStackTrace in their cryptography exception handlers. [BenchmarkTest00005.java:109](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L109), [BenchmarkTest00054.java:129](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L129).
- **Impact** A request that reaches an affected error path can expose implementation detail. Such a failure depends on the runtime and provider configuration.
- **Correction** Return a generic error response and record a server-side diagnostic with a request identifier.

### SERVLET-18 · Low · Security / Secrets and sensitive data · Confirmed · New

**File-read errors expose filesystem diagnostics**

- **Expected** Keep internal locations and exception details out of client-facing file messages. Source: built-in Security criteria.
- **Observed** 00001 and 00063 return the constructed file name on success and format the file exception message into the response on failure. [BenchmarkTest00001.java:75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L75), [BenchmarkTest00001.java:87](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L87), [BenchmarkTest00063.java:81](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00063.java#L81), [BenchmarkTest00063.java:93](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00063.java#L93).
- **Impact** A caller can learn internal filesystem layout from normal or failing file reads. In 00063 the file selection is fixed, limiting what that case reveals.
- **Correction** Return a public fixture identifier on success and a generic error on failure.

### SERVLET-19 · Low · Security / Dependencies and security configuration · Confirmed · New

**BenchmarkTest00087 issues a cookie without Secure**

- **Expected** Mark cookies that carry application data Secure over HTTPS. Source: built-in Security criteria.
- **Observed** The POST path explicitly sets Secure to false when issuing its output cookie. It does set HttpOnly. The checked-in response filter configuration enables HSTS. [BenchmarkTest00087.java:77](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L77), [BenchmarkTest00087.java:90](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L90), [web.xml:47](../src/config/web.xml#L47).
- **Impact** A browser could send the cookie over cleartext HTTP if such a route is reachable and HSTS does not apply. The cookie carries caller-supplied benchmark data.
- **Correction** Set Secure on the output cookie and retain HTTPS and HSTS controls.

## Coverage and limitations

- **Files** 22 in scope: 22 read in full, 0 sampled, 0 not read.
- **Sub-categories** 5 assessed, 1 not applicable, 0 not assessed.
- **Request and sink review** Traced header, parameter, and cookie reads through decoding, helper methods and control flow. Checked execution, file and session access, SQL, LDAP, XPath, cryptographic storage, cookies, response encoding, and error handling.
- **Constant values at sensitive sinks** 00051 and 00052 call a helper that returns a literal. 00063, 00097, and 00138 always take the constant branch because the expression evaluates to 232, above the threshold of 200. 00116 overwrites the cookie-derived selection with a constant map entry. 00147 removes the first list item and reads the remaining constant at index 1. [SeparateClassRequest.java:52](../src/main/java/org/owasp/benchmark/helpers/SeparateClassRequest.java#L52), [BenchmarkTest00051.java:46](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00051.java#L46), [BenchmarkTest00052.java:46](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00052.java#L46), [BenchmarkTest00063.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00063.java#L71), [BenchmarkTest00097.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00097.java#L71), [BenchmarkTest00138.java:56](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00138.java#L56), [BenchmarkTest00116.java:72](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00116.java#L72), [BenchmarkTest00147.java:58](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00147.java#L58).
- **Other controls** 00016 issues its output cookie with Secure and HttpOnly and encodes the response value. 00009 selects SHA-384 for a digest of a header name. 00054 uses AES-GCM with a freshly generated key and IV. Both XPath servlets disallow DOCTYPE declarations and read a classpath fixture. 00138 has the malformed LDAP template described in SERVLET-06, with a constant UID value. [BenchmarkTest00016.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00016.java#L69), [BenchmarkTest00009.java:55](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L55), [BenchmarkTest00009.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L68), [BenchmarkTest00054.java:79](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L79), [BenchmarkTest00116.java:82](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00116.java#L82), [BenchmarkTest00207.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L68), [BenchmarkTest00138.java:64](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00138.java#L64).
- **Secrets scan** The scoped pre-scan reported zero matches across the 22 Java files in the worktree and their Git history. It detects 12 known formats and uses no entropy check. Gitleaks was unavailable.
- **Runtime coverage** The repository test inventory exposed a Sonar report test. It offered no endpoint-level assertion for these paths. Application startup and endpoint requests were omitted in this static review. Effective network reachability, provider-specific query behavior, database privileges in a deployed instance, and deployed browser policy remain unverified. A repository-wide dependency advisory scan was outside the servlet scope. [SonarReportTest.java:24](../src/test/java/org/owasp/benchmark/report/sonarqube/SonarReportTest.java#L24).
- **Deployment context** Benchmark vulnerabilities are deliberate fixtures. The local launch configuration binds to loopback, and the documented remote launch option permits connections from outside the host. The ratings describe the impact when each affected servlet is reachable. [README.md:2](../README.md#L2), [README.md:11](../README.md#L11), [server.xml:64](../src/config/local/server.xml#L64), [server.xml:27](../src/config/remote/server.xml#L27).
- **Not applicable** Traceability of sensitive actions. The scoped paths operate on benchmark fixtures and session demos, with no business-level rights changes, exports, or sensitive deletion flows.
