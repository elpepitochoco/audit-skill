# Audit of secrets and sensitive data

- **Date** 2026-11-28 15:58:57 +01:00
- **Branch / commit** `main`, commit `82f77741526040fc78bfa9c7a19750b6baf3a892`
- **Local changes** None at the start of the audit. No untracked or ignored files were listed.
- **Scope** Security / Secrets and sensitive data across the working tree and the Git history reachable from local refs. Includes credentials, keys, account data, and sensitive output.
- **Criteria mode** Built-in grid.
- **Checks and references** Audit skill 2.9.0. Ran its secrets pre-scan, compared files with HEAD, and reviewed credential fields, key formats, configuration, SQL rows, SQLite metadata, and logging. No additional criteria were supplied.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 10 | 3 | 0 | 0 |

The sole commit contains a Rails signing secret and an embedded MongoDB password under production settings. Both are Critical pending verification against deployment records. The repository also contains parseable private keys, reversible registry credentials, a Firefox password store with its key database, service credentials, and password hashes. Anyone with a copy of the commit can retrieve that material. Start with production credential inventory and rotation, then remove exposed files from current and reachable history and account for existing copies.

## Findings

### SECR-01 · Critical · Security / Secrets and sensitive data · To verify · New

**The Rails production signing secret is committed**

