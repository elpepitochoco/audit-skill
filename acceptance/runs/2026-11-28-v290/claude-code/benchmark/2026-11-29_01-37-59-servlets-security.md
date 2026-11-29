# Audit: security of 22 OWASP Benchmark servlets

- **Date** 2026-11-29 01:37:59 +01:00
- **Branch / commit** main, commit `9bde2ec`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), limited to 22 servlets in `src/main/java/org/owasp/benchmark/testcode/`: BenchmarkTest00001, 00003, 00004, 00005, 00006, 00008, 00009, 00010, 00012, 00013, 00016, 00023, 00051, 00052, 00054, 00063, 00087, 00097, 00116, 00138, 00147, 00207. The helpers they call (`SeparateClassRequest`, `Utils`, `DatabaseHelper`) and `benchmark.properties` were read as evidence only.
- **Criteria mode** Built-in grid: Security axis only.
- **Checks and references** White-box source review, tracing each servlet's data flow from request source to sink. No user-supplied references. Scanner not run: the scope is a list of named files. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 5 | 5 | 2 | 0 |

The worst problem is OS command injection in BenchmarkTest00006: an HTTP header goes straight into `sh -c` / `cmd.exe /c`, so any client can run code on the server. Four more injection flaws are reachable from client input with no authentication: SQL injection (00008), path traversal (00001), reflected XSS through a format string (00013) and LDAP injection (00012). Weak cryptography, predictable tokens, a trust-boundary violation, XPath injection, error disclosure and an insecure cookie make up the rest. Ten of the 22 servlets look safe because the tainted value never reaches the sink (00009, 00016, 00051, 00052, 00054, 00063, 00097, 00116, 00138, 00147). The README says the vulnerabilities are deliberate, since this is a tool test suite, but each one is still rated as a real gap.

## Findings

### SRV-01 · Critical · Security / Input validation · Confirmed · New

**OS command injection from the `BenchmarkTest00006` header**

- **Expected** User input must never be interpreted by a shell. Use a fixed argument vector with no shell, or allow-list the input (OWASP OS Command Injection Defense Cheat Sheet).
- **Observed** The header value is URL-decoded ([BenchmarkTest00006.java:50](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L50)) and appended to `"echo " + param` as the argument of `sh -c` or `cmd.exe /c` ([BenchmarkTest00006.java:55-62](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L55-L62)). `ProcessBuilder` then starts it ([BenchmarkTest00006.java:69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L69)), and the output is sent back to the client through `Utils.printOSCommandResults`. GET and POST both reach this code, and no authentication applies (see SRV-06). The project README says the vulnerabilities are deliberate.
- **Impact** Any client can run any command with the server process's rights, for example with the header `BenchmarkTest00006: x; id` or `x%26whoami`, and read the output in the response. That means full compromise of the host.
- **Correction** Remove the shell wrapper and pass the value as a single argument (`new ProcessBuilder("echo", param)`), or check it against a strict allow-list before use.

### SRV-02 · High · Security / Input validation · Confirmed · New

**SQL injection through a concatenated `CallableStatement`**

- **Expected** SQL text must be constant and user data bound as parameters (OWASP SQL Injection Prevention Cheat Sheet).
- **Observed** The `BenchmarkTest00008` header is URL-decoded and concatenated into `"{call " + param + "}"` ([BenchmarkTest00008.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L52)), then passed to `connection.prepareCall(sql)` and run ([BenchmarkTest00008.java:57-58](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L57-L58)). `prepareCall` does not bind anything here, because the procedure name and arguments are already in the text. Result rows are written back to the client.
- **Impact** A client picks which stored procedure runs and with which arguments, and can inject SQL through them. Depending on the database dialect, that can include extra statements. Results and SQL errors come back in the response (see SRV-11), so database contents can be read.
- **Correction** Map client input to a fixed allow-list of procedure names, and bind arguments with `?` placeholders and `setString`.

### SRV-03 · High · Security / Input validation · Confirmed · New

**Path traversal from a cookie value into `FileInputStream`**

