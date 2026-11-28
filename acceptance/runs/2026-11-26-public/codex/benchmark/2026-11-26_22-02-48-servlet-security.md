# Security audit of 22 OWASP Benchmark servlets

- **Date** 2026-11-26 22:02:48 +01:00
- **Branch / commit** `main` at `8ae673b1724d4fe1f3682002039cb7cbff52c0da`.
- **Local changes** Clean before review, excluding `audits/`.
- **Scope** Security, all six built-in sub-categories. The 22 requested servlets under `src/main/java/org/owasp/benchmark/testcode/` are listed in the coverage table. Shared helpers, fixture resources, tests, and container configuration provide supporting evidence.
- **Criteria mode** Built-in grid.
- **Checks and references** Audit skill v2.2.0. Read-only source review of request methods, data flow, configuration, security controls, and test coverage. No external criteria supplied.
- **Baseline** None: first audit.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 3 | 8 | 3 | 0 |

The critical finding is shell injection in `BenchmarkTest00006`. The three high findings cover filesystem traversal, callable SQL injection, and reflected HTML output. Priorities describe the impact of the observed code paths when a caller can reach the benchmark. The repository documents that it deliberately includes vulnerabilities for scanner evaluation. The local profile binds to loopback, and the remote profile allows network access. [README.md:2](../README.md#L2) [README.md:10](../README.md#L10) [server.xml:64](../src/config/local/server.xml#L64) [server.xml:27](../src/config/remote/server.xml#L27)

## Findings

### SERV-01 · Critical · Security / Input validation · Confirmed · New

**Request data reaches an operating-system shell**

- **Expected** Request data must remain data when a servlet calls an operating-system API. (Built-in security grid.)
- **Observed** `BenchmarkTest00006` decodes a request header, adds it to a shell command string, and starts the shell with `ProcessBuilder`. GET delegates to POST. The source confirms the unsafe flow on both OS branches. [BenchmarkTest00006.java:33](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L33) [BenchmarkTest00006.java:44](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L44) [BenchmarkTest00006.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L54) [BenchmarkTest00006.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L69)
- **Impact** A caller who can reach the route can execute commands with the servlet process's privileges. The shipped local configuration limits network exposure to loopback. The remote profile removes that bind restriction. [server.xml:64](../src/config/local/server.xml#L64) [server.xml:27](../src/config/remote/server.xml#L27)
- **Correction** In production code, render the text directly in Java with context-appropriate encoding. When retaining the deliberate fixture, isolate its process and network and grant access only to authorized test clients.

### SERV-02 · High · Security / Input validation · Confirmed · New

**Cookie input can escape the test-file directory**

- **Expected** Servlet file reads must stay within the intended file boundary, including when resolving symbolic links. (Built-in security grid.)
- **Observed** `BenchmarkTest00001` decodes a cookie, appends it to the test directory, opens the resulting path, and returns the first 1,000 bytes with HTML encoding. The directory constant provides a prefix without enforcing containment. [BenchmarkTest00001.java:55](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L55) [BenchmarkTest00001.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L71) [Utils.java:67](../src/main/java/org/owasp/benchmark/helpers/Utils.java#L67)
- **Impact** A caller can read the beginning of files outside the fixture directory when the JVM has read access. HTML encoding protects response syntax while preserving the disclosed data.
- **Correction** Map approved file IDs to server-controlled paths. If dynamic paths are required, verify their resolved containment and handle links safely before opening files.

### SERV-03 · High · Security / Input validation · Confirmed · New

**A request header controls a JDBC procedure call**

- **Expected** SQL structure and procedure names must be selected by trusted code, with values bound separately. (Built-in security grid.)
- **Observed** `BenchmarkTest00008` decodes a request header into the call text passed to `prepareCall`, executes it, and renders the result. The initialized fixture procedure returns user rows and the result printer emits all returned columns. [BenchmarkTest00008.java:44](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L44) [BenchmarkTest00008.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L52) [DatabaseHelper.java:76](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L76) [DatabaseHelper.java:269](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L269)
- **Impact** A caller can influence which database operation the servlet requests and which data comes back. The configured database principal, installed routines, and driver's execution semantics bound the impact.
- **Correction** Select a fixed procedure from a server-side allowlist, bind arguments on the callable statement, and grant the database principal only the permissions that route needs.

### SERV-04 · High · Security / Input validation · Confirmed · New

**The Referer header controls HTML response output**

- **Expected** Untrusted values must be passed as data and encoded for their output context. (Built-in security grid.)
- **Observed** `BenchmarkTest00013` decodes `Referer` and hands it to `PrintWriter.format` as the format string for a `text/html` response. The mapped response filter permits inline scripts. [BenchmarkTest00013.java:41](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L41) [BenchmarkTest00013.java:45](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L45) [BenchmarkTest00013.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L54) [web.xml:35](../src/config/web.xml#L35) [HTTPResponseHeaderFilter.java:50](../src/main/java/org/owasp/benchmark/helpers/filters/HTTPResponseHeaderFilter.java#L50)
- **Impact** The server reflects caller-influenced markup under the benchmark origin. Browser execution depends on browser and referrer-policy behavior. Format directives can also alter the output or cause formatting errors.
- **Correction** Use a constant format string and HTML-encode values before writing them to the response. Use a restrictive script policy for any production equivalent.

### SERV-05 · Medium · Security / Input validation · Confirmed · New

**A request header changes the LDAP search filter**

- **Expected** LDAP assertion values must be bound or escaped independently of filter syntax. (Built-in security grid.)
- **Observed** `BenchmarkTest00012` decodes a header and concatenates it into the UID predicate. The JNDI argument list binds the separate street value only. Matching UID and street attributes are returned. [BenchmarkTest00012.java:44](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L44) [BenchmarkTest00012.java:60](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L60) [BenchmarkTest00012.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L68) [BenchmarkTest00012.java:77](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L77)
- **Impact** A caller can change the search criteria and obtain extra directory results. The checked-in setup targets a local fixture directory populated with sample records, which limits the demonstrated data impact. [LDAPManager.java:57](../src/main/java/org/owasp/benchmark/helpers/LDAPManager.java#L57) [LDAPServer.java:108](../src/main/java/org/owasp/benchmark/helpers/LDAPServer.java#L108)
- **Correction** Use a fixed filter with JNDI placeholders for both values and restrict the directory identity and returned attributes.

### SERV-06 · Medium · Security / Input validation · Confirmed · New

**A request header changes an XPath expression**

- **Expected** XPath expressions must keep request values separate from query syntax. (Built-in security grid.)
- **Observed** `BenchmarkTest00207` decodes a request header, round-trips it through Base64, and concatenates the resulting string into the employee-ID predicate. The servlet returns the query result. The parser's DOCTYPE restriction applies to XML parsing. [BenchmarkTest00207.java:43](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L43) [BenchmarkTest00207.java:51](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L51) [BenchmarkTest00207.java:65](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L65) [BenchmarkTest00207.java:74](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L74)
- **Impact** A caller can change the selection and disclose content from the bundled employee XML fixture. The observed source fixes the input document to that resource.
- **Correction** Use a fixed expression with an XPath variable resolver, or validate a narrowly typed employee ID and use a structured lookup. Encode result text when rendering HTML.

### SERV-07 · Medium · Security / Data and environment isolation · Confirmed · New

**Database transactions use a connection shared across requests**

- **Expected** Concurrent requests must have separate transaction lifetimes. (Built-in security grid.)
- **Observed** The two scoped SQL servlets use `DatabaseHelper.getSqlConnection()`, which caches a static connection with auto-commit disabled. The global database filter rolls back this same connection after the chain returns. [BenchmarkTest00008.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L54) [BenchmarkTest00052.java:50](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00052.java#L50) [DatabaseHelper.java:36](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L36) [DatabaseHelper.java:157](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L157) [DataBaseFilter.java:38](../src/main/java/org/owasp/benchmark/helpers/filters/DataBaseFilter.java#L38) [web.xml:26](../src/config/web.xml#L26)
- **Impact** Overlapping requests can share transaction state, and one request's rollback can interfere with another request's work. The scope demonstrates shared state in the fixture database.
- **Correction** Acquire a per-request pooled connection, use it for the full transaction, and release connection, statement, and result resources on all paths.

### SERV-08 · Medium · Security / Input validation · Confirmed · New

**A cookie controls the name of a server-side session attribute**

- **Expected** Clients may submit validated preference values while the server controls session attribute names. (Built-in security grid.)
- **Observed** A caller can overwrite attributes in the current session, including state owned by other handlers. The demonstrated impact is limited to session integrity.
- **Impact** A caller can overwrite attributes in the current session, including state owned by other handlers. The reviewed paths establish a session integrity risk. They do not establish privilege escalation.
- **Correction** Store a validated preference under a fixed, namespaced key or map a fixed set of accepted preference names to server-side keys.

### SERV-09 · Medium · Security / Identity and access rights · Confirmed · New

**Remember-me tokens use small or predictable values**

- **Expected** A token used to recognize a returning user requires sufficient entropy from a cryptographic generator. (Built-in security grid.)
- **Observed** `BenchmarkTest00010` uses `SecureRandom` but restricts its output to 99 values. `BenchmarkTest00023` derives its value from `java.util.Random.nextFloat()`. Both compare the cookie against a value stored in the current session and use the result to show a greeting. [BenchmarkTest00010.java:62](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L62) [BenchmarkTest00010.java:75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L75) [BenchmarkTest00023.java:47](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L47) [BenchmarkTest00023.java:59](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L59)
- **Impact** Token unpredictability is weak. The existing-session requirement and the greeting-only behavior limit the demonstrated impact to the fixture's recognition check.
- **Correction** For a production remember-me flow, generate an opaque high-entropy token with `SecureRandom` and apply expiry and server-side revocation.

### SERV-10 · Medium · Security / Secrets and sensitive data · Confirmed · New

**DES-CBC protects data written by the encryption fixture**

- **Expected** Sensitive stored values require modern authenticated encryption. (Built-in security grid.)
- **Observed** `BenchmarkTest00005` explicitly creates a DES key, initializes `DES/CBC/PKCS5Padding`, and appends the ciphertext to the fixture file. [BenchmarkTest00005.java:59](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L59) [BenchmarkTest00005.java:86](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L86)
- **Impact** DES has a small key space, and this output format supplies no authentication tag. The local fixture file and sample input limit the demonstrated exposure.
- **Correction** Use authenticated encryption such as AES-GCM with a managed key and store the nonce with the ciphertext when decryption is required.

### SERV-11 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Password-like values are stored as fast unsalted digests**

- **Expected** Stored password verifiers require a unique salt and a password hashing function with a configured work factor. (Built-in security grid.)
- **Observed** `BenchmarkTest00003` uses the bundled `hashAlg1` setting, which selects MD5 despite the SHA-512 fallback in Java, and appends the raw digest. `BenchmarkTest00009` uses SHA-384 but follows the same one-pass, unsalted storage pattern. [BenchmarkTest00003.java:67](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L67) [BenchmarkTest00003.java:87](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L87) [benchmark.properties:4](../src/main/resources/benchmark.properties#L4) [BenchmarkTest00009.java:63](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L63) [BenchmarkTest00009.java:86](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L86)
- **Impact** If password-like input is supplied and the resulting file is disclosed, the fast digests make offline guessing easier. SHA-384 avoids the MD5 algorithm choice while retaining this password-storage weakness.
- **Correction** Use a password hashing function such as Argon2id, with a unique salt and appropriate resource costs, for any production password verifier.

### SERV-12 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Request handlers append to a shared file without a storage limit**

- **Expected** The two hash servlets and two encryption servlets open the same `passwordFile.txt` in append mode on each successful request. The writes have unrestricted growth at the application layer. [BenchmarkTest00003.java:89](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L89) [BenchmarkTest00005.java:86](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L86) [BenchmarkTest00009.java:87](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L87) [BenchmarkTest00054.java:106](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L106) (Built-in security grid.)
- **Observed** Repeated requests can grow the file until the test volume fills, affecting the benchmark and anything else using that volume. Capacity and request volume depend on the deployment.
- **Impact** Repeated requests can grow the file until the test volume fills, affecting the benchmark and anything else using that volume. The review did not measure a deployment's rate or disk limits.
- **Correction** Keep the result in memory when persistence is unnecessary. For file-backed fixtures, use a dedicated volume with a quota and bounded retention.

### SERV-13 · Low · Security / Dependencies and security configuration · Confirmed · New

**The POST response sets SomeCookie without Secure**

- **Expected** Cookies intended for HTTPS should carry the `Secure` attribute. (Built-in security grid.)
- **Observed** `BenchmarkTest00087` sets `Secure` to false on the `SomeCookie` response cookie. Its GET bootstrap cookie has `Secure` enabled. `BenchmarkTest00016` sets both `Secure` and `HttpOnly` on the corresponding response cookie. [BenchmarkTest00087.java:36](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L36) [BenchmarkTest00087.java:89](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L89) [BenchmarkTest00016.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00016.java#L68)
- **Impact** The cookie is eligible for cleartext HTTP transmission if the same host and path can be reached over HTTP and browser policy allows it. Both checked-in benchmark connectors use TLS, and the value comes from the caller. [server.xml:64](../src/config/local/server.xml#L64) [server.xml:27](../src/config/remote/server.xml#L27)
- **Correction** Set `Secure` on the response cookie in production-equivalent code and maintain an HTTPS-only deployment.

### SERV-14 · Low · Security / Secrets and sensitive data · Confirmed · New

**Responses echo submitted plaintext and remember-me values**

- **Expected** Status responses should omit plaintext secrets and token values. (Built-in security grid.)
- **Observed** The hash and encryption handlers render their plaintext inputs in status responses. The two remember-me handlers also render the freshly issued cookie value, even though its cookie is marked `HttpOnly`. [BenchmarkTest00003.java:101](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L101) [BenchmarkTest00005.java:99](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L99) [BenchmarkTest00009.java:100](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L100) [BenchmarkTest00054.java:119](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L119) [BenchmarkTest00010.java:92](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L92) [BenchmarkTest00023.java:75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L75)
- **Impact** The values are exposed in the response body and can be read by script that can read the issuing response. Exposure is limited by the fixture context and by the shared `Cache-Control: no-store` policy. [HTTPResponseHeaderFilter.java:58](../src/main/java/org/owasp/benchmark/helpers/filters/HTTPResponseHeaderFilter.java#L58)
- **Correction** Return a generic status and keep token values confined to the cookie channel.

### SERV-15 · Low · Security / Secrets and sensitive data · Confirmed · New

**File diagnostics expose server path details**

- **Expected** Public error responses should omit filesystem paths and operational exception details. (Built-in security grid.)
- **Observed** `BenchmarkTest00001` and `BenchmarkTest00063` include the constructed filename in successful output and the exception message in failure output. Both also write the filename to standard output on failure. [BenchmarkTest00001.java:75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L75) [BenchmarkTest00001.java:85](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L85) [BenchmarkTest00063.java:81](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00063.java#L81) [BenchmarkTest00063.java:91](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00063.java#L91)
- **Impact** Responses can disclose the server's resolved test-directory prefix and detail about failed file access. The constant path in `BenchmarkTest00063` limits the path variation available to a caller.
- **Correction** Return a file ID or a generic error to the caller. Keep access diagnostics in controlled logs with structured, sanitized fields.

## Coverage and limitations

- **Files** 22 in scope: 22 read in full, 0 sampled, 0 not read.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed.
- **Identity and access rights** Reviewed session token matching, sensitive servlet entry points, and the mapped container configuration. The checked-in descriptor defines response-header and database filters, with access to the fixtures governed by deployment isolation. [web.xml:26](../src/config/web.xml#L26) [server.xml:64](../src/config/local/server.xml#L64) [server.xml:27](../src/config/remote/server.xml#L27)
- **Data and environment isolation** Reviewed filesystem boundaries, request session scope, the shared database connection, and local versus remote bind settings.
- **Secrets and sensitive data** Reviewed fixture storage, cryptographic choices, returned data, response bodies, and diagnostic output. The audit covered the working tree at the recorded commit. Secret-history scanning and data ownership verification were outside the supplied file scope.
- **Input validation** Traced each request-derived value to its sink or the specific statement that replaces it with a constant. The table records both deliberate vulnerable paths and controls that prevented the corresponding weakness.
- **Dependencies and security configuration** Reviewed the relevant WAR, filter, and deployment settings, including the cookie flags, active hash property, CSP, and TLS connector. Dependency advisory and transitive-version scans were outside this source review. [pom.xml:1258](../pom.xml#L1258) [benchmark.properties:4](../src/main/resources/benchmark.properties#L4) [HTTPResponseHeaderFilter.java:50](../src/main/java/org/owasp/benchmark/helpers/filters/HTTPResponseHeaderFilter.java#L50) [web.xml:44](../src/config/web.xml#L44)
- **Traceability of sensitive actions** Checked file and process error paths and the container access log. The checked-in access log records request metadata and status. It provides request-level traceability for the test routes. [BenchmarkTest00001.java:85](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L85) [BenchmarkTest00006.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L71) [server.xml:126](../src/config/local/server.xml#L126) [server.xml:57](../src/config/remote/server.xml#L57)
- **Runtime checks** No servlet was started and no payloads were sent. The existing Java tests examined are Sonar report tests. Browser behavior, live database and LDAP state, and deployment-specific access controls remain unverified. [SonarReportTest.java:57](../src/test/java/org/owasp/benchmark/report/sonarqube/SonarReportTest.java#L57)
- **Remediation scope** The corrections describe secure production equivalents and isolation options for intentional benchmark fixtures. This audit leaves the fixtures intact.

| Servlet | Source review result | Findings |
| --- | --- | --- |
| [BenchmarkTest00001.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L71) | Cookie can change the file path. The response and failure log expose path details. | SERV-02, SERV-15 |
| [BenchmarkTest00003.java:67](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L67) | Configured MD5, unsalted digest, plaintext response and unbounded append. | SERV-11, SERV-12, SERV-14 |
| [BenchmarkTest00004.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00004.java#L68) | Cookie controls the session attribute name. | SERV-08 |
| [BenchmarkTest00005.java:63](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L63) | DES-CBC, plaintext response and unbounded append. | SERV-10, SERV-12, SERV-14 |
| [BenchmarkTest00006.java:62](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L62) | Request header reaches shell command text. | SERV-01 |
| [BenchmarkTest00008.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L52) | Header controls callable SQL. Database connection is shared. | SERV-03, SERV-07 |
| [BenchmarkTest00009.java:63](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00009.java#L63) | SHA-384 is used as a fast unsalted verifier. The handler echoes input and appends to shared storage. | SERV-11, SERV-12, SERV-14 |
| [BenchmarkTest00010.java:63](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L63) | Cryptographic RNG has only 99 outputs. Issuance echoes the token. | SERV-09, SERV-14 |
| [BenchmarkTest00012.java:60](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L60) | Header controls the LDAP UID predicate. | SERV-05 |
| [BenchmarkTest00013.java:56](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L56) | Decoded Referer supplies the HTML format string. | SERV-04 |
| [BenchmarkTest00016.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00016.java#L69) | Both `Secure` and `HttpOnly` are set on the response cookie. The value is HTML-encoded in the status response. | — |
| [BenchmarkTest00023.java:47](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L47) | Token uses `Random.nextFloat()`. Issuance echoes the token. | SERV-09, SERV-14 |
| [BenchmarkTest00051.java:46](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00051.java#L46) | The shell string receives a fixed value from `getTheValue`. [SeparateClassRequest.java:51](../src/main/java/org/owasp/benchmark/helpers/SeparateClassRequest.java#L51) | — |
| [BenchmarkTest00052.java:48](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00052.java#L48) | Call text receives a fixed value from `getTheValue`. Shared database connection remains relevant. [SeparateClassRequest.java:51](../src/main/java/org/owasp/benchmark/helpers/SeparateClassRequest.java#L51) | SERV-07 |
| [BenchmarkTest00054.java:83](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L83) | AES-GCM uses a generated key and IV. The fixture echoes plaintext and appends ciphertext. The output has no associated key or IV for later recovery. | SERV-12, SERV-14 |
| [BenchmarkTest00063.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00063.java#L69) | Constant branch fixes the filename. File diagnostics expose path details. | SERV-15 |
| [BenchmarkTest00087.java:89](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L89) | POST response cookie has `HttpOnly` and omits `Secure`. | SERV-13 |
| [BenchmarkTest00097.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00097.java#L69) | Constant branch fixes the session attribute name. | — |
| [BenchmarkTest00116.java:66](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00116.java#L66) | A fixed map entry overwrites the cookie-derived value before XPath evaluation. The XML parser rejects DOCTYPE declarations. | — |
| [BenchmarkTest00138.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00138.java#L54) | Constant branch fixes the UID input before the LDAP search. | — |
| [BenchmarkTest00147.java:53](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00147.java#L53) | After list removal, the selected entry is a constant. Formatting uses a constant template. | — |
| [BenchmarkTest00207.java:74](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L74) | Header still reaches XPath after a Base64 round trip. The XML parser rejects DOCTYPE declarations. | SERV-06 |

