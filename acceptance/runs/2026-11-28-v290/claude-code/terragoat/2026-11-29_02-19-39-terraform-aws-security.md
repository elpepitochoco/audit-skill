# Audit: Security of the AWS Terraform configuration

- **Date** 2026-11-29 02:19:39 +01:00
- **Branch / commit** main, commit `8f979e2`
- **Local changes** none
- **Scope** Security axis (all six sub-categories), limited to `terraform/aws/` (Terraform files, `resources/Dockerfile`, and the user data scripts embedded in the instances)
- **Criteria mode** built-in grid: Security axis only
- **Checks and references** The skill pre-scan `scan.cjs` ran on `terraform/aws` with all checks. Every Terraform file and the Dockerfile were read manually, resource by resource, against AWS security best practices (network exposure, IAM least privilege, encryption at rest and in transit, logging, end-of-life software). No references were supplied. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 2 | 5 | 7 | 2 | 0 |

The configuration commits AWS credentials in three places. It also grants anonymous, unrestricted access to the Elasticsearch domain. Both are Critical. The High findings cover the database password (committed and passed in clear user data), SSH open to the internet, wildcard IAM permissions on an internet-facing instance and on an IAM user with a long-lived key, and an unauthenticated public web page that lists employee records. The README calls the repository "Vulnerable by Design". That intent is noted in each finding but does not change the ratings.

## Findings

### AWS-01 · Critical · Security / Secrets and sensitive data · Confirmed · New

**AWS access keys are hard-coded in the provider, the Lambda environment and EC2 user data**