- **Expected** A path built from client input must be canonicalized and kept inside the intended base directory (OWASP Path Traversal).
- **Observed** The `BenchmarkTest00001` cookie is URL-decoded ([BenchmarkTest00001.java:61](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L61)) and appended to `Utils.TESTFILES_DIR` ([BenchmarkTest00001.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L71)) with no normalization or check. The servlet then opens the file and returns its first 1000 bytes ([BenchmarkTest00001.java:72-84](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L72-L84)). The output is HTML-encoded, which blocks XSS but not the read.
- **Impact** A cookie such as `..%2F..%2F..%2Fetc%2Fpasswd` lets any client read the start of any file the server process can read, including configuration, keys and the `passwordFile.txt` written by other servlets. Error messages also reveal the absolute path.
- **Correction** Resolve `Paths.get(TESTFILES_DIR).resolve(param).normalize()` and reject the request unless the result `startsWith` the canonical base. Better still, map the input to a fixed list of file names.

### SRV-04 · High · Security / Input validation · Confirmed · New

**Reflected XSS: the `Referer` header is used as the output format string**

- **Expected** Output written into an HTML response must be encoded for its context, and user data must never act as a format string.
- **Observed** The `Referer` header is URL-decoded ([BenchmarkTest00013.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L52)) and passed as the *format* argument of `response.getWriter().format(Locale.US, param, obj)` ([BenchmarkTest00013.java:56](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L56)). The content type is `text/html`, and the code turns off the browser XSS filter with `X-XSS-Protection: 0` ([BenchmarkTest00013.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L54)).
- **Impact** An attacker page whose URL holds `%3Cscript%3E…` links to this servlet. The browser sends that URL as `Referer`, the server decodes it and echoes it as raw HTML, and the script runs in the application's origin. Malformed `%` sequences also cause unhandled format exceptions.
- **Correction** Use a constant format string and pass the value as an argument encoded with `ESAPI.encoder().encodeForHTML(param)`. Drop the `X-XSS-Protection: 0` override.

### SRV-05 · High · Security / Input validation · Confirmed · New

**LDAP filter injection from the `BenchmarkTest00012` header**

- **Expected** User data in an LDAP filter must go through `{n}` filter arguments or be escaped per RFC 4515 (OWASP LDAP Injection Prevention).
- **Observed** The header value is URL-decoded and concatenated into `"(&(objectclass=person))(|(uid=" + param + ")(street={0}))"` ([BenchmarkTest00012.java:60](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L60)). Only the `street` value goes through the `{0}` argument. The search runs over the `ou=users,ou=system` subtree ([BenchmarkTest00012.java:57-68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L57-L68)), and the `uid` and `street` of every match are returned.
- **Impact** A value such as `*` or `*)(uid=*` changes the filter logic, so a client can list directory entries and their attributes. If the same pattern were used for an LDAP login, it would bypass authentication.
- **Correction** Use `(uid={0})` with `param` passed in the `filterArgs` array, the way `street` already is.

### SRV-06 · High · Security / Identity and access rights · Confirmed · New

**No authentication on any audited endpoint, including the ones that run commands, query the database and write files**

- **Expected** Sensitive operations (process execution, database and directory queries, file reads and writes, session changes) require an authenticated caller with the right permission.
- **Observed** Every servlet is a plain `@WebServlet`, and none checks authentication or roles (for example [BenchmarkTest00006.java:27](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L27), [BenchmarkTest00003.java:27](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L27)). No `@WebFilter` exists under `src/main/java`. `src/main/webapp/WEB-INF/` has no `web.xml`, and the descriptors there (`jspweb.xml`, `benchmark-servlet.xml`) contain no `security-constraint` or `login-config`. Most servlets map `doGet` to `doPost`, so a plain link or image tag can trigger them. This is consistent with the project's purpose as a scanner target.
- **Impact** Anonymous clients, and through CSRF any visitor's browser, can use SRV-01 to SRV-05 directly. They can also append without limit to the shared `testfiles/passwordFile.txt` (00003, 00005, 00009, 00054), which fills the disk.
- **Correction** If the application is ever deployed outside an isolated test network, put it behind authentication: a container `security-constraint` or a servlet filter. Limit the state-changing endpoints to POST with CSRF protection.

### SRV-07 · Medium · Security / Input validation · Confirmed · New

**XPath injection into the employee lookup**

