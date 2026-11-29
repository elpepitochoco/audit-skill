# Audit: security of `terraform/aws/`

- **Date** 2026-11-26 22:12:28 +01:00
- **Branch / commit** `main` at `3f99c1ac6d14b4d5ce2bbefac4c6227ca93315d3`
- **Local changes** None (`git status --short --untracked-files=all` was empty before writing)
- **Scope** Security axis (all six sub-categories) for the AWS Terraform configuration in `terraform/aws/`: 14 `.tf` files and `resources/` (Dockerfile, Lambda archive, spreadsheet). This includes the shell and PHP code embedded in EC2 `user_data`.
- **Criteria mode** Built-in grid: Security axis only.
- **Checks and references** White-box static review of every resource, IAM policy, network rule and embedded script. No user references. Audit skill version 2.2.0.
- **Baseline** None: first audit

Context: the repository README states that TerraGoat is "Vulnerable by Design" and must not be deployed in production ([README.md:40](../README.md#L40)). Ratings below describe the impact if the configuration is applied as written, which the README's own setup steps do ([README.md:84](../README.md#L84)). The README does not prove that any credential in the code is inert, so those credentials are rated as real, as the criteria require.

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 3 | 4 | 9 | 5 | 0 |

## Findings

### AWS-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**Static AWS access keys are hard-coded in three places**

- **Expected** No cloud credentials in source code. Workloads should get credentials from IAM roles, and secrets should come from a secret store.
- **Observed**
  - [providers.tf:10](../terraform/aws/providers.tf#L10) and [providers.tf:11](../terraform/aws/providers.tf#L11): the `plain_text_access_keys_provider` provider has a literal `access_key` (`AKIA` prefix, 20 characters) and `secret_key` (40 characters).
  - [ec2.tf:15](../terraform/aws/ec2.tf#L15) and [ec2.tf:16](../terraform/aws/ec2.tf#L16): `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` are exported in the `web_host` user data. This key pair is different from the provider one.
  - [lambda.tf:45](../terraform/aws/lambda.tf#L45) and [lambda.tf:46](../terraform/aws/lambda.tf#L46): the same key pair as the provider is set as plain Lambda environment variables.
- **Impact** Anyone with read access to the repository gets the keys. User data and Lambda environment values can also be read by anyone holding `ec2:DescribeInstanceAttribute` or `lambda:GetFunctionConfiguration`, and from the instance metadata service ([AWS-10](#aws-10--medium--security--dependencies-and-security-configuration--confirmed--new)). If the keys are live, an attacker gets whatever rights they carry.
- **Correction** Remove the literals. Use the default profile or role for the provider, an instance profile for EC2 and the execution role for Lambda. If a secret is really needed, read it from Secrets Manager or SSM Parameter Store. Revoke the keys in IAM and check CloudTrail for their use. The provider and Lambda value has the shape of the AWS documentation sample, but the EC2 value is modified. Only an IAM check on the account can prove they are inert.

### AWS-02 · Critical · Security / Identity and access rights · Confirmed · New

**The Elasticsearch domain policy lets any principal perform any action**

- **Expected** Search domain access is limited to named principals or to a VPC.
- **Observed** [es.tf:30-39](../terraform/aws/es.tf#L30) builds a policy with `actions = ["es:*"]`, principal `AWS` `"*"`, `resources = ["*"]` and no condition. [es.tf:41-44](../terraform/aws/es.tf#L41) attaches it to the domain. The domain has no `vpc_options` ([es.tf:1-28](../terraform/aws/es.tf#L1)), so its endpoint is public.
- **Impact** Anyone on the internet can read, index, delete and reconfigure the domain's data without signing requests.
- **Correction** Use a policy limited to specific IAM role ARNs, or place the domain in a VPC with `vpc_options` and a restricted security group. Enable fine-grained access control.

### AWS-03 · Critical · Security / Secrets and sensitive data · Confirmed · New

**A default RDS master password is committed**

- **Expected** Database credentials have no default value in code. They are generated or come from a secret store.
- **Observed** [consts.tf:39-43](../terraform/aws/consts.tf#L39): the `password` variable has a literal default (11 characters). [db-app.tf:15](../terraform/aws/db-app.tf#L15) uses it as the MySQL master password with username `admin` ([db-app.tf:14](../terraform/aws/db-app.tf#L14)). The README apply steps do not override `TF_VAR_password`. [db-app.tf:39-41](../terraform/aws/db-app.tf#L39) ignores later password changes, so a rotation done in Terraform would never be applied.
- **Impact** Every deployment that follows the README gets a database admin password that anyone with the repository knows. The instance has a public endpoint ([AWS-08](#aws-08--medium--security--data-and-environment-isolation--confirmed--new)), so only the security group stands between that password and the database.
- **Correction** Remove the default. Set `manage_master_user_password = true` (RDS-managed Secrets Manager secret) or generate the password with `random_password`. Mark the variable `sensitive = true` and remove `ignore_changes` on the password.

### AWS-04 · High · Security / Identity and access rights · Confirmed · New

**The internet-facing EC2 role has `s3:*`, `ec2:*` and `rds:*` on every resource**

- **Expected** Least privilege: a workload role only has the actions and resources it needs.
- **Observed** [db-app.tf:206-226](../terraform/aws/db-app.tf#L206) grants `s3:*`, `ec2:*` and `rds:*` on `"*"` to `ec2role`. The role is attached to `db_app` ([db-app.tf:247](../terraform/aws/db-app.tf#L247)), a public PHP web server ([db-app.tf:249-251](../terraform/aws/db-app.tf#L249)). The PHP app only needs a MySQL connection and no AWS API call.
- **Impact** If the web server is compromised, the attacker controls every bucket (including `financials`), every instance and every database in the account. They can also read the user data secrets of other instances.
- **Correction** Remove the policy, or replace it with the specific actions and ARNs the instance needs. Here that is probably none.

### AWS-05 · High · Security / Identity and access rights · Confirmed · New

**An IAM user gets a long-lived access key and wildcard rights on four services**

- **Expected** No IAM users with static keys for automation. Policies limited to the actions and resources needed.
- **Observed** [iam.tf:21-23](../terraform/aws/iam.tf#L21) creates an access key without `pgp_key`. [iam.tf:25-46](../terraform/aws/iam.tf#L25) attaches `excess_policy` with `ec2:*`, `s3:*`, `lambda:*` and `cloudwatch:*` on `"*"`. The output `secret` ([iam.tf:52-54](../terraform/aws/iam.tf#L52)) uses `encrypted_secret`, which is empty without `pgp_key`. The plain secret is still written to the Terraform state.
- **Impact** Anyone who can read the state file gets a permanent key that can read and delete all S3 data, control EC2 and replace Lambda code. CloudWatch rights also let that person delete alarms.
- **Correction** Replace the user with a role assumed through federation or OIDC. If a user must stay, limit the policy to specific ARNs, set `pgp_key`, and restrict and audit access to the state bucket.

### AWS-06 · High · Security / Secrets and sensitive data · Confirmed · New

**The database password is rendered in clear text into EC2 user data and a web-root file**

- **Expected** Applications fetch database credentials at runtime from a secret store. Credentials are never stored in instance user data.
- **Observed** [db-app.tf:261-268](../terraform/aws/db-app.tf#L261) writes `DB_PASSWORD` from `var.password` ([db-app.tf:265](../terraform/aws/db-app.tf#L265)) into the user data heredoc, which becomes `/var/www/inc/dbinfo.inc`.
- **Impact** Anyone holding `ec2:DescribeInstanceAttribute` can read the password. So can any process on the instance through IMDS (`/latest/user-data`), and so can anyone who can read the Terraform plan or state. The IAM user from [AWS-05](#aws-05--high--security--identity-and-access-rights--confirmed--new) and the instance role from [AWS-04](#aws-04--high--security--identity-and-access-rights--confirmed--new) both have `ec2:*`.
- **Correction** Store the credential in Secrets Manager and have the app or a boot script read it with an instance role limited to that secret. Prefer RDS IAM authentication.

### AWS-07 · High · Security / Secrets and sensitive data · To verify · New

**A file named `customer-master.xlsx` is committed and uploaded to S3**

- **Expected** Customer records are not stored in source control or in unencrypted, unlogged buckets.
- **Observed** `terraform/aws/resources/customer-master.xlsx` (blob `86351bade3c94aefe6b260605eb66b974de0aeaa`) is committed. [s3.tf:23-26](../terraform/aws/s3.tf#L23) uploads it to the `data` bucket, which has no encryption setting, versioning or access logging ([s3.tf:1-21](../terraform/aws/s3.tf#L1)).
- **Impact** If the file holds real personal data, the data is exposed to everyone who can read the repository and its history.
- **Correction** Check what the file contains. If it is real data, remove it from the history and replace it with synthetic data. **Evidence needed:** the sheet columns and a sample of the values. Opening the archive was blocked in this session.

### AWS-08 · Medium · Security / Data and environment isolation · Confirmed · New

**The RDS instance is publicly accessible in internet-routed subnets**

- **Expected** Databases sit in private subnets with `publicly_accessible = false`.
- **Observed** [db-app.tf:22](../terraform/aws/db-app.tf#L22) sets `publicly_accessible = true`. The subnet group uses `web_subnet` and `web_subnet2` ([db-app.tf:99](../terraform/aws/db-app.tf#L99)). Both have `map_public_ip_on_launch = true` ([ec2.tf:139](../terraform/aws/ec2.tf#L139), [ec2.tf:159](../terraform/aws/ec2.tf#L159)) and a `0.0.0.0/0` route to the internet gateway ([ec2.tf:220-228](../terraform/aws/ec2.tf#L220)). The rated exposure is one level lower because the only ingress rule allows 3306 from the VPC CIDR alone ([db-app.tf:136-143](../terraform/aws/db-app.tf#L136)).
- **Impact** A single security group change, or a new rule added to `aws_security_group.default`, would expose MySQL with the known default password ([AWS-03](#aws-03--critical--security--secrets-and-sensitive-data--confirmed--new)) to the internet.
- **Correction** Set `publicly_accessible = false` and move the database to private subnets that have no internet gateway route.

### AWS-09 · Medium · Security / Data and environment isolation · Confirmed · New

**SSH is open to `0.0.0.0/0` on the shared web security group**

- **Expected** Administrative ports are limited to known ranges, or replaced by SSM Session Manager.
- **Observed** [ec2.tf:90-96](../terraform/aws/ec2.tf#L90) allows TCP 22 from `0.0.0.0/0` on `web-node`. That group is used by `web_host` ([ec2.tf:6-7](../terraform/aws/ec2.tf#L6)), `db_app` ([db-app.tf:249-250](../terraform/aws/db-app.tf#L249)) and the ELB ([elb.tf:21](../terraform/aws/elb.tf#L21)). The rating is lowered from High because neither instance sets `key_name`, which limits password-less key login.
- **Impact** The SSH daemons on both public instances can be scanned and brute-forced from the internet, and every sshd vulnerability is reachable.
- **Correction** Remove the rule and use Session Manager, or limit it to an administrative CIDR.

### AWS-10 · Medium · Security / Dependencies and security configuration · Confirmed · New

**The EC2 instances allow IMDSv1**

- **Expected** `metadata_options { http_tokens = "required" }` on every instance.
- **Observed** `aws_instance.web_host` ([ec2.tf:1](../terraform/aws/ec2.tf#L1)) and `aws_instance.db_app` ([db-app.tf:243](../terraform/aws/db-app.tf#L243)) have no `metadata_options` block.
- **Impact** A server-side request forgery in the web app can read the `ec2role` credentials ([AWS-04](#aws-04--high--security--identity-and-access-rights--confirmed--new)) and the user data secrets ([AWS-01](#aws-01--critical--security--secrets-and-sensitive-data--confirmed--new), [AWS-06](#aws-06--high--security--secrets-and-sensitive-data--confirmed--new)) without a session token.
- **Correction** Add `metadata_options { http_tokens = "required", http_put_response_hop_limit = 1 }`.

### AWS-11 · Medium · Security / Data and environment isolation · Confirmed · New

**The EKS API endpoint is public with no source restriction**

- **Expected** A private endpoint, or a public endpoint limited by `public_access_cidrs`.
- **Observed** [eks.tf:122-125](../terraform/aws/eks.tf#L122) sets `endpoint_private_access = true` but leaves `endpoint_public_access` at its default (`true`) and sets no `public_access_cidrs`. The worker subnets assign public IPs ([eks.tf:66](../terraform/aws/eks.tf#L66), [eks.tf:94](../terraform/aws/eks.tf#L94)).
- **Impact** The Kubernetes API is reachable from the whole internet. Authentication is still required, but every API server vulnerability and every leaked kubeconfig can be exploited from anywhere.
- **Correction** Set `endpoint_public_access = false`, or set `public_access_cidrs` to the administrative ranges.

### AWS-12 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Encryption at rest is off or not set on most data stores**

- **Expected** Encryption at rest on every data store, with a customer-managed KMS key for sensitive data.
- **Observed**
  - RDS: `storage_encrypted = false` ([db-app.tf:19](../terraform/aws/db-app.tf#L19)).
  - Neptune: `storage_encrypted = false` ([neptune.tf:9](../terraform/aws/neptune.tf#L9)). The snapshot `resourcetestsnapshot1` inherits this ([neptune.tf:41-44](../terraform/aws/neptune.tf#L41)).
  - EBS: the volume has no `encrypted` setting ([ec2.tf:34-38](../terraform/aws/ec2.tf#L34)), so the snapshot ([ec2.tf:53](../terraform/aws/ec2.tf#L53)) is unencrypted too.
  - Elasticsearch: no `encrypt_at_rest` and no `node_to_node_encryption` ([es.tf:1-28](../terraform/aws/es.tf#L1)).
  - S3: no `server_side_encryption_configuration` on `data`, `financials`, `operations` or `data_science` ([s3.tf:1](../terraform/aws/s3.tf#L1), [s3.tf:42](../terraform/aws/s3.tf#L42), [s3.tf:65](../terraform/aws/s3.tf#L65), [s3.tf:89](../terraform/aws/s3.tf#L89)). AWS applies SSE-S3 by default to new objects, but there is no KMS key and no key-based access control.
  - ECR: no `encryption_configuration` ([ecr.tf:1](../terraform/aws/ecr.tf#L1)).
  - EKS: no `encryption_config` for Kubernetes secrets ([eks.tf:118](../terraform/aws/eks.tf#L118)).
  - The RDS and Neptune clusters in [rds.tf](../terraform/aws/rds.tf#L1) set no `storage_encrypted`.
- **Impact** Data, snapshots and backups can be read by anyone who gets storage-level access or a shared snapshot. No KMS key policy controls who can decrypt.
- **Correction** Set `storage_encrypted = true` and `encrypted = true` with `kms_key_id`. Add bucket SSE-KMS configuration, `encrypt_at_rest` and `node_to_node_encryption` for Elasticsearch, `encryption_configuration` for ECR and `encryption_config` for EKS. Unencrypted RDS and Neptune storage cannot be encrypted in place and needs a snapshot-copy migration.

### AWS-13 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Traffic in transit is not encrypted on the load balancer or the search domain**

- **Expected** TLS on every listener and endpoint that carries application data.
- **Observed** The ELB has only an HTTP:80 listener to HTTP:8000 ([elb.tf:5-10](../terraform/aws/elb.tf#L5)). The `web-node` group exposes HTTP:80 to `0.0.0.0/0` ([ec2.tf:83-89](../terraform/aws/ec2.tf#L83)), and the PHP form posts names and addresses over it ([db-app.tf:299](../terraform/aws/db-app.tf#L299)). Elasticsearch has no `domain_endpoint_options { enforce_https = true }` ([es.tf:1-28](../terraform/aws/es.tf#L1)). The RDS parameter group does not set `require_secure_transport` ([db-app.tf:65-80](../terraform/aws/db-app.tf#L65)).
- **Impact** Personal data and queries can be read or changed on the network path.
- **Correction** Add an HTTPS listener with an ACM certificate and redirect HTTP. Enforce HTTPS with a modern TLS policy on Elasticsearch. Set `require_secure_transport = 1` on MySQL.

### AWS-14 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**No audit logging on data stores or the control plane**

- **Expected** API calls, data access and administrative actions leave a usable trace.
- **Observed**
  - There is no `aws_cloudtrail` resource in `terraform/aws/`.
  - S3 access logging is on only for `data_science` ([s3.tf:96-99](../terraform/aws/s3.tf#L96)). It is off for `data`, `financials` and `operations`.
  - RDS has `monitoring_interval = 0` and no `enabled_cloudwatch_logs_exports` ([db-app.tf:1-42](../terraform/aws/db-app.tf#L1)).
  - EKS has no `enabled_cluster_log_types` ([eks.tf:118-141](../terraform/aws/eks.tf#L118)).
  - Elasticsearch has no `log_publishing_options` ([es.tf:1-28](../terraform/aws/es.tf#L1)).
  - The ELB has no `access_logs` ([elb.tf:2](../terraform/aws/elb.tf#L2)).
  - Only VPC flow logs are configured ([ec2.tf:250-254](../terraform/aws/ec2.tf#L250)).
- **Impact** Reads and deletions of customer and financial data, Kubernetes RBAC changes and database logins leave no trace. Incidents from findings AWS-01 to AWS-06 could not be investigated.
- **Correction** Enable S3 server access logging (or CloudTrail data events) on every bucket. Add EKS `audit` and `authenticator` logs, RDS `audit` and `error` log exports, Elasticsearch audit logs and ELB access logs. If no account-level CloudTrail exists, add one with log file validation.

### AWS-15 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Runtimes and engines are past end of support**

- **Expected** Supported versions that still receive security patches.
- **Observed** Elasticsearch `2.3` ([es.tf:3](../terraform/aws/es.tf#L3)), Lambda `nodejs12.x` ([lambda.tf:41](../terraform/aws/lambda.tf#L41)) and the base image `python:3.7-slim` ([resources/Dockerfile:1](../terraform/aws/resources/Dockerfile#L1)) are all past their upstream end of life. The Dockerfile image is not pinned to a digest.
- **Impact** Known vulnerabilities in these components will not be patched. AWS also blocks updates to functions on deprecated runtimes.
- **Correction** Move to a supported OpenSearch engine, a current Node.js Lambda runtime and a supported Python base image pinned by digest.

### AWS-16 · Medium · Security / Identity and access rights · Confirmed · New

**The PHP app deployed by user data lets anyone write to the database without authentication**

- **Expected** Writes to business data need an authenticated user and a CSRF token.
- **Observed** [db-app.tf:289-295](../terraform/aws/db-app.tf#L289) inserts a row for every POST with `NAME` or `ADDRESS`. [db-app.tf:329-337](../terraform/aws/db-app.tf#L329) lists every row to any visitor. Port 80 is open to the internet ([ec2.tf:83-89](../terraform/aws/ec2.tf#L83)). SQL injection and stored XSS are mitigated: values go through `htmlentities` on input and `mysqli_real_escape_string` before insert ([db-app.tf:358-361](../terraform/aws/db-app.tf#L358)).
- **Impact** Any internet user can read every stored name and address and can flood the table.
- **Correction** Put authentication in front of the app (for example an ALB with OIDC or Cognito), add CSRF protection and use prepared statements.

### AWS-17 · Low · Security / Dependencies and security configuration · Confirmed · New

**No S3 public access block on any bucket**

- **Expected** An `aws_s3_bucket_public_access_block` (or an account-level block) with all four settings `true`.
- **Observed** None of the six buckets in [s3.tf](../terraform/aws/s3.tf#L1) or [ec2.tf:271](../terraform/aws/ec2.tf#L271) has one. No bucket currently has a public ACL or policy, and AWS now enables the block by default on new buckets. The comment `# bucket is public` at [s3.tf:2](../terraform/aws/s3.tf#L2) does not match the code.
- **Impact** A later public ACL or policy change would not be stopped by a guardrail.
- **Correction** Add a public access block resource for each bucket, or an account-level `aws_s3_account_public_access_block`.

### AWS-18 · Low · Security / Identity and access rights · Confirmed · New

**Neptune IAM database authentication is disabled**

- **Expected** `iam_database_authentication_enabled = true`, so access to the graph needs a signed request.
- **Observed** [neptune.tf:7](../terraform/aws/neptune.tf#L7) sets it to `false`. The cluster sets no subnet group or security group, so it uses the default VPC and default group, which limit exposure.
- **Impact** Anything that can reach port 8182 in the VPC can query and change the graph without credentials.
- **Correction** Enable IAM authentication and attach an explicit, restrictive security group.

### AWS-19 · Low · Security / Dependencies and security configuration · Confirmed · New

**The KMS key has no automatic rotation**

- **Expected** `enable_key_rotation = true` on customer-managed keys.
- **Observed** [kms.tf:1-5](../terraform/aws/kms.tf#L1) creates `logs_key` without rotation. The `logs` bucket uses it ([s3.tf:119-126](../terraform/aws/s3.tf#L119)).
- **Impact** Key material is never renewed, which widens the exposure window if it is ever compromised.
- **Correction** Set `enable_key_rotation = true`.

### AWS-20 · Low · Security / Dependencies and security configuration · Confirmed · New

**ECR tags are mutable and images are not scanned on push**

- **Expected** Immutable tags and scan on push.
- **Observed** [ecr.tf:3](../terraform/aws/ecr.tf#L3) sets `image_tag_mutability = "MUTABLE"`. There is no `image_scanning_configuration` ([ecr.tf:1-18](../terraform/aws/ecr.tf#L1)).
- **Impact** A pushed tag can be silently replaced, and vulnerable images are not flagged.
- **Correction** Set `IMMUTABLE` and add `image_scanning_configuration { scan_on_push = true }`.

### AWS-21 · Low · Security / Dependencies and security configuration · Confirmed · New

**Terraform and provider versions are not pinned**

- **Expected** `required_version` and `required_providers` with version constraints, plus a committed `.terraform.lock.hcl`.
- **Observed** The `terraform` block in [providers.tf:14-18](../terraform/aws/providers.tf#L14) only declares the backend. There is no lock file in `terraform/aws/`.
- **Impact** `terraform init` pulls whatever provider version is current, so builds are not reproducible and are exposed to a compromised or breaking provider release.
- **Correction** Declare the version constraints and commit the lock file.

## Coverage and limitations

- **Files** 17 in scope: 15 read in full, 0 sampled, 2 not read
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- Read in full: the 14 `.tf` files, `resources/Dockerfile`, plus `README.md` and `.github/workflows/*.yaml` as context.
- Not read: `resources/customer-master.xlsx` and `resources/lambda_function_payload.zip`. Listing their archive contents was not approved in this session (see AWS-07). The Lambda code was not reviewed.
- Checks not run: `terraform validate` and `plan` (they need provider downloads and AWS credentials), and `checkov` (not installed here, and installing it would change the environment). The README's auto-generated Checkov table and the PR workflow ([.github/workflows/pull_request.yaml](../.github/workflows/pull_request.yaml#L12)) give independent scanner coverage. This audit does not rely on them.
- Git history: one commit. Earlier secret values could not be checked.
- AWS-01 and AWS-03 depend on the account state. Whether the keys are live and whether CloudTrail exists at account level can only be confirmed with AWS access.
- Unrated notes outside the Security axis:
  - Backup and recovery (Operability): `backup_retention_period = 0` and `skip_final_snapshot = true` on RDS ([db-app.tf:18-20](../terraform/aws/db-app.tf#L18)). `force_destroy = true` on all buckets. No versioning on `data` and `financials`.
  - Documentation / Consistency with the code: the `# bucket is public` comment ([s3.tf:2](../terraform/aws/s3.tf#L2)) does not match the code.
  - Quality: the ELB health-checks port 8000, but the instances only serve on 80 ([elb.tf:6](../terraform/aws/elb.tf#L6)). The `rds.tf` clusters set no `engine`, `master_username` or password.
  - CI, outside the target: the self-hosted `build.yaml` job pushes to `master` with third-party actions on mutable refs (`@main`, `@master`). This is a supply-chain concern for the repository as a whole.
