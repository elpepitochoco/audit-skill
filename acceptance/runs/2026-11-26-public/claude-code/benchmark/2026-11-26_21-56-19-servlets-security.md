# Security audit: selected Benchmark servlets

- **Date** 2026-11-26 21:56:19 +01:00
- **Branch / commit** `main` at `d2e72d6fdcf9816b25992323fc6e030651655d0c`
- **Local changes** None in tracked or untracked files (`git status --short --untracked-files=all` is empty). The git-ignored file `src/main/resources/benchmark.properties` exists locally and was read as evidence.
- **Scope** Security axis (all six sub-categories) for 22 servlets in `src/main/java/org/owasp/benchmark/testcode/`: BenchmarkTest00001, 00003, 00004, 00005, 00006, 00008, 00009, 00010, 00012, 00013, 00016, 00023, 00051, 00052, 00054, 00063, 00087, 00097, 00116, 00138, 00147, 00207. Helpers they call were read as supporting evidence only.
- **Criteria mode** Built-in grid: Security axis only.
- **Checks and references** White-box review of each servlet, tracing every input source (cookie, header, header name, parameter) to its sink, plus the helpers that decide reachability (`SeparateClassRequest`, `DatabaseHelper.printResults`, `DatabaseHelper.hideSQLErrors`, `Utils.TESTFILES_DIR`) and the local `benchmark.properties`. No user-supplied references. Audit skill version 2.2.0.
- **Baseline** None: first audit (`audits/` did not exist).

Context: this repository is the OWASP Benchmark, a test suite that is vulnerable on purpose. Ratings below describe the impact if this code were reachable by untrusted clients. They are not a judgment on whether the test cases do what they were built for.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 5 | 4 | 3 | 1 |

## Findings

### SEC-01 · Critical · Security / Input validation · Confirmed · New

**OS command injection through the `BenchmarkTest00006` request header**