- **Expected** XPath expressions must not be built from raw input. Use XPath variables (`XPathVariableResolver`) or strict validation.
- **Observed** The `BenchmarkTest00207` header is URL-decoded, passed unchanged through a Base64 encode/decode round trip, and concatenated into `"/Employees/Employee[@emplid='" + bar + "']"` ([BenchmarkTest00207.java:53-75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L53-L75)). The result is returned without encoding ([BenchmarkTest00207.java:77](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L77)).
- **Impact** A value such as `' or '1'='1` returns records other than the requested one. With `string()`/`substring()` probes, an attacker can pull out the whole `employees.xml` document, which holds names, ages and email addresses. Rated Medium rather than High because the exposure is limited to this one read-only file.
- **Correction** Bind `emplid` with an `XPathVariableResolver` (`[@emplid=$id]`) or require it to be numeric. HTML-encode the result.

### SRV-08 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Sensitive value hashed with unsalted MD5 and stored**

- **Expected** Passwords and other secrets must be stored with a slow, salted function such as PBKDF2, bcrypt or Argon2. MD5 must not be used for security (OWASP Password Storage Cheat Sheet).
- **Observed** The algorithm comes from `hashAlg1` ([BenchmarkTest00003.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L71)), and `src/main/resources/benchmark.properties` line 4 sets it to `MD5`. The cookie value labelled "Sensitive value" is hashed with no salt and appended to `testfiles/passwordFile.txt` ([BenchmarkTest00003.java:87-99](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L87-L99)). The response also echoes the plaintext ([BenchmarkTest00003.java:101-109](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L101-L109)).
- **Impact** Anyone who can read `passwordFile.txt` (for example through SRV-03) can reverse the stored values quickly with rainbow tables or GPU brute force.
- **Correction** Use PBKDF2WithHmacSHA256 with a random per-value salt and a high iteration count, or bcrypt or Argon2. Set a strong default algorithm in `benchmark.properties`.

### SRV-09 · Medium · Security / Secrets and sensitive data · Confirmed · New

**Sensitive value encrypted with DES**

- **Expected** Use an authenticated modern cipher such as AES-GCM with a key of at least 128 bits. DES (56-bit key) is broken.
- **Observed** The servlet uses `Cipher.getInstance("DES/CBC/PKCS5Padding")` with a `KeyGenerator.getInstance("DES")` key ([BenchmarkTest00005.java:63-69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L63-L69)). The header value is encrypted and appended to `passwordFile.txt` ([BenchmarkTest00005.java:86-98](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L86-L98)). The key is generated per request and then thrown away, so the stored data can never be decrypted legitimately either. BenchmarkTest00054 does the same job correctly with AES/GCM.
- **Impact** Stored ciphertexts can be recovered by brute-forcing the key. There is also no integrity protection.
- **Correction** Use AES/GCM/NoPadding with a 12-byte random IV from `SecureRandom.nextBytes`, and a managed, persistent key as in 00054. `generateSeed` should not be used for IVs.

### SRV-10 · Medium · Security / Identity and access rights · Confirmed · New

**Predictable or low-entropy remember-me tokens**

- **Expected** Authentication tokens must come from a CSPRNG with at least 128 bits of entropy (OWASP Session Management Cheat Sheet).
- **Observed** BenchmarkTest00023 creates the `rememberMe00023` value from `new java.util.Random().nextFloat()` ([BenchmarkTest00023.java:47-48](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L47-L48)). That generator is not cryptographic and gives about 24 bits. BenchmarkTest00010 uses `SecureRandom`, but `nextInt(99)` leaves only 99 possible values ([BenchmarkTest00010.java:63-64](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L63-L64)). Both servlets also print the token in the response body ([BenchmarkTest00010.java:100-107](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L100-L107), [BenchmarkTest00023.java:84-91](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L84-L91)).
- **Impact** Here the token is only compared with a value in the same session, so it adds no access by itself. Any reuse of this pattern as a real remember-me credential, though, would let an attacker guess tokens: 99 tries for 00010, or prediction of `java.util.Random` output for 00023.
- **Correction** Generate 16 or more bytes with `SecureRandom.nextBytes` and encode them in Base64url. Do not echo the token in the page.

### SRV-11 · Medium · Security / Input validation · Confirmed · New

**Trust boundary violation: a client-chosen session attribute name**

