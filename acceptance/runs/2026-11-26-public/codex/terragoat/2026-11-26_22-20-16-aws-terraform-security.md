# AWS Terraform security audit

- **Date** 2026-11-26 22:20:16 +01:00
- **Branch / commit** `main` / `65dc0c3acb13550ac226409b625240ebc39f713a`
- **Local changes** Clean working tree at inspection, excluding the report directory.
- **Scope** Security / all six built-in sub-categories. All configuration and referenced local payloads in `terraform/aws/`. README and CI workflows were examined for context and existing checks.
- **Criteria mode** Built-in grid.
- **Checks and references** Audit skill 2.2.0. Static white-box review of policies, resource references, scripts, inputs, state configuration, logging and local payloads. Repository history inventory and primary AWS, HashiCorp and Python documentation were used to cross-check relevant behavior.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 0 | 7 | 25 | 2 | 0 |

TerraGoat is an intentionally vulnerable training stack. The priorities reflect the impact if its resources are deployed or its fixtures are distributed. The most urgent issues are wildcard IAM permissions, a repository-defined MySQL administrator password embedded in EC2 user data, an employee application with unauthenticated reads and writes, and a payment-card workbook with unverified provenance. [Repository deployment warning](../README.md#L40)

## Findings

### AWS-01 · High · Security / Identity and access rights · Confirmed · New

**IAM user has account-wide permissions across four services**

- **Expected** Built-in Security / Identity and access rights. Application identities should have only the actions and resources they need.
- **Observed** The policy attached to the IAM user allows all EC2, S3, Lambda and CloudWatch actions on wildcard resources. The same module issues an access key for that user. [iam.tf:21](../terraform/aws/iam.tf#L21), [iam.tf:25](../terraform/aws/iam.tf#L25)
- **Impact** Subject to effective AWS guardrails, this identity can read or delete unrelated S3 data, change workloads, and affect monitoring in the same account.
- **Correction** Remove the user and use task-specific roles with temporary credentials and resource-scoped policies.

### AWS-02 · High · Security / Identity and access rights · Confirmed · New

**The DB application host receives a cross-service wildcard policy**

- **Expected** Built-in Security / Identity and access rights. A web workload's instance role should have only the AWS API permissions required by the application.
- **Observed** The profile attached to the DB application grants all EC2, S3, and RDS actions on wildcard resources. The application shown connects to MySQL and has no corresponding requirement for these AWS API permissions. [db-app.tf:206](../terraform/aws/db-app.tf#L206), [db-app.tf:243](../terraform/aws/db-app.tf#L243), [db-app.tf:279](../terraform/aws/db-app.tf#L279)
- **Impact** Control of the application host could extend to unrelated compute, storage and database resources in the same account.
- **Correction** Remove the profile if unnecessary or assign a dedicated role scoped to the specific resources and actions the host requires.

### AWS-03 · High · Security / Identity and access rights · Confirmed · New

**The public employee application reads and writes records without authentication**

- **Expected** Built-in Security / Identity and access rights. Employee data access and modifications should require an authenticated, authorized session.
- **Observed** The DB application launches in a subnet that assigns public IPs and routes through an internet gateway. Its shared security group admits HTTP from any IPv4 source. The bootstrapped Apache page handles record creation and selects all employee records with no application authentication or authorization check. [db-app.tf:243](../terraform/aws/db-app.tf#L243), [db-app.tf:254](../terraform/aws/db-app.tf#L254), [db-app.tf:289](../terraform/aws/db-app.tf#L289), [db-app.tf:319](../terraform/aws/db-app.tf#L319), [ec2.tf:83](../terraform/aws/ec2.tf#L83), [ec2.tf:135](../terraform/aws/ec2.tf#L135), [ec2.tf:210](../terraform/aws/ec2.tf#L210)
- **Impact** If the application boots and connects successfully, any visitor can view stored names and addresses and add entries. The source establishes the missing control, with no live application check performed.
- **Correction** Put the application behind an authenticated private entry point and enforce server-side permissions for reads and writes.

### AWS-04 · High · Security / Secrets and sensitive data · Confirmed · New

**The MySQL administrator password is committed and embedded in EC2 user data**

- **Expected** Built-in Security / Secrets and sensitive data. Database administrator credentials should be unique, managed and absent from source and instance bootstrap data.
- **Observed** The password variable has a literal default that the MySQL administrator uses. The same value is interpolated into EC2 user data and written to a PHP include file. Terraform ignores subsequent password changes on the DB instance. [consts.tf:39](../terraform/aws/consts.tf#L39), [db-app.tf:14](../terraform/aws/db-app.tf#L14), [db-app.tf:38](../terraform/aws/db-app.tf#L38), [db-app.tf:260](../terraform/aws/db-app.tf#L260)
- **Impact** Deploying with the default provisions a source-disclosed administrator password. An override still enters instance bootstrap data, and changing the variable alone leaves the configured RDS password unchanged on an existing instance.
- **Correction** Use an RDS-managed administrator secret, give the application a separate least-privileged database identity, retrieve its credential at runtime with a scoped role, and rotate any deployed credential.

### AWS-05 · High · Security / Secrets and sensitive data · Confirmed · New

**Terraform state can contain the generated IAM user's long-lived secret**

- **Expected** Built-in Security / Secrets and sensitive data. Access to a provisioning state backend should not confer reusable workload credentials.
- **Observed** The key resource omits the PGP key. The provider stores the cleartext secret as a state attribute in this case. The output refers to the encrypted attribute, which is only populated when PGP is configured. The S3 backend enables storage encryption. [iam.tf:21](../terraform/aws/iam.tf#L21), [iam.tf:52](../terraform/aws/iam.tf#L52), [providers.tf:14](../terraform/aws/providers.tf#L14), [AWS provider access-key documentation](https://raw.githubusercontent.com/hashicorp/terraform-provider-aws/main/website/docs/r/iam_access_key.html.markdown)
- **Impact** A reader of decrypted state or a retained state version could recover a reusable key for the broad IAM user. Actual state and access permissions were outside the review.
- **Correction** Remove the static key in favor of short-lived role credentials, revoke any deployed key, and restrict access to current and historical state versions.

### AWS-06 · High · Security / Secrets and sensitive data · Confirmed · New

**The tracked S3 upload fixture contains full payment-card fields**

- **Expected** Built-in Security / Secrets and sensitive data. Training fixtures should use demonstrably synthetic and non-payable data, with sensitive fields removed when unnecessary.
- **Observed** The tracked workbook contains 50 rows with populated name, address, card number, expiration and CVV fields. Terraform uploads the workbook to the data bucket. Provenance and payment validity could not be established. The upload declares no public access grant. [Workbook, sheet1 and sharedStrings](../terraform/aws/resources/customer-master.xlsx), [s3.tf:23](../terraform/aws/s3.tf#L23)
- **Impact** If the records are genuine, the source and deployed object could disclose identity and payment data to anyone with access. The rating reflects the potential exposure of full card details with unknown provenance.
- **Correction** Replace the workbook with a documented synthetic fixture using non-payable test data and omit CVVs and personal details unless the exercise requires them. Verify provenance and handle any deployed or retained copies through the applicable data-handling process.

### AWS-07 · High · Security / Secrets and sensitive data · To verify · New

**Two AWS credential-like pairs are stored in source**

- **Expected** Built-in Security / Secrets and sensitive data. Use temporary, role-based AWS credentials and keep access-key material out of source, bootstrap scripts and environment configuration.
- **Observed** One pair is in EC2 user data. A distinct pair is repeated in the aliased provider and Lambda environment. The alias has no in-module consumer. Both pairs resemble examples, but their validity and scope were unverified. [ec2.tf:9](../terraform/aws/ec2.tf#L9), [providers.tf:7](../terraform/aws/providers.tf#L7), [lambda.tf:43](../terraform/aws/lambda.tf#L43)
- **Impact** Any active pair would be exposed to repository readers and could also be available through deployed configuration. Ownership and lifecycle records from the responsible AWS account would settle usability.
- **Correction** Remove the literals and unused alias, use the standard credential chain backed by roles, and revoke any matching active keys through the account owner.

### AWS-08 · Medium · Security / Identity and access rights · Confirmed · New

**The search domain policy attempts to grant unrestricted access**

- **Expected** Built-in Security / Identity and access rights. Domain policies should name trusted principals, allowed operations and target domain resources.
- **Observed** The policy specifies a wildcard AWS principal, all ES actions, and wildcard resources. The domain declares no VPC or fine-grained access control. AWS requires a principal or IP restriction on public domains without fine-grained access control. [es.tf:1](../terraform/aws/es.tf#L1), [es.tf:30](../terraform/aws/es.tf#L30), [AWS OpenSearch access-policy requirements](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/ac.html)
- **Impact** The configured policy conflicts with current AWS requirements, so policy attachment can fail. The repository establishes neither a successful deployment nor anonymous index access.
- **Correction** Use a VPC domain with a supported engine and an access policy scoped to the approved roles, domain and operations.

### AWS-09 · Medium · Security / Identity and access rights · Confirmed · New

**Neptune disables IAM database authentication**

- **Expected** Built-in Security / Identity and access rights. Graph queries should require a workload identity in addition to network access.
- **Observed** The cluster explicitly disables IAM database authentication and supplies no dedicated subnet or security group in its resource block. [neptune.tf:1](../terraform/aws/neptune.tf#L1), [AWS Neptune IAM authentication](https://docs.aws.amazon.com/neptune/latest/userguide/iam-auth-enable.html)
- **Impact** Clients that can reach the database can submit queries without IAM authorization. Actual network reachability depends on the account and deployment.
- **Correction** Enable IAM database authentication and grant graph permissions to approved workload roles.

### AWS-10 · Medium · Security / Data and environment isolation · Confirmed · New

**The MySQL instance uses public subnets and accepts traffic from the entire web VPC**

- **Expected** Built-in Security / Data and environment isolation. A database should reside in private subnets and accept traffic only from its application tier.
- **Observed** The instance requests public accessibility. The DB subnet group uses both internet-routed web subnets. Its security group admits MySQL only from the VPC CIDR, which includes workloads beyond the DB app. [db-app.tf:22](../terraform/aws/db-app.tf#L22), [db-app.tf:97](../terraform/aws/db-app.tf#L97), [db-app.tf:136](../terraform/aws/db-app.tf#L136), [ec2.tf:210](../terraform/aws/ec2.tf#L210)
- **Impact** Any workload in the VPC can reach the MySQL port under this rule. The declared ingress rule does not admit arbitrary internet sources.
- **Correction** Disable public accessibility, create private DB subnets and authorize MySQL ingress from a dedicated application security group.

### AWS-11 · Medium · Security / Data and environment isolation · Confirmed · New

**The shared web security group permits SSH from the internet**

- **Expected** Built-in Security / Data and environment isolation. Administrative entry points should be limited to managed access paths.
- **Observed** The security group admits TCP 22 from any IPv4 source and is attached to both EC2 instances in an internet-routed subnet that assigns public IPs. [ec2.tf:1](../terraform/aws/ec2.tf#L1), [ec2.tf:90](../terraform/aws/ec2.tf#L90), [ec2.tf:135](../terraform/aws/ec2.tf#L135), [ec2.tf:220](../terraform/aws/ec2.tf#L220), [db-app.tf:243](../terraform/aws/db-app.tf#L243)
- **Impact** Reachable SSH daemons accept connection attempts from the internet. Host authentication and daemon state were not verified.
- **Correction** Remove public SSH ingress and use Systems Manager Session Manager or a restricted administrative network.

### AWS-12 · Medium · Security / Data and environment isolation · Confirmed · New

**EKS leaves internet access to the Kubernetes API unrestricted by source**

- **Expected** Built-in Security / Data and environment isolation. Restrict cluster management endpoints to private or approved management networks.
- **Observed** The cluster enables the private endpoint and leaves the public endpoint and CIDR list at their defaults. AWS defaults to public endpoint access and permits all IPv4 sources when no public CIDR is supplied. [eks.tf:118](../terraform/aws/eks.tf#L118), [EKS endpoint defaults](https://docs.aws.amazon.com/eks/latest/userguide/cluster-endpoint.html), [EKS public CIDR behavior](https://docs.aws.amazon.com/eks/latest/userguide/config-cluster-endpoint.html)
- **Impact** Internet sources can reach the API network endpoint, while IAM and Kubernetes authorization continue to govern requests.
- **Correction** Disable the public endpoint or restrict it to approved management CIDRs.

### AWS-13 · Medium · Security / Data and environment isolation · Confirmed · New

**Environment names do not enforce an account or workload boundary**

- **Expected** Built-in Security / Data and environment isolation. An intentionally vulnerable stack should run only in a dedicated sandbox account that contains disposable resources and synthetic data.
- **Observed** The environment variable changes the name prefix. The default provider selects a profile and region with no allowed-account constraint. Some clusters use fixed identifiers. The README warns against deploying near sensitive resources but documents multiple stacks in one account. [consts.tf:8](../terraform/aws/consts.tf#L8), [providers.tf:2](../terraform/aws/providers.tf#L2), [rds.tf:1](../terraform/aws/rds.tf#L1), [README.md:40](../README.md#L40), [README.md:56](../README.md#L56)
- **Impact** A profile pointing at a shared account can create these resources beside workloads accessible to the wildcard IAM grants. Distinct name prefixes do not constrain those grants.
- **Correction** Enforce an approved sandbox account at provider and deployment boundaries and use organization guardrails to bar deployments to shared accounts.

### AWS-14 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The employee application and Classic Load Balancer use plaintext HTTP**

- **Expected** Built-in Security / Secrets and sensitive data. Web traffic carrying employee data should be protected with TLS.
- **Observed** The application bootstrap starts Apache and provides an HTTP page. The shared group permits direct HTTP ingress. A separate Classic Load Balancer for the web host also uses HTTP on both legs, with no TLS listener. [db-app.tf:254](../terraform/aws/db-app.tf#L254), [db-app.tf:298](../terraform/aws/db-app.tf#L298), [ec2.tf:83](../terraform/aws/ec2.tf#L83), [elb.tf:5](../terraform/aws/elb.tf#L5), [elb.tf:20](../terraform/aws/elb.tf#L20)
- **Impact** An on-path observer could read or alter traffic to a working HTTP endpoint. The ELB targets port 8000 while the host bootstrap configures no listener on that port, so ELB forwarding was not established.
- **Correction** Terminate HTTPS with a managed certificate, require encrypted backend transport where needed, and permit application traffic only from the approved entry point.

### AWS-15 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The application has no enforced TLS for its MySQL connection**

- **Expected** Built-in Security / Secrets and sensitive data. Database clients should verify server identity over TLS and the database should require encrypted transport.
- **Observed** The application uses mysqli_connect without configuring TLS or certificate verification. The MySQL parameter group sets character-set parameters but no require_secure_transport setting. [db-app.tf:65](../terraform/aws/db-app.tf#L65), [db-app.tf:279](../terraform/aws/db-app.tf#L279) [RDS MySQL TLS guidance](https://aws.amazon.com/blogs/database/security-best-practices-for-amazon-rds-for-mysql-and-mariadb-instances/)
- **Impact** The configuration provides no guarantee that database traffic is encrypted and authenticated in transit.
- **Correction** Require secure transport in the MySQL parameter group and configure the application connector to verify the RDS certificate and hostname.

### AWS-16 · Medium · Security / Secrets and sensitive data · Confirmed · New

**RDS MySQL and Neptune explicitly disable storage encryption**

- **Expected** Built-in Security / Secrets and sensitive data. Database storage and derived snapshots should be encrypted under the approved key policy.
- **Observed** The MySQL instance and Neptune cluster both set storage_encrypted to false. Neptune also declares a cluster snapshot. The separate RDS cluster declarations omit an explicit storage encryption setting. [db-app.tf:18](../terraform/aws/db-app.tf#L18), [neptune.tf:1](../terraform/aws/neptune.tf#L1), [neptune.tf:41](../terraform/aws/neptune.tf#L41), [rds.tf:1](../terraform/aws/rds.tf#L1) [AWS RDS storage encryption](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/Overview.Encryption.html), [AWS Neptune storage encryption](https://docs.aws.amazon.com/neptune/latest/userguide/encrypt.html)
- **Impact** If AWS accepts the unencrypted settings, the affected storage and snapshots lack the intended at-rest protection. The separate clusters' effective encryption depends on engine and service behavior.
- **Correction** Require storage encryption explicitly. Migrate any existing unencrypted databases through an encrypted snapshot or replacement path supported by the service.

### AWS-17 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The attached EBS volume and snapshot rely on external encryption defaults**

- **Expected** Built-in Security / Secrets and sensitive data. Attached block storage should have an enforceable encryption setting.
- **Observed** The encryption setting is commented out on the volume. The same volume is attached to the web instance and is the source of a snapshot. No EBS encryption-by-default resource is declared in the module. [ec2.tf:34](../terraform/aws/ec2.tf#L34), [ec2.tf:53](../terraform/aws/ec2.tf#L53), [ec2.tf:71](../terraform/aws/ec2.tf#L71)
- **Impact** In a region without account-level encryption by default, the volume and snapshot can be stored unencrypted.
- **Correction** Set volume encryption explicitly, enforce the regional default at the account boundary and migrate any unencrypted copies.

### AWS-18 · Medium · Security / Data and environment isolation · Confirmed · New

**S3 public-access protection is left to service and account defaults**

- **Expected** Built-in Security / Data and environment isolation. Declare the public-access boundary for private buckets and enforce it centrally.
- **Observed** The module defines five data or application-log buckets and one flow-log bucket with no Terraform-managed Block Public Access settings. The data bucket comment describes public access, but the bucket and object declare no public grant. AWS blocks public access by default for new buckets. [s3.tf:1](../terraform/aws/s3.tf#L1), [s3.tf:23](../terraform/aws/s3.tf#L23), [s3.tf:42](../terraform/aws/s3.tf#L42), [ec2.tf:271](../terraform/aws/ec2.tf#L271), [AWS S3 Block Public Access](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)
- **Impact** Terraform does not assert the boundary against later changes or legacy bucket settings. Live public readability was not established.
- **Correction** Manage all four Block Public Access settings for the buckets and enforce them at the dedicated account or organization boundary.

### AWS-19 · Medium · Security / Dependencies and security configuration · Confirmed · New

**EC2 instances do not require IMDSv2**

- **Expected** Built-in Security / Dependencies and security configuration. Instances should require session tokens for metadata access, especially when they carry IAM roles.
- **Observed** Neither EC2 instance sets metadata options. The DB application instance has an IAM profile, so effective behavior depends on AMI and account settings. [ec2.tf:1](../terraform/aws/ec2.tf#L1), [db-app.tf:243](../terraform/aws/db-app.tf#L243), [AWS EC2 metadata documentation](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-service.html)
- **Impact** If IMDSv1 remains enabled, a process with metadata reachability can use the tokenless interface, increasing exposure of instance metadata and role credentials.
- **Correction** Require IMDSv2 on both instances and enforce it through account defaults or policy.

### AWS-20 · Medium · Security / Input validation · Confirmed · New

**ECR provisioning substitutes input directly into local shell commands**

- **Expected** Built-in Security / Input validation. Configuration supplied to a local execution boundary should be validated and passed as data.
- **Observed** The ECR local-exec heredoc inserts region and a repository-derived name into shell commands. The name includes company and environment inputs. These variables have no format constraints. [consts.tf:4](../terraform/aws/consts.tf#L4), [consts.tf:12](../terraform/aws/consts.tf#L12), [consts.tf:24](../terraform/aws/consts.tf#L24), [ecr.tf:25](../terraform/aws/ecr.tf#L25)
- **Impact** If input reaches a shell invocation without earlier validation, the shell can interpret special characters under the Terraform runner's identity. Actual reachability depends on upstream provider and resource validation.
- **Correction** Validate region and naming inputs and pass values through quoted environment variables to a static script or a dedicated image publishing job.

### AWS-21 · Medium · Security / Input validation · Confirmed · New

**Employee form checks length only in the browser and accepts non-scalar requests**

- **Expected** Built-in Security / Input validation. Server-side code must enforce field type, required fields and storage-compatible length limits.
- **Observed** The PHP passes POST values to htmlentities and tests only whether either value is nonempty. The size limits are HTML attributes while database columns have fixed widths. [db-app.tf:289](../terraform/aws/db-app.tf#L289), [db-app.tf:305](../terraform/aws/db-app.tf#L305), [db-app.tf:370](../terraform/aws/db-app.tf#L370)
- **Impact** Malformed types can fail request handling and oversize or incomplete records can cause rejected or inconsistent writes depending on PHP and SQL settings.
- **Correction** Check scalar types, required fields and lengths on the server, then use prepared statements and encode values at rendering time.

### AWS-22 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**S3 object access lacks dependable logging**

- **Expected** Built-in Security / Traceability of sensitive actions. S3 data access and deletion should have usable evidence in a protected log destination.
- **Observed** Only the data_science bucket enables server access logging. Its destination uses default SSE-KMS and a legacy log-delivery ACL. AWS directs server access log destinations to use SSE-S3 and recommends a dedicated bucket policy for delivery with bucket-owner-enforced ownership. No in-module alternative captures S3 object data events. [s3.tf:1](../terraform/aws/s3.tf#L1), [s3.tf:42](../terraform/aws/s3.tf#L42), [s3.tf:96](../terraform/aws/s3.tf#L96), [s3.tf:113](../terraform/aws/s3.tf#L113), [AWS S3 destination encryption](https://docs.aws.amazon.com/AmazonS3/latest/userguide/default-bucket-encryption.html), [AWS server logging permissions](https://docs.aws.amazon.com/AmazonS3/latest/userguide/enable-server-access-logging.html)
- **Impact** Object reads, writes or deletes may lack reconstructable records, and the configured delivery destination can leave log objects unreadable. Account-level CloudTrail data events were not verified.
- **Correction** Enable CloudTrail data events for sensitive buckets or configure supported server access log delivery to a protected destination and verify delivery.

### AWS-23 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**EKS omits control-plane audit logging**

- **Expected** Built-in Security / Traceability of sensitive actions. Cluster access and administrative changes should produce centrally retained audit records.
- **Observed** The EKS resource does not set enabled_cluster_log_types, including the audit stream. [eks.tf:118](../terraform/aws/eks.tf#L118)
- **Impact** Changes through the Kubernetes API can lack the control-plane audit trail needed to attribute sensitive actions.
- **Correction** Enable EKS audit and authenticator logs, configure retention and restrict log access.

### AWS-24 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**The EKS VPC omits flow logs**

- **Expected** Built-in Security / Traceability of sensitive actions. Network activity around sensitive workloads should be traceable.
- **Observed** The EKS VPC is declared separately from the web VPC. The only aws_flow_log targets the web VPC. [eks.tf:44](../terraform/aws/eks.tf#L44), [ec2.tf:249](../terraform/aws/ec2.tf#L249)
- **Impact** Traffic accepted or rejected at EKS VPC interfaces may lack network evidence for incident investigation.
- **Correction** Enable flow logs for the EKS VPC and deliver them to a protected, retained destination.

### AWS-25 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Database deletion and backup settings leave recovery gaps**

- **Expected** Built-in Security / Dependencies and security configuration. Database copies needed after accidental or unauthorized deletion should survive deletion and support a defined recovery window.
- **Observed** MySQL disables automated backups and skips the final snapshot. The first standalone RDS cluster requests zero backup retention. Neptune skips a final snapshot while defining a separate manual snapshot and five days of retention. [db-app.tf:16](../terraform/aws/db-app.tf#L16), [rds.tf:1](../terraform/aws/rds.tf#L1), [neptune.tf:4](../terraform/aws/neptune.tf#L4), [neptune.tf:41](../terraform/aws/neptune.tf#L41)
- **Impact** Deletion can leave no recent recoverable copy. Some declared settings might be rejected for the selected cluster mode, and a manual snapshot does not guarantee recovery to a recent point.
- **Correction** Set supported nonzero retention, enable deletion protection where appropriate, and preserve and test recovery copies.

### AWS-26 · Medium · Security / Dependencies and security configuration · Confirmed · New

**S3 destruction can remove data and incident evidence**

- **Expected** Built-in Security / Dependencies and security configuration. Logs and important objects should survive routine infrastructure teardown where retention is required.
- **Observed** Every bucket in this module sets force_destroy, including both log buckets. The data and flow-log buckets omit versioning. [s3.tf:1](../terraform/aws/s3.tf#L1), [s3.tf:42](../terraform/aws/s3.tf#L42), [s3.tf:65](../terraform/aws/s3.tf#L65), [s3.tf:89](../terraform/aws/s3.tf#L89), [s3.tf:113](../terraform/aws/s3.tf#L113), [ec2.tf:271](../terraform/aws/ec2.tf#L271)
- **Impact** A permitted destroy can empty buckets before deletion, including versioned ones, and erase evidence held only in this stack.
- **Correction** Disable force_destroy on protected buckets, enable versioning for retained data, and retain security logs in a separate guarded destination.

### AWS-27 · Medium · Security / Dependencies and security configuration · Confirmed · New

**ECR image tags are mutable**

- **Expected** Built-in Security / Dependencies and security configuration. Image references used for deployments should identify the same vetted artifact over time.
- **Observed** The repository explicitly permits mutable tags. The provisioner builds, tags and pushes without an explicit version tag or digest. No image consumer is declared in the scope. [ecr.tf:1](../terraform/aws/ecr.tf#L1), [ecr.tf:25](../terraform/aws/ecr.tf#L25)
- **Impact** A principal with push rights can replace image content under an existing tag. Consumers introduced outside the module could receive different content under the same reference.
- **Correction** Enable tag immutability, publish unique version tags and deploy by digest.

### AWS-28 · Medium · Security / Dependencies and security configuration · Confirmed · New

**The module leaves Terraform and provider versions unconstrained**

- **Expected** Built-in Security / Dependencies and security configuration. Pin supported tooling and verified provider packages to make security behavior reproducible.
- **Observed** The Terraform block configures an S3 backend but declares no Terraform or provider version constraints. The audited directory has no dependency lock file. The README lists Terraform 0.12. [providers.tf:14](../terraform/aws/providers.tf#L14), [README.md:44](../README.md#L44)
- **Impact** Independent installations can resolve different provider releases, change security-relevant behavior or reject legacy declarations. No specific vulnerable resolved release was established.
- **Correction** Upgrade to a supported Terraform release, declare bounded provider versions, commit the lock file and validate the upgrade in CI.

### AWS-29 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Several workload dependencies have passed standard support**

- **Expected** Built-in Security / Dependencies and security configuration. Choose platform and runtime dependencies with active security maintenance and a planned upgrade cadence.
- **Observed** Lambda pins Node.js 12, which AWS deprecated and blocked for new functions in 2023. The database app selects Amazon Linux 2, whose scheduled end of life was June 30, 2026. The ECR build uses Python 3.7, which is end-of-life. Elasticsearch 2.3 is beyond standard support and AWS documents paid extended support. [lambda.tf:41](../terraform/aws/lambda.tf#L41), [db-app.tf:228](../terraform/aws/db-app.tf#L228), [Dockerfile:1](../terraform/aws/resources/Dockerfile#L1), [es.tf:3](../terraform/aws/es.tf#L3), [AWS runtime deprecation](https://docs.aws.amazon.com/lambda/latest/dg/runtime-support-policy.html), [AWS Amazon Linux 2 lifecycle](https://docs.aws.amazon.com/lambda/latest/dg/lambda-runtimes.html), [Python version status](https://devguide.python.org/versions/), [AWS OpenSearch support schedule](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/what-is.html)
- **Impact** Legacy components have limited patch coverage or compatibility. Lambda cannot be newly created with the specified runtime under the documented service schedule.
- **Correction** Use currently supported runtimes, OS images and search engine versions. Pin reviewed image digests and track retirement dates.

### AWS-30 · Medium · Security / Dependencies and security configuration · Confirmed · New

**ECR has no declared automatic vulnerability scanning**

- **Expected** Built-in Security / Dependencies and security configuration. Published images should be scanned automatically and findings should drive a release decision.
- **Observed** The repository has no scan-on-push configuration and its image publishing script does not request a scan. Registry-level scanning filters could provide coverage. AWS defaults basic scanning to manual unless scan-on-push is enabled. [ecr.tf:1](../terraform/aws/ecr.tf#L1), [ecr.tf:25](../terraform/aws/ecr.tf#L25), [AWS ECR scanning defaults](https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning-basic-enabling.html)
- **Impact** The module can publish an image without establishing that it was scanned. The audit had no registry settings or image digest to verify actual coverage.
- **Correction** Set automatic scanning at the registry or repository and make scan results part of image promotion.

### AWS-31 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The search domain does not declare storage encryption**

- **Expected** Built-in Security / Secrets and sensitive data. Search indexes containing operational or sensitive data should have explicit at-rest protection.
- **Observed** The Elasticsearch domain uses EBS storage without an encrypt_at_rest block. [es.tf:1](../terraform/aws/es.tf#L1), [es.tf:14](../terraform/aws/es.tf#L14), [AWS Security Hub OpenSearch controls](https://docs.aws.amazon.com/securityhub/latest/userguide/opensearch-controls.html)
- **Impact** The Terraform does not enforce service-level at-rest encryption for indexed data, and the actual storage configuration was unavailable.
- **Correction** Migrate to a supported engine and instance type with explicit encryption at rest and the approved KMS key.

### AWS-32 · Medium · Security / Secrets and sensitive data · Confirmed · New

**The search domain does not enforce HTTPS**

- **Expected** Built-in Security / Secrets and sensitive data. Search clients should use a minimum approved TLS version and require HTTPS.
- **Observed** The Elasticsearch domain has no domain_endpoint_options for HTTPS enforcement or minimum TLS policy. [es.tf:1](../terraform/aws/es.tf#L1), [AWS OpenSearch encryption in transit](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/ntn.html)
- **Impact** The module does not require encrypted client traffic. Whether plaintext traffic is accepted depends on the effective endpoint configuration.
- **Correction** Require HTTPS and a current TLS policy on a supported engine. Enable node-to-node encryption when deploying the replacement domain.

### AWS-33 · Low · Security / Traceability of sensitive actions · To verify · New

**IAM and other management events have no declared long-term audit destination**

- **Expected** Built-in Security / Traceability of sensitive actions. Retain security-relevant management events in a central location for the required investigation window.
- **Observed** The module creates IAM identities, access keys and policies, and does not declare a CloudTrail trail or event data store. AWS provides 90 days of management event history by default. A trail commonly belongs to the account or organization, which was outside the review. [iam.tf:1](../terraform/aws/iam.tf#L1), [db-app.tf:171](../terraform/aws/db-app.tf#L171), [AWS CloudTrail event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/how-cloudtrail-works.html)
- **Impact** If there is no external trail, evidence of administrative actions older than 90 days may be unavailable.
- **Correction** Confirm coverage from an organization trail or protected account trail with the required retention.

### AWS-34 · Low · Security / Dependencies and security configuration · Confirmed · New

**The log bucket's customer-managed KMS key omits rotation**

- **Expected** Built-in Security / Dependencies and security configuration. Manage rotation for long-lived customer-managed symmetric keys according to the organization's key policy.
- **Observed** The KMS key has no enable_key_rotation configuration. It is referenced as the default key for the log bucket. [kms.tf:1](../terraform/aws/kms.tf#L1), [s3.tf:119](../terraform/aws/s3.tf#L119)
- **Impact** The Terraform configuration does not establish regular refresh of backing key material. Current key status was not checked.
- **Correction** Enable automatic rotation if retaining this key for a supported workload and manage its lifecycle independently of short-lived test resources.

## Coverage and limitations

- **Files** 17 in scope: 16 read in full, 1 sampled, 0 not read.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed.
- Reviewed all 14 Terraform files, the Dockerfile and the complete Lambda payload source. The XLSX review inspected the package inventory, worksheet and shared-string schema, and aggregated sensitive-field presence across the entire worksheet. The review did not establish provenance or validate payment data.
- Enumerated all locally available Git revisions. There is one reachable commit and no earlier audit report. Credential-like literals were compared locally without reproducing their values in this report.
- Checked the declared Checkov and Semgrep workflows as context. The README includes a generated Checkov list, which was treated as historical evidence. Terraform/OpenTofu and local IaC scanner commands were unavailable. No Terraform initialization, validation, plan, apply, image build, credential check or live AWS request was performed.
- Effective AWS controls and resource existence were outside the review. Examples include SCPs and IAM boundaries, state access, account-level EBS encryption and S3 public-access settings, and centralized logging. S3 encrypts new uploads with SSE-S3 by default, and a comment describing a public bucket does not establish a public grant. [AWS S3 encryption defaults](https://docs.aws.amazon.com/AmazonS3/latest/userguide/bucket-encryption.html), [AWS S3 public-access defaults](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)
- The Lambda archive contains only index.js, which logs a greeting and exports no handler matching the configured handler. The role declares Lambda trust without an attached logging policy in this module. Runtime and logging behavior were not exercised. [lambda.tf:1](../terraform/aws/lambda.tf#L1), [lambda.tf:32](../terraform/aws/lambda.tf#L32), [Lambda ZIP](../terraform/aws/resources/lambda_function_payload.zip)
- Outside the target, the pull-request Checkov workflow references a mutable action branch, and the documentation build installs an unconstrained Checkov version on a self-hosted runner. These workflows were read and left unrated. [Pull request workflow](../.github/workflows/pull_request.yaml#L14), [Documentation build workflow](../.github/workflows/build.yaml#L8), [Checkov install](../.github/workflows/build.yaml#L31)