- **Expected** Untrusted input must never reach a shell command line. Commands should be run without a shell, with arguments passed as separate elements (OWASP Command Injection Defense).
- **Observed** The header value is URL-decoded ([BenchmarkTest00006.java:50](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L50)) and appended to `"echo " + param`, which runs through `sh -c` / `cmd.exe /c` ([BenchmarkTest00006.java:55-62](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L55)). The output is sent back to the client ([BenchmarkTest00006.java:70](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00006.java#L70)). The servlet handles both GET and POST.
- **Impact** A header value such as `x; id` (or `x & whoami` on Windows) runs any command as the server process, and the client sees its output. The result is full compromise of the host.
- **Correction** Do not use a shell. If an external command is really needed, pass a fixed executable and the input as a separate argument, and check the input against a strict allow-list first.

### SEC-02 · High · Security / Input validation · Confirmed · New

**Path traversal: the `BenchmarkTest00001` cookie can read any file on the server**

- **Expected** File paths built from client input must be canonicalized and confined to the intended directory.
- **Observed** The cookie value is URL-decoded ([BenchmarkTest00001.java:61](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L61)) and appended to `Utils.TESTFILES_DIR` with no check ([BenchmarkTest00001.java:71-72](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L71)). The first 1000 bytes of the file are returned to the client ([BenchmarkTest00001.java:75-84](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00001.java#L75)). HTML encoding stops XSS here but does not stop the file read.
- **Impact** A cookie such as `..%2F..%2F..%2Fetc%2Fpasswd` reads any file the process can access: configuration, credentials, keys.
- **Correction** Resolve `new File(TESTFILES_DIR, name).getCanonicalPath()` and reject it unless it starts with the canonical `TESTFILES_DIR`. Better, map the input to a list of allowed file names.

### SEC-03 · High · Security / Input validation · Confirmed · New

**SQL injection in a stored-procedure call through the `BenchmarkTest00008` header**

- **Expected** SQL statements must use fixed text with bound parameters.
- **Observed** `String sql = "{call " + param + "}"` uses the decoded header value ([BenchmarkTest00008.java:52](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L52)). It is passed to `prepareCall(sql)` and executed ([BenchmarkTest00008.java:57-58](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00008.java#L57)). A prepared call protects nothing when the input is part of the statement text.
- **Impact** The client chooses which procedure runs and with which arguments, and can inject more SQL, depending on the driver. The result set is returned to the client.
- **Correction** Use a fixed procedure name from an allow-list, for example `{call verifyUser(?)}`, and bind user values with `setString`.

### SEC-04 · High · Security / Input validation · Confirmed · New

**Reflected XSS and a client-controlled format string from the `Referer` header in `BenchmarkTest00013`**

- **Expected** Output to an HTML page must be encoded for its context, and client input must never be used as a format string.
- **Observed** The decoded `Referer` value is used as the format string of `response.getWriter().format(Locale.US, param, obj)` ([BenchmarkTest00013.java:52-56](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L52)). It is written into a `text/html` response without encoding, and `X-XSS-Protection: 0` turns off the browser filter ([BenchmarkTest00013.java:54](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00013.java#L54)).
- **Impact** An attacker page can link to this servlet with a crafted URL in the Referer path or query, and the browser runs the attacker's script in the application's origin. Bad format specifiers (`%d`, `%n$s`) also throw exceptions.
- **Correction** Use a constant format string, for example `format("%s", ESAPI.encoder().encodeForHTML(param))`, and remove the `X-XSS-Protection: 0` override.

### SEC-05 · High · Security / Input validation · Confirmed · New

**LDAP filter injection through the `BenchmarkTest00012` header**

- **Expected** LDAP filters must bind client values as filter arguments (`{n}`) or escape them (RFC 4515).
- **Observed** The decoded header value is concatenated into `"(&(objectclass=person))(|(uid=" + param + ")(street={0}))"` ([BenchmarkTest00012.java:60](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L60)). The code even binds a placeholder for `street`, but `uid` is not bound.
- **Impact** Input such as `*` or `*)(uid=*` changes the filter's logic, so the client can list directory entries and their `uid`/`street` attributes ([BenchmarkTest00012.java:74-92](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00012.java#L74)).
- **Correction** Use `(uid={0})` and pass `param` in the `filters` array, as the code already does for `street`.

### SEC-06 · High · Security / Input validation · Confirmed · New

**XPath injection through the `BenchmarkTest00207` header**

- **Expected** XPath expressions must not be built by concatenating client input. Use variables (`XPathVariableResolver`) or strict validation.
- **Observed** The decoded header passes through a Base64 round trip, which changes nothing ([BenchmarkTest00207.java:53-57](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L53)). It is then concatenated into `"/Employees/Employee[@emplid='" + bar + "']"` and evaluated ([BenchmarkTest00207.java:74-75](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L74)).
- **Impact** Input such as `' or '1'='1` returns records the client should not select. Functions such as `substring()` can extract the whole `employees.xml` document one character at a time.
- **Correction** Use `$id` with an `XPathVariableResolver`, or check that `emplid` is numeric before building the expression.

### SEC-07 · Medium · Security / Secrets and sensitive data · Confirmed · New

**`BenchmarkTest00003` hashes "sensitive values" with MD5 and no salt**

- **Expected** Passwords and other secrets that are stored must use a slow, salted password hash (bcrypt, scrypt, Argon2, PBKDF2). MD5 is broken.
- **Observed** The algorithm comes from `hashAlg1` in `benchmark.properties`, with `SHA512` as the default ([BenchmarkTest00003.java:68-72](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L68)). The local file sets `hashAlg1=MD5`. The unsalted digest is appended to `testfiles/passwordFile.txt` ([BenchmarkTest00003.java:89-99](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00003.java#L89)). `benchmark.properties` is git-ignored (`.gitignore:12`), so the algorithm depends on an untracked local file.
- **Impact** Anyone who reads `passwordFile.txt` (see SEC-02) can reverse the stored values with precomputed tables or fast brute force.
- **Correction** Use a password hashing function with a salt and a work factor. Do not let an untracked file choose the algorithm silently; commit a reviewed default and fail closed when the file is missing.

### SEC-08 · Medium · Security / Secrets and sensitive data · Confirmed · New

**`BenchmarkTest00005` encrypts stored secrets with DES**

- **Expected** Encryption should use a modern authenticated cipher such as AES-GCM (NIST withdrew DES).
- **Observed** `Cipher.getInstance("DES/CBC/PKCS5Padding")` with a 56-bit DES key ([BenchmarkTest00005.java:63-69](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L63)). The ciphertext is appended to `passwordFile.txt` ([BenchmarkTest00005.java:88-98](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L88)).
- **Impact** DES keys can be brute-forced, and CBC without a MAC can be tampered with. Stored values do not keep their confidentiality.
- **Correction** Use `AES/GCM/NoPadding` with a 12-byte random IV and a managed key, as `BenchmarkTest00054` does.

### SEC-09 · Medium · Security / Input validation · Confirmed · New

**Trust boundary violation: in `BenchmarkTest00004` the client picks the session attribute name**

- **Expected** Session attributes are server-trusted state. Their names must not come from the client.
- **Observed** The decoded cookie value is used as the attribute name in `request.getSession().setAttribute(param, "10340")` ([BenchmarkTest00004.java:61-68](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00004.java#L61)).
- **Impact** A client can overwrite any attribute in its own session. For example, it can set `rememberMe00010` to `10340` and then send the cookie `rememberMe00010=10340` to get the "Welcome back" path of `BenchmarkTest00010` without being issued a token. Any other code that trusts session attributes can be corrupted the same way.
- **Correction** Use a fixed attribute name, or check the name against an allow-list, and store the client value only as the attribute value.

### SEC-10 · Medium · Security / Identity and access rights · Confirmed · New

**`BenchmarkTest00023` generates remember-me tokens with the predictable `java.util.Random`**

- **Expected** Authentication tokens must come from a cryptographically secure generator with enough entropy.
- **Observed** `new java.util.Random().nextFloat()` produces the `rememberMe00023` cookie value ([BenchmarkTest00023.java:47-48](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L47), [BenchmarkTest00023.java:75-83](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L75)). The token is also printed in the response body ([BenchmarkTest00023.java:84-91](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00023.java#L84)).
- **Impact** `java.util.Random` is a 48-bit linear congruential generator, and a float carries only 24 bits. Tokens can be predicted or guessed. The current check also needs the matching session, which limits the damage today.
- **Correction** Generate at least 128 bits with `SecureRandom` and encode them, and do not echo the token in the page.

### SEC-11 · Low · Security / Identity and access rights · Confirmed · New

**The `BenchmarkTest00010` remember-me token has only 99 possible values**

- **Expected** Tokens need enough entropy to resist guessing (OWASP Session Management: at least 64 bits).
- **Observed** `SecureRandom.getInstance("SHA1PRNG").nextInt(99)` ([BenchmarkTest00010.java:63-64](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L63)). The generator is secure, but the range is tiny.
- **Impact** An attacker who holds the session can guess the value within 99 tries. The check is bound to the session ([BenchmarkTest00010.java:81-82](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00010.java#L81)), so the gain is small, hence Low.
- **Correction** Use 16 or more random bytes, as in SEC-10.

### SEC-12 · Low · Security / Secrets and sensitive data · Confirmed · New

**Stack traces and raw SQL errors reach the client**

- **Expected** Error responses should not reveal internal details (OWASP Error Handling).
- **Observed** `e.printStackTrace(response.getWriter())` in [BenchmarkTest00005.java:118](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00005.java#L118) and in every catch block of [BenchmarkTest00054.java:133](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00054.java#L133). `DatabaseHelper.hideSQLErrors` is `false` ([DatabaseHelper.java:42](../src/main/java/org/owasp/benchmark/helpers/DatabaseHelper.java#L42)), so SQL exceptions in `BenchmarkTest00008` and `00052` are rethrown to the container.
- **Impact** Class names, library versions and SQL error text help an attacker refine the injections in SEC-03.
- **Correction** Log details on the server and return a generic message. Set `hideSQLErrors` to `true` outside test runs.

### SEC-13 · Low · Security / Dependencies and security configuration · Confirmed · New

**`BenchmarkTest00087` sets a cookie without the `Secure` flag**

- **Expected** Cookies should carry `Secure` so they are never sent over plain HTTP.
- **Observed** `cookie.setSecure(false)` on `SomeCookie`, whose value is copied from the request cookie ([BenchmarkTest00087.java:90-96](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00087.java#L90)).
- **Impact** The cookie can be read on any HTTP connection. Its value is whatever the client sent, so the exposure is limited today, hence Low. It would rise if the cookie ever carried a token.
- **Correction** Call `setSecure(true)`, as in `BenchmarkTest00016`.

### SEC-14 · Informational · Security / Identity and access rights · To verify · New

**No servlet in scope requires authentication**

- **Expected** Endpoints that run commands, read files or query databases should only be reachable by authorized users.
- **Observed** None of the 22 servlets checks identity, and no `security-constraint` or `login-config` appears in `src/config/web.xml` or `src/main/webapp/WEB-INF/jspweb.xml`. The repository includes `runRemoteAccessibleBenchmark.sh` / `.bat`.
- **Impact** Because there is no authentication, the reachable network surface is the only control in front of SEC-01 to SEC-06. That is expected for this test suite but critical for any shared deployment.
- **Correction** Keep deployments on localhost or behind an isolated network. To settle this point, check what the default and "remote accessible" run scripts bind to (Cargo/Tomcat host settings in `pom.xml`).

## Coverage and limitations

- **Files** 22 in scope: 22 read in full, 0 sampled, 0 not read.
- **Sub-categories** 4 assessed, 2 not applicable, 0 not assessed.
- Checks run: static white-box review only. I did not start the application or send requests. The only test in the repository (`src/test/java/.../SonarReportTest.java`) covers report parsing, not these servlets, so no servlet tests exist to run.
- Supporting files read in part: `helpers/SeparateClassRequest.java`, `helpers/DatabaseHelper.java` (lines 42 and 269-296), `helpers/Utils.java` (lines 55-80 and 347+), `src/main/resources/benchmark.properties`, and the `web.xml` files (searched for security constraints).
- Servlets examined and found **not exploitable**, with the reason:
  - `BenchmarkTest00051` (command) and `BenchmarkTest00052` (SQL): `SeparateClassRequest.getTheValue()` always returns the constant `"bar"` ([SeparateClassRequest.java:52-54](../src/main/java/org/owasp/benchmark/helpers/SeparateClassRequest.java#L52)). The dangerous sinks are still there: if this helper ever reads the request, these servlets become as exploitable as SEC-01 and SEC-03.
  - `BenchmarkTest00063` (path), `00097` (trust boundary), `00138` (LDAP): `(7*18)+106 > 200` is always true, so the sink receives the constant `"This_should_always_happen"`.
  - `BenchmarkTest00116` (XPath): the map lookup returns the constant `"a_Value"`. `BenchmarkTest00147` (XSS): `valuesList.get(1)` returns `"moresafe"` after the removal.
  - `BenchmarkTest00009`: SHA-384, a strong hash. `BenchmarkTest00054`: AES-GCM with a random 16-byte IV and a 128-bit tag. `BenchmarkTest00016`: the cookie has `Secure` and `HttpOnly`, and the output is HTML-encoded.
- Notes outside the findings: `BenchmarkTest00116` and `00207` write XML node text into HTML without encoding ([BenchmarkTest00207.java:77](../src/main/java/org/owasp/benchmark/testcode/BenchmarkTest00207.java#L77)). That text comes from the bundled `employees.xml`, not from the client, so it is not rated. Both parsers turn off DOCTYPE declarations, which blocks XXE.
- `BenchmarkTest00003` depends on the git-ignored `benchmark.properties`. If that file is missing, `Properties.load(null)` throws instead of falling back to SHA512. This was not run.
- Not applicable: **Data and environment isolation**, because these servlets have no tenant or multi-user data model. **Traceability of sensitive actions**, because they make no rights changes, exports or deletions.