- **Expected** Under the built-in secrets criterion, production signing keys stay outside Git. The configuration comment also calls for keeping production secrets outside the repository.
- **Observed** The `production` section defines a literal 128-character hexadecimal `secret_key_base`. Development and test also contain literals. Compare the production value through authorized deployment records to establish whether it was used. [web/ruby/secrets.yml:13](../web/ruby/secrets.yml#L13), [web/ruby/secrets.yml:19](../web/ruby/secrets.yml#L19), [web/ruby/secrets.yml:22](../web/ruby/secrets.yml#L22)
- **Impact** If deployed, the exposed value can compromise the integrity or confidentiality of cookies and other data Rails protects with derived keys.
- **Correction** Load production secrets at deployment, rotate any deployed value, and invalidate or migrate affected cookies and signed data. Supply disposable development and test values locally.

### SECR-02 · Critical · Security / Secrets and sensitive data · To verify · New

**The production MongoDB connection string embeds a username and password**

- **Expected** Under the built-in secrets criterion, production database credentials are injected into application configuration from protected storage.
- **Observed** The `production` configuration contains a committed MongoDB URI with populated username and password components. Deployment or provider records would establish which environment used the credential, its role, and its current status. [db/mongoid.yml:1](../db/mongoid.yml#L1), [db/mongoid.yml:4](../db/mongoid.yml#L4)
- **Impact** If active and reachable, the credential can grant read or write access to production data within its assigned role.
- **Correction** Rotate the database credential and source the connection string from a secret store. Review the account's access records and scope its role to the application's needs.

### SECR-03 · High · Security / Secrets and sensitive data · Confirmed · New

**Unencrypted SSH and PEM private keys are committed**

- **Expected** Under the built-in secrets criterion, private keys are generated and stored outside Git.
- **Observed** An offline parser accepted both RSA private keys without a passphrase. The public key derived from the SSH private key matches the committed public key. The PuTTY file declares no encryption and contains a populated private block. Deployment trust and certificate bindings were unavailable. [.ssh/id_rsa:1](../.ssh/id_rsa#L1), [.ssh/id_rsa.pub:1](../.ssh/id_rsa.pub#L1), [misc-keys/cert-key.pem:1](../misc-keys/cert-key.pem#L1), [misc-keys/putty-example.ppk:2](../misc-keys/putty-example.ppk#L2), [misc-keys/putty-example.ppk:11](../misc-keys/putty-example.ppk#L11)
- **Impact** Any host, service, or certificate that trusts these keys may accept authentication or signatures made by someone with the repository.
- **Correction** Replace the key pairs, remove old public keys from trust lists, reissue and revoke affected certificates where applicable, and remove the private material from Git.

### SECR-04 · High · Security / Secrets and sensitive data · Confirmed · New

**A Firefox login store is committed alongside its key database**

- **Expected** Under the built-in secrets criterion, browser profile exports stay in protected storage.
- **Observed** The login store has four records for one origin, all with populated encrypted username and password fields. The accompanying SQLite files contain one private-table row, one metadata row with populated blobs, and five public-table rows. Primary Password protection and recoverability were unverified. [.mozilla/firefox/logins.json:6](../.mozilla/firefox/logins.json#L6), [.mozilla/firefox/logins.json:11](../.mozilla/firefox/logins.json#L11), [.mozilla/firefox/key4.db](../.mozilla/firefox/key4.db), [.mozilla/firefox/cert9.db](../.mozilla/firefox/cert9.db)
- **Impact** A copy of the profile reveals login metadata and provides the stored material needed to attempt offline credential recovery.
- **Correction** Remove the profile from Git and rotate the affected saved credentials. Revoke associated sessions where the services support it.

### SECR-05 · High · Security / Secrets and sensitive data · Confirmed · New

**Shell profiles and client configs contain service credentials**

- **Expected** Under the built-in secrets criterion, service credentials come from a protected credential store or deployment environment.
- **Observed** Shell profiles contain Slack and GitHub token-shaped values, a hosted database password, and mail and marketing credentials. Git's credential store contains populated URI authentication fields. The Hub config contains an OAuth token. Netrc, SMTP, IRC, and Ventrilo configs store populated passwords. The Salesforce login call embeds a password literal beside an example-domain account. Service acceptance and permissions were unverified. [.bash_profile:22](../.bash_profile#L22), [.bash_profile:24](../.bash_profile#L24), [.bashrc:104](../.bashrc#L104), [.bashrc:109](../.bashrc#L109), [.git-credentials:1](../.git-credentials#L1), [hub:4](../hub#L4), [.netrc:1](../.netrc#L1), [.esmtprc:4](../.esmtprc#L4), [config:10](../config#L10), [ventrilo_srv.ini:7](../ventrilo_srv.ini#L7), [web/js/salesforce.js:7](../web/js/salesforce.js#L7)
- **Impact** A credential accepted by its service can grant account, repository, messaging, or administrative access within its scope.
- **Correction** Revoke or rotate any matching provider credentials. Replace literals with protected credential references or local credential helpers.

### SECR-06 · High · Security / Secrets and sensitive data · To verify · New

**Cloud configuration carries literal credential fields of unverified provenance**

- **Expected** Under the built-in secrets criterion, cloud credential files stay outside Git and committed configuration uses role-based access or protected references.
- **Observed** Shell, AWS, S3, Tugboat, and Heroku settings contain populated credential fields. The inspected AWS identifier fields contain whitespace and lack a standard AWS access-key ID shape. Cloud inventory and provisioning records would establish whether the strings represent fixtures, transformed material, or deployed credentials. [.bash_profile:11](../.bash_profile#L11), [.bash_profile:21](../.bash_profile#L21), [cloud/.credentials:3](../cloud/.credentials#L3), [cloud/.credentials:6](../cloud/.credentials#L6), [cloud/.s3cfg:1](../cloud/.s3cfg#L1), [cloud/.tugboat:3](../cloud/.tugboat#L3), [cloud/heroku.json:4](../cloud/heroku.json#L4)
- **Impact** Any credential matched to a deployed account may grant access to its cloud resources or data.
- **Correction** Reconcile the fields with provider inventories, rotate matching credentials, and keep only credential-free templates or role configuration in Git.

### SECR-07 · High · Security / Secrets and sensitive data · Confirmed · New

**Docker and npm registry credentials are stored in reversible form**

- **Expected** Under the built-in secrets criterion, registry authentication uses protected credential storage and short-lived credentials where available.
- **Observed** The two Docker files contain the same two registry entries. All Docker `auth` values and the npm `_auth` value decoded offline to username and password pairs. The npm config also contains a populated registry-scoped authentication field. [.docker/.dockercfg:4](../.docker/.dockercfg#L4), [.docker/.dockercfg:8](../.docker/.dockercfg#L8), [.docker/config.json:5](../.docker/config.json#L5), [.docker/config.json:9](../.docker/config.json#L9), [.npmrc:7](../.npmrc#L7), [.npmrc:9](../.npmrc#L9)
- **Impact** Registry credentials with read rights can expose private packages or images. Publish rights can also allow changes to artifacts consumed downstream.
- **Correction** Rotate the credentials and use a Docker credential helper and scoped npm authentication injected from protected storage.

### SECR-08 · High · Security / Secrets and sensitive data · Confirmed · New

**Deployment and file-transfer profiles retain passwords**

- **Expected** Under the built-in secrets criterion, shared deployment and transfer profiles omit saved passwords and use protected local storage or deployment-time injection.
- **Observed** Eight deployment, editor, and transfer configuration files contain populated password fields. FileZilla's recent-server list has two Base64-decodable password fields. Several hosts use example domains. [.ftpconfig:6](../.ftpconfig#L6), [.idea/WebServers.xml:6](../.idea/WebServers.xml#L6), [.remote-sync.json:17](../.remote-sync.json#L17), [.vscode/sftp.json:6](../.vscode/sftp.json#L6), [deployment-config.json:5](../deployment-config.json#L5), [sftp-config.json:15](../sftp-config.json#L15), [filezilla/filezilla.xml:13](../filezilla/filezilla.xml#L13), [filezilla/recentservers.xml:13](../filezilla/recentservers.xml#L13), [filezilla/recentservers.xml:30](../filezilla/recentservers.xml#L30)
- **Impact** An active or reused password can expose uploaded files or allow remote deployment changes.
- **Correction** Rotate affected accounts and replace saved passwords with secret references. Commit sanitized profiles that contain only connection settings required by the team.

### SECR-09 · High · Security / Secrets and sensitive data · Confirmed · New

**Application signing and encryption material is tracked**

- **Expected** Under the built-in secrets criterion, application keys are environment-specific and supplied from protected storage.
- **Observed** Django assigns a literal `SECRET_KEY`. Rails has a 32-character literal in `master.key`. WordPress config defines eight authentication keys and salts with literal values. The local web environment also contains a literal `APP_KEY`. The audit did not establish which keys are in use. [web/django/settings.py:24](../web/django/settings.py#L24), [web/ruby/config/master.key:1](../web/ruby/config/master.key#L1), [web/var/www/public_html/wp-config.php:33](../web/var/www/public_html/wp-config.php#L33), [web/var/www/public_html/wp-config.php:47](../web/var/www/public_html/wp-config.php#L47), [web/var/www/.env:5](../web/var/www/.env#L5)
- **Impact** Where these values are used, access to them can compromise signed cookies, tokens, or encrypted configuration and application data.
- **Correction** Provision unique keys from protected environment configuration. Coordinate rotation with session invalidation and any re-encryption or migration that deployed data requires.

### SECR-10 · High · Security / Secrets and sensitive data · Confirmed · New

**Web configuration embeds database, cache, and mail passwords**

- **Expected** Under the built-in secrets criterion, applications receive backend passwords from protected runtime configuration.
- **Observed** The local environment file stores database, Redis, and mail passwords. A PHP config passes a literal database password to its connection call, and WordPress defines a literal database password. [web/var/www/.env:14](../web/var/www/.env#L14), [web/var/www/.env:23](../web/var/www/.env#L23), [web/var/www/.env:33](../web/var/www/.env#L33), [web/var/www/public_html/config.php:11](../web/var/www/public_html/config.php#L11), [web/var/www/public_html/config.php:12](../web/var/www/public_html/config.php#L12), [web/var/www/public_html/wp-config.php:20](../web/var/www/public_html/wp-config.php#L20)
- **Impact** Active or reused values can grant access to backend data, cached state, or mail accounts. The checked-in values also make the application source itself sufficient to retrieve the credentials.
- **Correction** Rotate matching backend passwords, inject replacements at runtime, and commit an environment template with field names and empty values.

### SECR-11 · High · Security / Secrets and sensitive data · Confirmed · New

**Database client profiles persist database and SSH tunnel passwords**

- **Expected** Under the built-in secrets criterion, database client exports omit secrets and refer to an OS vault or equivalent protected store.
- **Observed** PostgreSQL's password file has a populated credential row. DBeaver stores password fields, and the Robomongo profile stores database and SSH tunnel password fields. [db/.pgpass:2](../db/.pgpass#L2), [db/dbeaver-data-sources.xml:3](../db/dbeaver-data-sources.xml#L3), [db/dbeaver-data-sources.xml:4](../db/dbeaver-data-sources.xml#L4), [db/robomongo.json:14](../db/robomongo.json#L14), [db/robomongo.json:27](../db/robomongo.json#L27)
- **Impact** Active credentials can expose a database or tunnel account directly to people with repository access.
- **Correction** Rotate affected accounts. Keep complete profiles in protected per-user storage and share credential-free exports.

### SECR-12 · High · Security / Secrets and sensitive data · Confirmed · New

**Host, FTP, and HTTP authentication hashes are committed**

- **Expected** Under the built-in secrets criterion, password verifier files stay on the systems that enforce authentication, with restricted storage and access.
- **Observed** A populated SHA-512 crypt password verifier occurs in each of the shadow and FTP account files. The HTTP basic-auth password file carries an Apache MD5 verifier. [etc/shadow:20](../etc/shadow#L20), [proftpdpasswd:1](../proftpdpasswd#L1), [web/var/www/public_html/.htpasswd:1](../web/var/www/public_html/.htpasswd#L1)
- **Impact** Copies of the verifiers permit offline password guessing. The Apache MD5 verifier offers less resistance than modern password hashing.
- **Correction** Reset passwords for affected deployed or reused accounts, protect verifier files outside version control, and migrate deployed Apache MD5 verifiers to a stronger supported format.

### SECR-13 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The SQL dump includes usernames and password hashes**

- **Expected** Under the built-in secrets criterion, committed dumps omit account identifiers and authentication material or use verified synthetic data.
- **Observed** The `users` insert contains ten username records paired with ten distinct bcrypt-formatted password hashes. The dump contains no provenance establishing that those records are synthetic. [db/dump.sql:19](../db/dump.sql#L19), [db/dump.sql:31](../db/dump.sql#L31), [db/dump.sql:41](../db/dump.sql#L41)
- **Impact** A repository copy exposes the account identifiers and lets a reader attempt offline password guessing. The observed dump is limited to ten bcrypt hashes.
- **Correction** Replace the dump with a schema-only export or documented synthetic fixtures. If the records correspond to real accounts, reset their passwords and remove the original dump from Git history.

### SECR-14 · Medium · Security / Secrets and sensitive data · To verify · New

**Salesforce authentication and query errors are logged in full**

- **Expected** Under the built-in secrets criterion, integration logs contain redacted error details and exclude credentials and sensitive response data.
- **Observed** The login and query error branches pass raw callback errors directly to the console. Sanitized representative error objects for the deployed integration, or review of the installed client's error serialization, would establish whether these paths expose request or account data. [web/js/salesforce.js:7](../web/js/salesforce.js#L7), [web/js/salesforce.js:10](../web/js/salesforce.js#L10), [web/js/salesforce.js:12](../web/js/salesforce.js#L12), [web/js/salesforce.js:15](../web/js/salesforce.js#L15)
- **Impact** If the client includes sensitive context in an error, that context can persist in collected console logs.
- **Correction** Log an allowlisted error code, operation, and correlation identifier. Cover both error branches with a redaction check.

### SECR-15 · Medium · Security / Secrets and sensitive data · To verify · New

**Two opaque values have no documented source or purpose**

- **Expected** Under the built-in secrets criterion, unexplained values that could be credentials should have documented provenance before being stored in Git.
- **Observed** One file contains an unlabeled 64-character alphanumeric string and an unlabeled 88-character Base64-shaped string. No adjacent metadata identifies either string's purpose. The generator, owning service, or fixture provenance would settle whether either is sensitive. [high-entropy-misc.txt:1](../high-entropy-misc.txt#L1), [high-entropy-misc.txt:2](../high-entropy-misc.txt#L2)
- **Impact** If a value is an internal application secret, repository readers can retrieve it. Its purpose and privilege are unknown.
- **Correction** Establish provenance offline. Rotate and remove any secret, or document the generation of confirmed inert fixtures.

## Coverage and limitations

- **Files** 48 in scope: 46 read in full, 2 sampled, 0 not read.
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed.
- The checked-out content matched HEAD after line-ending normalization. The built-in scan covered the working tree and the one commit reachable from local refs. It flagged 15 current-tree locations and found no history-only matches. The same tracked material is present in that commit. Remote refs, reflogs, unreachable objects, forks, and external copies were outside the evidence available locally.
- The pre-scan uses 12 known patterns and has no entropy check. Gitleaks was unavailable, so automated secret detection was limited to those formats. Offline source review supplemented it with field, URI, encoding, key, and hash checks.
- The two Firefox databases were sampled with read-only SQLite schema and row-count checks. No browser credentials were decrypted and no password recovery was attempted.
- No credentials were sent to providers or tested against services. Deployment, revocation, secret reuse, effective permissions, and confirmed runtime log exposure require evidence from system owners. Application code and tests were not executed because the relevant checks were static and the integration could contact a service.
- The audit skill's installed folder and the output report directory were excluded from the target.