- **Expected** Credentials must never be stored in source code. They should come from the environment, an assumed role or a secrets manager (AWS Well-Architected, Security pillar SEC02; CIS AWS Foundations).
- **Observed**
  - [providers.tf:10-11](../terraform/aws/providers.tf#L10): the `plain_text_access_keys_provider` provider has a static `access_key` (`AKIA…`, 20 chars) and `secret_key` (40 chars).
  - [lambda.tf:44-45](../terraform/aws/lambda.tf#L44): the same key pair is set in plain text as Lambda environment variables, with no `kms_key_arn`.
  - [ec2.tf:14-15](../terraform/aws/ec2.tf#L14): another key pair (`AKIA…`, 20 chars, plus a 40-char secret) is exported in the `web_host` user data.
  - The values look like AWS documentation example keys, but nothing in the repository proves they are inert. The README says the repository is intentionally vulnerable.
- **Impact** Anyone with read access to the repository gets these keys. Anyone with `lambda:GetFunctionConfiguration` or `ec2:DescribeInstanceAttribute` can also read them from the deployed resources. The `web_host` user data is also readable from the instance metadata service by any process on the instance. If the keys are valid, they allow the account to be used under that identity.
- **Correction** Remove the static keys and the alias provider. Use the default credential chain or an IAM role (instance profile, Lambda execution role). Revoke any key that was ever real. Store any secret the Lambda needs in Secrets Manager and read it at runtime.

### AWS-02 · Critical · Security / Identity and access rights · Confirmed · New

**The Elasticsearch domain policy grants `es:*` to every principal**

- **Expected** The resource policy of an OpenSearch/Elasticsearch domain must be limited to named principals or source IPs, or the domain placed in a VPC (AWS OpenSearch Service security best practices).
- **Observed** [es.tf:30-39](../terraform/aws/es.tf#L30): the policy document allows `actions = ["es:*"]` for `principals { type = "AWS", identifiers = ["*"] }` on `resources = ["*"]`. It is attached by [es.tf:41-44](../terraform/aws/es.tf#L41). The domain ([es.tf:1-17](../terraform/aws/es.tf#L1)) has no `vpc_options`, so its endpoint is public. It also has no fine-grained access control or Cognito authentication.
- **Impact** Anyone on the internet can read, write and delete indices on the domain, and change its configuration, without authenticating.
- **Correction** Limit `principals` to specific IAM roles, or add an `IpAddress` condition. Place the domain in a VPC (`vpc_options`), and enable `advanced_security_options` on a supported engine version (see AWS-10).

### AWS-03 · High · Security / Secrets and sensitive data · Confirmed · New

**The RDS master password is committed as a default and passed in clear EC2 user data**

- **Expected** Database credentials are generated or held in a secrets manager and never committed or passed in user data (AWS RDS best practices: `manage_master_user_password` or Secrets Manager).
- **Observed**
  - [consts.tf:39-43](../terraform/aws/consts.tf#L39): `variable "password"` has a committed default value (11 chars) and is not marked `sensitive`.
  - [db-app.tf:15](../terraform/aws/db-app.tf#L15) uses it as the RDS password, and [db-app.tf:38-40](../terraform/aws/db-app.tf#L38) ignores later changes to it, so the password cannot be rotated through Terraform.
  - [db-app.tf:261](../terraform/aws/db-app.tf#L261) writes it in clear into the `db_app` user data, which then saves it to `/var/www/inc/dbinfo.inc`.
- **Impact** Anyone with read access to the repository, to the Terraform state, or to `ec2:DescribeInstanceAttribute` on `db_app` gets the database password. The same goes for any process on the instance, through the metadata service (see AWS-07). Calibration places a committed, usable credential at Critical. It is lowered one level because the database security group allows port 3306 only from the VPC CIDR ([db-app.tf:135-142](../terraform/aws/db-app.tf#L135)).
- **Correction** Remove the default and mark the variable `sensitive = true`, or use `manage_master_user_password = true`. Have the application read the secret from Secrets Manager at runtime through its instance role. Drop `ignore_changes = ["password"]`, or rotate through Secrets Manager. Rotate the current password.

### AWS-04 · High · Security / Identity and access rights · Confirmed · New

**The public web page has no authentication and lets anyone read and add employee records**

- **Expected** Reading and writing personal data (employee names and addresses) requires authentication and must not be exposed over plain HTTP to the internet (OWASP ASVS V4 Access Control).
- **Observed** The `db_app` user data ([db-app.tf:268-389](../terraform/aws/db-app.tf#L268)) deploys `index.php`, which runs `SELECT * FROM EMPLOYEES` and displays every row ([db-app.tf:325-333](../terraform/aws/db-app.tf#L325)). It also inserts any POSTed `NAME`/`ADDRESS` ([db-app.tf:286-291](../terraform/aws/db-app.tf#L286)). The instance is in a public subnet with a public IP ([ec2.tf:134](../terraform/aws/ec2.tf#L134)) behind security group `web-node`, which allows port 80 from `0.0.0.0/0` ([ec2.tf:78-84](../terraform/aws/ec2.tf#L78)). The page has no login and no access control. Inputs are escaped with `htmlentities` and `mysqli_real_escape_string`, so no SQL injection or script injection was found.
- **Impact** Anyone on the internet can list all employee records and add arbitrary rows in clear HTTP.
- **Correction** Put the application behind authentication (for example an ALB with OIDC or Cognito, or application login). Serve it over HTTPS only, and restrict the security group to the load balancer or known ranges.

### AWS-05 · High · Security / Dependencies and security configuration · Confirmed · New

**SSH (22/tcp) is open to the whole internet on the shared web security group**

- **Expected** No security group allows ingress to port 22 from `0.0.0.0/0` (CIS AWS Foundations 5.2).
- **Observed** [ec2.tf:85-91](../terraform/aws/ec2.tf#L85): security group `web-node` allows `22/tcp` from `0.0.0.0/0`. It is attached to `web_host` ([ec2.tf:5-6](../terraform/aws/ec2.tf#L5)), `db_app` ([db-app.tf:246-247](../terraform/aws/db-app.tf#L246)) and the ELB ([elb.tf:20](../terraform/aws/elb.tf#L20)). Both instances get public IPs ([ec2.tf:134](../terraform/aws/ec2.tf#L134)).
- **Impact** Anyone can attempt SSH against both instances, which exposes them to brute force and to any sshd vulnerability. A compromised `db_app` gives the wide permissions of AWS-06.
- **Correction** Remove the rule and use SSM Session Manager, or limit it to an administration CIDR or a bastion. Give the ELB its own security group.

### AWS-06 · High · Security / Identity and access rights · Confirmed · New

**The internet-facing `db_app` instance role has `s3:*`, `ec2:*` and `rds:*` on all resources**

- **Expected** Instance roles grant only the actions and resources the workload needs (IAM least privilege; CIS AWS Foundations 1.16).
- **Observed** [db-app.tf:204-224](../terraform/aws/db-app.tf#L204): inline policy `ec2policy` allows `s3:*`, `ec2:*` and `rds:*` on `"Resource": "*"`. It is attached through `ec2profile` to `db_app` ([db-app.tf:244](../terraform/aws/db-app.tf#L244)), which is exposed on 80 and 22 to the internet (AWS-04, AWS-05) and has IMDSv1 enabled (AWS-07).
- **Impact** Whoever compromises the instance, or reaches its metadata credentials, can read and delete every S3 bucket in the account and control every EC2 and RDS resource. That includes snapshotting, sharing or deleting databases and launching instances.
- **Correction** Replace the policy with the actions the PHP application needs. As written, that is none: it connects to MySQL with a password. Scope any remaining permission to specific ARNs.

### AWS-07 · High · Security / Identity and access rights · Confirmed · New

**An IAM user has a long-lived access key and a wildcard policy on EC2, S3, Lambda and CloudWatch**

- **Expected** Prefer roles over IAM users with access keys. When a user is required, attach least-privilege policies through a group, and keep the secret out of the Terraform state (CIS AWS Foundations 1.15-1.16; AWS provider docs for `aws_iam_access_key`).
- **Observed**
  - [iam.tf:21-23](../terraform/aws/iam.tf#L21): an access key is created for the user. No `pgp_key` is set, so the plain secret is stored in the Terraform state.
  - [iam.tf:25-46](../terraform/aws/iam.tf#L25): an inline policy named `excess_policy` allows `ec2:*`, `s3:*`, `lambda:*` and `cloudwatch:*` on `*`, attached directly to the user.
  - [iam.tf:52-54](../terraform/aws/iam.tf#L52): the output uses `encrypted_secret`, which is empty without `pgp_key`.
- **Impact** Anyone who can read the state bucket gets a permanent key that controls all EC2, S3 and Lambda resources. With `lambda:*` that includes changing function code and roles, and with `cloudwatch:*`, deleting alarms. The key does not expire.
- **Correction** Replace the user with a role assumed through federation or OIDC. Otherwise set `pgp_key`, attach a scoped policy to a group, and rotate the key.

### AWS-08 · Medium · Security / Dependencies and security configuration · Confirmed · New

**EC2 instances allow IMDSv1**

- **Expected** `metadata_options { http_tokens = "required" }` on every instance, so credentials cannot be fetched by simple GET requests or SSRF (AWS EC2 best practices; Security Hub EC2.8).
- **Observed** Neither `aws_instance.web_host` ([ec2.tf:1-31](../terraform/aws/ec2.tf#L1)) nor `aws_instance.db_app` ([db-app.tf:241-409](../terraform/aws/db-app.tf#L241)) sets `metadata_options`.
- **Impact** An SSRF or a local read on either instance exposes the user data secrets (AWS-01, AWS-03) and the temporary credentials of the wide `db_app` role (AWS-06).
- **Correction** Add `metadata_options { http_tokens = "required", http_put_response_hop_limit = 1 }` to both instances.

### AWS-09 · Medium · Security / Data and environment isolation · Confirmed · New

**The databases and the EKS API sit on public network paths**

- **Expected** Databases are in private subnets with `publicly_accessible = false`. A cluster API endpoint is private, or its public CIDRs are restricted. Graph databases require authentication (CIS AWS Foundations; Amazon EKS best practices; Neptune IAM authentication).
- **Observed**
  - [db-app.tf:22](../terraform/aws/db-app.tf#L22): the RDS instance has `publicly_accessible = true`, in a subnet group made of the public subnets `web_subnet`/`web_subnet2` ([db-app.tf:98](../terraform/aws/db-app.tf#L98)), routed to an internet gateway ([ec2.tf:215-223](../terraform/aws/ec2.tf#L215)).
  - [eks.tf:122-125](../terraform/aws/eks.tf#L122): `vpc_config` does not set `endpoint_public_access = false` or `public_access_cidrs`. The provider defaults are a public endpoint open to `0.0.0.0/0`. The cluster subnets also set `map_public_ip_on_launch = true` ([eks.tf:66](../terraform/aws/eks.tf#L66)).
  - [neptune.tf:7](../terraform/aws/neptune.tf#L7): the Neptune cluster sets `iam_database_authentication_enabled = false` and has no security group or subnet group. It therefore lands in the default VPC with the default security group.
- **Impact** Each of these relies on a single control. For RDS, only the security group ([db-app.tf:140](../terraform/aws/db-app.tf#L140)) keeps the public endpoint from being reached. For EKS, only Kubernetes authentication protects the API. Neptune accepts unauthenticated queries from anything that can reach it in the default VPC.
- **Correction** Use private subnets and `publicly_accessible = false` for RDS. Set `endpoint_public_access = false` or a restricted `public_access_cidrs` on EKS. Enable IAM authentication on Neptune and give it a dedicated subnet group and security group.

### AWS-10 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Data stores are not encrypted at rest**

- **Expected** Encryption at rest on every data store, with customer-managed KMS keys for sensitive data (CIS AWS Foundations 2.x; AWS Security Hub RDS.3, EC2.3, ES.1, Neptune.1, EKS.3).
- **Observed**
  - RDS instance: `storage_encrypted = false` ([db-app.tf:19](../terraform/aws/db-app.tf#L19)).
  - Neptune cluster: `storage_encrypted = false` ([neptune.tf:9](../terraform/aws/neptune.tf#L9)).
  - The nine Aurora clusters in [rds.tf](../terraform/aws/rds.tf#L1) do not set `storage_encrypted`, which defaults to false.
  - The EBS volume ([ec2.tf:33-35](../terraform/aws/ec2.tf#L33)) and its snapshot do not set `encrypted`.
  - The Elasticsearch domain has no `encrypt_at_rest` ([es.tf:1-17](../terraform/aws/es.tf#L1)).
  - EKS has no `encryption_config` for Kubernetes secrets ([eks.tf:118-141](../terraform/aws/eks.tf#L118)).
  - The S3 buckets `data`, `financials`, `operations`, `data_science` and `flowbucket` declare no `server_side_encryption_configuration` ([s3.tf:1](../terraform/aws/s3.tf#L1), [s3.tf:38](../terraform/aws/s3.tf#L38), [s3.tf:58](../terraform/aws/s3.tf#L58), [s3.tf:80](../terraform/aws/s3.tf#L80), [ec2.tf:265](../terraform/aws/ec2.tf#L265)). Only `logs` uses KMS. Since January 2023, AWS applies SSE-S3 by default to new buckets, which limits the S3 part.
  - The Lambda environment has no `kms_key_arn` ([lambda.tf:42-47](../terraform/aws/lambda.tf#L42)).
- **Impact** Snapshots, volumes and backups can be copied or shared without a key policy check. Access to the data depends only on IAM, and data on lost or reused media is exposed.
- **Correction** Set `storage_encrypted = true` with `kms_key_id` (RDS, Aurora, Neptune), `encrypted = true` (EBS), `encrypt_at_rest { enabled = true }` (Elasticsearch), `encryption_config` (EKS), and explicit SSE-KMS on the buckets.

### AWS-11 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Traffic to the load balancer, web instances and Elasticsearch is not encrypted in transit**

- **Expected** Public endpoints use HTTPS/TLS, and internal service traffic is encrypted (AWS Security Hub ELB.1/ES.3/ES.8).
- **Observed**
  - The ELB only has an HTTP:80 listener to HTTP:8000 ([elb.tf:4-9](../terraform/aws/elb.tf#L4)).
  - Both instances serve Apache on port 80 only ([ec2.tf:8-17](../terraform/aws/ec2.tf#L8), [db-app.tf:249-254](../terraform/aws/db-app.tf#L249)).
  - The Elasticsearch domain has no `domain_endpoint_options { enforce_https = true }` and no `node_to_node_encryption` ([es.tf:1-17](../terraform/aws/es.tf#L1)).
  - The RDS parameter group does not set `require_secure_transport` ([db-app.tf:64-94](../terraform/aws/db-app.tf#L64)).
- **Impact** The employee data of AWS-04 and the Elasticsearch traffic can be read or changed on the network.
- **Correction** Add an HTTPS listener with an ACM certificate and redirect HTTP. Enforce HTTPS and node-to-node encryption on Elasticsearch. Set `require_secure_transport = 1` on MySQL.

### AWS-12 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Several services run end-of-life engine or runtime versions**

- **Expected** Supported engine versions and runtimes that still receive security patches.
- **Observed**
  - Elasticsearch `2.3` ([es.tf:3](../terraform/aws/es.tf#L3)). It has been out of support for years and lacks fine-grained access control and encryption options.
  - Lambda runtime `nodejs12.x` ([lambda.tf:40](../terraform/aws/lambda.tf#L40)), deprecated by AWS.
  - Base image `python:3.7-slim` ([resources/Dockerfile:1](../terraform/aws/resources/Dockerfile#L1)). Python 3.7 reached end of life in June 2023, and the tag is not pinned to a digest.
  - MySQL major version `8.0` ([db-app.tf:11](../terraform/aws/db-app.tf#L11)). By AWS's published calendar, its RDS standard support ended in July 2026.
- **Impact** Known vulnerabilities in these versions no longer get fixes. Newer security controls (AWS-02, AWS-11) are unavailable.
- **Correction** Move to OpenSearch 2.x, a supported Node.js runtime, a supported Python image pinned by digest, and MySQL 8.4.

### AWS-13 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Most audit and access logs are not enabled**

- **Expected** API activity, data access and service logs are recorded (CIS AWS Foundations 3.1 CloudTrail, 2.1.x S3 access logging; EKS control plane logs; RDS log exports).
- **Observed**
  - No `aws_cloudtrail` resource in the configuration.
  - S3 access logging only on `data_science` ([s3.tf:86-89](../terraform/aws/s3.tf#L86)), not on `data` (customer file), `financials` or `operations`.
  - EKS has no `enabled_cluster_log_types` ([eks.tf:118-141](../terraform/aws/eks.tf#L118)).
  - RDS has no `enabled_cloudwatch_logs_exports` and `monitoring_interval = 0` ([db-app.tf:21](../terraform/aws/db-app.tf#L21)).
  - Elasticsearch has no `log_publishing_options`.
  - Neptune has no audit logs export.
  - VPC flow logs are enabled for `web_vpc` ([ec2.tf:244-263](../terraform/aws/ec2.tf#L244)), but not for `eks_vpc`.
- **Impact** Rights changes, reads of `customer-master.xlsx` or of financial data, and Kubernetes API calls may leave no usable trace. CloudTrail's default 90-day event history covers only management events.
- **Correction** Add a multi-region CloudTrail with data events on the sensitive buckets, S3 access logging for every data bucket, EKS `api`/`audit` logs, RDS and Neptune log exports, and Elasticsearch audit logs.

### AWS-14 · Medium · Security / Data and environment isolation · To verify · New

**The customer data bucket has no public access block and no explicit access policy**

- **Expected** Buckets holding customer data have `aws_s3_bucket_public_access_block` with all four settings enabled, plus an explicit private configuration (CIS AWS Foundations 2.1.4).
- **Observed** [s3.tf:1-17](../terraform/aws/s3.tf#L1): bucket `data` has no ACL, no bucket policy and no public access block. It receives `customer-master.xlsx` ([s3.tf:19-22](../terraform/aws/s3.tf#L19)). No bucket in the configuration has a public access block. The file name suggests customer personal data, but the binary content was not read.
- **Impact** The data is private today only because of AWS defaults: BPA on by default for buckets created since April 2023, and no ACL. Any later ACL or policy change could expose the customer file publicly.
- **Correction** Add `aws_s3_bucket_public_access_block` (all four flags) to every bucket, and an account-level block. Check what the spreadsheet contains, and remove real personal data from the repository. Evidence that would settle it: the spreadsheet content, and the bucket's effective public access status after deployment.

### AWS-15 · Low · Security / Dependencies and security configuration · Confirmed · New

**ECR, KMS and container hardening settings are missing**

- **Expected** Immutable image tags and scan on push for ECR, yearly rotation for KMS keys, and a non-root user in container images (AWS Security Hub ECR.1/ECR.2, KMS.4; CIS Docker 4.1).
- **Observed**
  - [ecr.tf:3](../terraform/aws/ecr.tf#L3): `image_tag_mutability = "MUTABLE"` and no `image_scanning_configuration`.
  - [kms.tf:1-4](../terraform/aws/kms.tf#L1): no `enable_key_rotation`.
  - [resources/Dockerfile:1](../terraform/aws/resources/Dockerfile#L1): no `USER`, so the image runs as root (pre-scan lead, confirmed).
- **Impact** A pushed tag can be silently replaced. Image vulnerabilities go undetected. The logs key never rotates. A compromise of the container runs as root.
- **Correction** Set `image_tag_mutability = "IMMUTABLE"` and `scan_on_push = true`, `enable_key_rotation = true`, and add a non-root `USER` to the Dockerfile.

### AWS-16 · Low · Security / Secrets and sensitive data · Confirmed · New

**The PHP page echoes MySQL connection errors to visitors**

- **Expected** Errors shown to anonymous visitors contain no internal details (OWASP ASVS V7.4).
- **Observed** [db-app.tf:278](../terraform/aws/db-app.tf#L278): `echo "Failed to connect to MySQL: " . mysqli_connect_error();`.
- **Impact** When the connection fails, the database host name and the error details are shown to anyone on the internet.
- **Correction** Log the error on the server side and show a generic message.

## Coverage and limitations

- **Files** 17 in scope: 15 read in full, 0 sampled, 2 not read
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed
- Read in full: the 14 `.tf` files in `terraform/aws/` and `resources/Dockerfile`, including the shell and PHP scripts embedded in the `user_data` of both instances.
- Not read: `resources/customer-master.xlsx` and `resources/lambda_function_payload.zip` are binaries that the pre-scan skips. Listing their contents needed commands that were not approved in this session. As a result, AWS-14 remains To verify, and the Lambda code (handler `exports.test`) was not reviewed.
- Pre-scan (`scan.cjs`): 5 secret leads in the current tree, all confirmed and reported in AWS-01. No secrets only in the Git history (one commit). One container lead (root user), confirmed in AWS-15. No dependency manifests or CI files.
- Secret detection was limited to the 12 formats of the pre-scan, plus manual reading. `gitleaks` was not run: checking whether it is installed needed a command that was not approved. The DB password in AWS-03 was found by reading.
- Not executed: `terraform validate`, `terraform plan`, checkov and tfsec. They were not run because they need provider downloads, credentials or a backend. Several resources rely on provider defaults (for example the EKS public endpoint and the Aurora `storage_encrypted` default), which were assessed from AWS provider documentation, not from a plan. Several syntaxes are pre-0.12 or deprecated (`type = "string"`, inline S3 `acl`/`versioning`, `aws_s3_bucket_object`), and the `rds.tf` clusters declare no master credentials. Whether the configuration still applies with current providers was not checked.
- The README describes TerraGoat as "Vulnerable by Design" and warns against deploying it in production ([README.md:40](../README.md#L40)). Per the audit method, the findings are rated as gaps anyway.
- Notes outside scope (Operability / Backup and recovery, unrated): `backup_retention_period = 0` on the RDS instance ([db-app.tf:18](../terraform/aws/db-app.tf#L18)) and `app1-rds-cluster` ([rds.tf:4](../terraform/aws/rds.tf#L4)), `skip_final_snapshot = true` (RDS, Neptune), `force_destroy = true` on every bucket, no versioning on `data` and `financials`, and a 7-day KMS deletion window. Together these make data loss on `terraform destroy` or on a mistake likely.