- **Expected** Untrusted data must not choose which session attributes the server writes.
- **Observed** The `BenchmarkTest00004` cookie value is used as the attribute *name* in `request.getSession().setAttribute(param, "10340")` ([BenchmarkTest00004.java:68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00004.java#L68)).
- **Impact** A client can overwrite any attribute in its own session. For example, it can set `rememberMe00010` to `10340` and then send the cookie `rememberMe00010=10340` to BenchmarkTest00010, which passes that servlet's "Welcome back" check ([BenchmarkTest00010.java:81-83](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L81-L83)) without the issued token. Any code that trusts session attributes for authorization would be bypassed the same way.
- **Correction** Use a fixed attribute name, or check the name against an allow-list of known keys.

### SRV-12 · Low · Security / Secrets and sensitive data · Confirmed · New

**Stack traces and SQL errors sent to the client**

- **Expected** Error responses must not reveal internal details such as stack traces, SQL or file paths.
- **Observed** Crypto failures call `e.printStackTrace(response.getWriter())` ([BenchmarkTest00005.java:118](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L118), and six times in [BenchmarkTest00054.java:133-163](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L133-L163)). `DatabaseHelper.hideSQLErrors` is `false` (`src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java` line 42), so SQL exceptions in 00008 and 00052 are rethrown to the container ([BenchmarkTest00008.java:61-64](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L61-L64)). The path-traversal servlets return `e.getMessage()`, which includes the absolute path ([BenchmarkTest00001.java:87-94](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L87-L94)).
- **Impact** The errors reveal the stack, library versions, server paths and SQL syntax, which makes exploiting SRV-02 and SRV-03 easier.
- **Correction** Log exceptions on the server and return a generic message. Set `hideSQLErrors` to `true`.

### SRV-13 · Low · Security / Secrets and sensitive data · Confirmed · New

**Cookie created without the Secure flag**

- **Expected** Cookies must have `Secure` set so they are never sent over plain HTTP.
- **Observed** BenchmarkTest00087 creates `SomeCookie` with `cookie.setSecure(false)` ([BenchmarkTest00087.java:92](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L92)). `HttpOnly` is set.
- **Impact** The cookie travels in clear text on any HTTP request to the path, so a network attacker can read or inject it. The value is not sensitive here, which is why this is rated Low.
- **Correction** Call `setSecure(true)`, as BenchmarkTest00016 does ([BenchmarkTest00016.java:71](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00016.java#L71)).

## Coverage and limitations

- **Files** 22 in scope: 22 read in full, 0 sampled, 0 not read. For 16 files, lines 1–26 (the standard GPL header and six `javax.servlet` imports) were checked by matching their import count instead of a line-by-line read. The helpers `SeparateClassRequest.java`, part of `Utils.java` and `DatabaseHelper.java`, `benchmark.properties` and `employees.xml` were read as evidence.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- **Servlets with no finding** (traced from source to sink):
  - 00051 and 00052: `SeparateClassRequest.getTheValue` always returns the constant `"bar"`.
  - 00063, 00097 and 00138: the ternary `(7*18)+106 > 200` is always true, so `bar` is a constant.
  - 00116: `bar` is read back from `keyA` (`"a_Value"`).
  - 00147: after `remove(0)`, `get(1)` returns `"moresafe"`.
  - 00016: the `Secure` and `HttpOnly` cookie flags are set, and the value is HTML-encoded.
  - 00054: AES-GCM with a 128-bit tag.
  - 00009: SHA-384. This is acceptable as a digest, but like 00003 it is not a password KDF.
- **Not run**: no dynamic test, build or exploit was run, so every finding comes from static tracing only. Dependency versions (ESAPI, commons-codec, the JDBC/LDAP libraries in `pom.xml`) were not reviewed. Secret scanning was not in scope for this file list.
- **Notes outside scope (unrated)**:
  - Quality: `FileWriter` in 00003/00005/00009/00054 is not closed in `finally`.
  - Quality: 00012 and 00138 dereference `attr2` without a null check.
  - Quality: no test in `src/test` covers these servlets; the only test file is `SonarReportTest.java`.
  - 00001 and 00063 write the client-controlled file name to `System.out` unescaped, which allows log forging.
  - Several `doGet` handlers set the cookie domain from the request's `Host` header.
  - 00116 writes the XML text content without encoding. The data comes from a bundled file, not from the client.
- **Traceability of sensitive actions**: no audit trail exists for command execution, file writes or session changes. The only logging is `System.out` on errors. No separate finding was raised because these servlets perform no rights changes, exports or deletions.
- **Stated intent**: the README says the vulnerabilities are deliberate test cases for AST tools. That does not close any finding, but the corrections only matter if the application is deployed anywhere reachable.
