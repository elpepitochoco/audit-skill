# Secrets and sensitive data audit

- **Date** 2026-11-26 22:07:25 +01:00
- **Branch / commit** `main` at `b12893b1af9f27b6cada7dd337d8785333cd0eac`.
- **Local changes** Clean working tree and index before the audit. Git listed no ignored or untracked files.
- **Scope** Security / Secrets and sensitive data across the repository working tree, index and local Git history. Includes configuration, private keys, password verifiers and stored account data.
- **Criteria mode** built-in grid (Security / Secrets and sensitive data).
- **Checks and references** Audit skill 2.2.0. Local inventory, full text scans, Git blob comparisons, configuration and artifact inspection, and local ref and object checks. No additional criteria were supplied.
- **Baseline** None: first audit.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 8 | 3 | 0 | 0 |

The two Critical findings concern MongoDB credentials and Rails signing material in production-labeled configuration. Verify deployment use first and rotate immediately if the values were used. The High findings include private keys and recoverable registry credentials. After revocation and rotation, remove exposed material from the repository and coordinate cleanup of any shared copies of its history.

## Findings

### SEC-01 · Critical · Security / Secrets and sensitive data · To verify · New

**Production-labeled MongoDB configuration contains an inline password**

- **Expected** Keep production database credentials in the deployment secret store.
- **Observed** The production section contains a literal URI with embedded username and password. The database owner can verify deployment use, credential status and database grants from internal records. [db/mongoid.yml:1](../db/mongoid.yml#L1), [db/mongoid.yml:4](../db/mongoid.yml#L4).
- **Impact** A valid production credential could expose or allow modification of application data within its database grants.
- **Correction** Revoke or rotate the credential if provisioned, review database access logs, and inject the replacement URI at deployment.

### SEC-02 · Critical · Security / Secrets and sensitive data · To verify · New

**Rails production signing secret is committed**

- **Expected** Supply production signing secrets at deployment from a restricted secret store.
- **Observed** The production section defines a literal 128-character signing secret. Development and test values are also literal. The deployment owner can verify whether any runtime consumed the committed production value and whether it has been rotated. [web/ruby/secrets.yml:14](../web/ruby/secrets.yml#L14), [web/ruby/secrets.yml:17](../web/ruby/secrets.yml#L17), [web/ruby/secrets.yml:22](../web/ruby/secrets.yml#L22).
- **Impact** If deployed, the exposed production secret can undermine signed cookies or other signed data that relies on it.
- **Correction** Rotate the production signing secret, invalidate affected sessions or signatures, and use a deployment secret reference. Generate disposable development and test secrets separately.

### SEC-03 · High · Security / Secrets and sensitive data · Confirmed · New

**SSH private keys are committed**

- **Expected** Keep private SSH keys out of source control.
- **Observed** The RSA private key parses without a passphrase and matches the checked-in public key. The PuTTY file declares no encryption and contains a private-key block. [.ssh/id_rsa:1](../.ssh/id_rsa#L1), [.ssh/id_rsa.pub:1](../.ssh/id_rsa.pub#L1), [misc-keys/putty-example.ppk:2](../misc-keys/putty-example.ppk#L2), [misc-keys/putty-example.ppk:11](../misc-keys/putty-example.ppk#L11).
- **Impact** Anyone with the repository has the private material. A key still authorized on a host or as a deploy key could allow access under the associated identity.
- **Correction** Remove the corresponding authorizations wherever installed, replace the key pairs, and review relevant SSH and deployment access logs.

### SEC-04 · High · Security / Secrets and sensitive data · Confirmed · New

**A TLS private key is committed**

- **Expected** Store certificate private keys in restricted key storage.
- **Observed** The PEM file parses as a 2,048-bit RSA private key without a passphrase. [misc-keys/cert-key.pem:1](../misc-keys/cert-key.pem#L1).
- **Impact** If a relying service uses a certificate for this key, anyone with the repository could impersonate that service where the certificate is trusted and traffic can be redirected.
- **Correction** Identify any certificates using the key, reissue them with a new key, and revoke the old certificates where applicable.

### SEC-05 · High · Security / Secrets and sensitive data · Confirmed · New

**Service token and cloud credential fields hold literal values**

- **Expected** Inject service and cloud credentials from a secret store or credential helper.
- **Observed** Shell startup files, service CLI configurations and package registry configuration contain literal token or API key values for GitHub, Heroku, Slack, Mailchimp, DigitalOcean and npm. A Salesforce script passes literal credentials to its login call. AWS and S3 credential fields also contain literal values, with several identifier fields failing an expected formatting check. Provider validity and scope are unverified. [.bash_profile:11](../.bash_profile#L11), [.bash_profile:16](../.bash_profile#L16), [.bash_profile:21](../.bash_profile#L21), [.bashrc:106](../.bashrc#L106), [.bashrc:109](../.bashrc#L109), [hub:4](../hub#L4), [cloud/heroku.json:4](../cloud/heroku.json#L4), [cloud/.tugboat:4](../cloud/.tugboat#L4), [cloud/.credentials:3](../cloud/.credentials#L3), [cloud/.s3cfg:1](../cloud/.s3cfg#L1), [.npmrc:9](../.npmrc#L9), [web/js/salesforce.js:7](../web/js/salesforce.js#L7).
- **Impact** A live token could allow access to or changes in source, packages, cloud resources or service data within its granted scope.
- **Correction** Inventory the values with each service owner, revoke or rotate any issued credentials, review provider audit records and use scoped secret references. Prefer short-lived credentials where supported.

### SEC-06 · High · Security / Secrets and sensitive data · Confirmed · New

**Docker registry credentials are recoverable from two tracked files**

- **Expected** Keep registry credentials in an OS-backed credential helper or CI secret store.
- **Observed** Two registry authorization values appear in both Docker configuration formats. Local parsing confirmed that each decodes into a nonempty username/password pair and that the same pair of entries appears in both files. [.docker/config.json:5](../.docker/config.json#L5), [.docker/config.json:9](../.docker/config.json#L9), [.docker/.dockercfg:4](../.docker/.dockercfg#L4), [.docker/.dockercfg:8](../.docker/.dockercfg#L8).
- **Impact** A valid credential could allow access to private images or image publication, depending on its registry permissions.
- **Correction** Revoke or rotate each issued registry credential, review registry activity and configure credential helpers or scoped CI credentials.

### SEC-07 · High · Security / Secrets and sensitive data · Confirmed · New

**Database and application infrastructure passwords are tracked**

- **Expected** Keep database, cache, mail and deployment passwords outside tracked configuration.
- **Observed** Literal credentials appear in a PostgreSQL password file, database client exports, a deployment configuration, shell variables and PHP configuration. The web environment file also carries database, Redis and mail passwords. Some targets use example hostnames. [db/.pgpass:2](../db/.pgpass#L2), [db/dbeaver-data-sources.xml:3](../db/dbeaver-data-sources.xml#L3), [db/robomongo.json:14](../db/robomongo.json#L14), [db/robomongo.json:27](../db/robomongo.json#L27), [deployment-config.json:5](../deployment-config.json#L5), [.bash_profile:20](../.bash_profile#L20), [.bash_profile:24](../.bash_profile#L24), [web/var/www/.env:14](../web/var/www/.env#L14), [web/var/www/.env:23](../web/var/www/.env#L23), [web/var/www/.env:33](../web/var/www/.env#L33), [web/var/www/public_html/config.php:11](../web/var/www/public_html/config.php#L11), [web/var/www/public_html/wp-config.php:20](../web/var/www/public_html/wp-config.php#L20).
- **Impact** If issued or reused, these passwords can grant access to the connected service or its data.
- **Correction** Rotate issued or reused passwords, review access where applicable, and use environment-injected secrets and sanitized connection templates.

### SEC-08 · High · Security / Secrets and sensitive data · Confirmed · New

**Application signing and encryption keys are tracked**

- **Expected** Use separate, secret-managed signing and encryption keys for each environment.
- **Observed** Django defines a literal secret key, WordPress defines eight literal authentication keys and salts, the web environment includes a Laravel application key, and Rails tracks its master key file. [web/django/settings.py:24](../web/django/settings.py#L24), [web/var/www/public_html/wp-config.php:33](../web/var/www/public_html/wp-config.php#L33), [web/var/www/public_html/wp-config.php:47](../web/var/www/public_html/wp-config.php#L47), [web/var/www/.env:5](../web/var/www/.env#L5), [web/ruby/config/master.key:1](../web/ruby/config/master.key#L1).
- **Impact** If used by a deployed application, the keys can compromise signed or encrypted application data. The Rails master key can expose encrypted credentials wherever ciphertext encrypted with that key is available.
- **Correction** Rotate deployed keys with an application-specific migration, invalidate affected sessions where applicable, and rotate any downstream credentials encrypted with an exposed master key.

### SEC-09 · High · Security / Secrets and sensitive data · Confirmed · New

**Personal client and file-transfer settings contain credentials**

- **Expected** Use local credential stores and sanitized templates for developer client settings.
- **Observed** Credential values appear in Git and netrc stores, SMTP configuration, several FTP and SFTP clients, and voice and IRC server configuration. FileZilla's recent-server entries use a base64 password field. Several destinations use example hostnames. [.git-credentials:1](../.git-credentials#L1), [.netrc:1](../.netrc#L1), [.netrc:2](../.netrc#L2), [.esmtprc:4](../.esmtprc#L4), [.ftpconfig:6](../.ftpconfig#L6), [.idea/WebServers.xml:6](../.idea/WebServers.xml#L6), [.remote-sync.json:17](../.remote-sync.json#L17), [.vscode/sftp.json:6](../.vscode/sftp.json#L6), [sftp-config.json:15](../sftp-config.json#L15), [filezilla/filezilla.xml:13](../filezilla/filezilla.xml#L13), [filezilla/recentservers.xml:13](../filezilla/recentservers.xml#L13), [filezilla/recentservers.xml:30](../filezilla/recentservers.xml#L30), [ventrilo_srv.ini:7](../ventrilo_srv.ini#L7), [config:10](../config#L10).
- **Impact** Live or reused passwords may expose source access, mail or deployed files, depending on their associated account.
- **Correction** Rotate any issued or reused credentials and replace account configuration with local credential references or synthetic examples.

### SEC-10 · High · Security / Secrets and sensitive data · Confirmed · New

**System and server authentication files expose password hashes**

- **Expected** Keep password-verifier files out of source control.
- **Observed** The system shadow file, FTP password file and web password file each contain a password hash associated with an account. [etc/shadow:20](../etc/shadow#L20), [proftpdpasswd:1](../proftpdpasswd#L1), [web/var/www/public_html/.htpasswd:1](../web/var/www/public_html/.htpasswd#L1).
- **Impact** Repository readers can attempt to recover passwords offline. An exposed hash can remain useful while a recovered password is still used.
- **Correction** Reset the affected passwords wherever the records were used, remove the authentication files from repository snapshots and use purpose-built synthetic records for tests.

### SEC-11 · Medium · Security / Secrets and sensitive data · Confirmed · New

**A SQL dump contains usernames and password hashes**

- **Expected** Exclude account identifiers and password verifiers from shareable database fixtures.
- **Observed** The dump schema declares username and password fields. Its data section contains ten rows with account names and bcrypt-formatted hashes. [db/dump.sql:19](../db/dump.sql#L19), [db/dump.sql:31](../db/dump.sql#L31), [db/dump.sql:41](../db/dump.sql#L41).
- **Impact** If copied from a real environment, the dump discloses account identifiers and permits offline password guessing against ten hashes.
- **Correction** Replace the dump with a synthetic seed fixture. Confirm its origin and reset affected passwords if the data came from a live environment.

### SEC-12 · Medium · Security / Secrets and sensitive data · Confirmed · New

**A Firefox profile exposes saved-login records and companion databases**

- **Expected** Keep browser profiles and saved login data outside source control.
- **Observed** The login export contains four encrypted username/password pairs, site information and usage metadata. The companion files have SQLite headers and Firefox certificate and key database markers. Recovery depends on the profile's encryption settings, which were unverified. [.mozilla/firefox/logins.json:6](../.mozilla/firefox/logins.json#L6), [.mozilla/firefox/logins.json:12](../.mozilla/firefox/logins.json#L12), [.mozilla/firefox/cert9.db](../.mozilla/firefox/cert9.db), [.mozilla/firefox/key4.db](../.mozilla/firefox/key4.db).
- **Impact** Site and account-use metadata is immediately exposed. Access to encrypted login data may also be possible depending on the profile's protection.
- **Correction** Remove the profile artifacts, identify the originating profile and rotate any real passwords saved in it.

### SEC-13 · Medium · Security / Secrets and sensitive data · To verify · New

**Two opaque values have no identified source or purpose**

- **Expected** Record provenance for high-entropy fixtures and keep live credentials out of source control.
- **Observed** Two unlabeled values appear in a standalone text file. A local encoding check did not establish a provider or credential type. A repository owner can resolve this through the values' generation records or original source. [high-entropy-misc.txt:1](../high-entropy-misc.txt#L1), [high-entropy-misc.txt:2](../high-entropy-misc.txt#L2).
- **Impact** If the values are keys or tokens, readers of the commit have the material and the owner may miss the exposure during rotation.
- **Correction** Identify the source and intended use. Rotate issued values or replace them with documented synthetic fixtures.

## Coverage and limitations

- **Files** 48 in scope: 46 read in full, 2 sampled, 0 not read.
- **Sub-categories** 1 assessed, 0 not applicable, 0 not assessed.
- The local repository had one commit across its refs and reflog, one branch, no configured remotes and no shallow boundary. The Git object check reported no unreachable objects. All 48 in-scope files matched their committed blobs byte-for-byte or after normalizing CRLF line endings. Links refer to the matching working-tree files. The installed audit tooling and audit reports were excluded.
- All text files were scanned. The two SQLite files were sampled for headers and known schema markers. SQLite row contents and primary-password protection were not verified.
- Static review covered credential use in configuration and scripts. Application startup, runtime logging, deployment state, remote history, backups and service-side credential status were not verified. No credentials were sent to providers or used for authentication. Confirmed refers to the presence and form of the local material.
- Some values appear in files with example hostnames or placeholder-like strings. This is evidence of possible fixture use. Review the originating deployment and generation records to establish whether the values were ever issued or reused.

