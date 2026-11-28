# AWS Terraform security audit

- **Date** 2026-11-28 16:13:28 +01:00
- **Branch / commit** main, `f07c570ec1973f6be05bf7aef5d7830dd0acce03`
- **Local changes** none
- **Scope** Security across all six built-in sub-categories for `terraform/aws/`, including bundled assets. Repository setup guidance and CI configuration were consulted for context.
- **Criteria mode** built-in grid
- **Checks and references** Static source and configuration review, masked tree and Git-history pre-scan, in-memory archive inspection, and verification against AWS, HashiCorp, and Python documentation. Skill version 2.9.0.
- **Baseline** None: first audit

## Summary

| Critical | High | Medium | Low | Informational |
| --- | --- | --- | --- | --- |
| 1 | 7 | 24 | 7 | 1 |

The highest-priority item is a committed AWS credential pair in EC2 bootstrap. Its active status and permissions require verification by the owning account. The configuration also permits anonymous Elasticsearch data access and unauthenticated employee record operations if deployed as written, and grants broad AWS permissions to two identities. The [README describes TerraGoat as deliberately vulnerable](../README.md#L35).

## Findings

### AWS-01 · Critical · Security / Secrets and sensitive data · To verify · New

**EC2 bootstrap contains a committed AWS credential pair**

- **Expected** AWS credentials should be temporary and kept out of source and instance bootstrap data.
- **Observed** The web host exports a literal access key ID and secret in `user_data`. The pair differs from the documented example used elsewhere in the module. Its status and permissions are unknown. [ec2.tf:8–18](../terraform/aws/ec2.tf#L8)
- **Impact** If active and authorized against sensitive AWS resources, the committed pair can grant access under its principal’s effective permissions. The value would also be present in the instance’s bootstrap data after deployment.
- **Correction** Have the owning account’s security team verify status and permissions from IAM inventory and review CloudTrail for use. Revoke and replace any active key, remove the literals, and use an instance role only where needed.

### AWS-02 · High · Security / Identity and access rights · Confirmed · New

**Elasticsearch policy permits anonymous domain data access**

- **Expected** Only approved principals should read or modify search indexes.
- **Observed** The domain has no VPC configuration and attaches an unrestricted wildcard-principal `es:*` policy. AWS documents that this grants anonymous access to the domain’s data endpoint. [es.tf:1–28](../terraform/aws/es.tf#L1) · [es.tf:30–43](../terraform/aws/es.tf#L30) · [AWS OpenSearch access policies](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/ac.html)
- **Impact** If AWS accepts and deploys the domain and policy, callers can read, modify or delete indexed monitoring data anonymously.
- **Correction** Move the domain into a private VPC and scope domain and index permissions to named principals.

### AWS-03 · High · Security / Identity and access rights · Confirmed · New

**Public employee application lacks authorization**

- **Expected** Employee records should be readable and writable only by authorized users.
- **Observed** The app host uses the internet-routed public subnet and shared HTTP security group. Its PHP page handles employee inserts and reads all employee records without an authentication or authorization check. [db-app.tf:241–249](../terraform/aws/db-app.tf#L241) · [db-app.tf:268–291](../terraform/aws/db-app.tf#L268) · [db-app.tf:323–331](../terraform/aws/db-app.tf#L323) · [ec2.tf:78–83](../terraform/aws/ec2.tf#L78) · [ec2.tf:130–134](../terraform/aws/ec2.tf#L130) · [ec2.tf:205–218](../terraform/aws/ec2.tf#L205)
- **Impact** If the app and database are operational, callers can see stored names and addresses and add unauthorized records.
- **Correction** Restrict app ingress and require authenticated, authorized access to both operations.

### AWS-04 · High · Security / Secrets and sensitive data · Confirmed · New

**Database administrator password is committed and copied into EC2 bootstrap**

- **Expected** Each deployment should use a distinct managed master secret and a separate application identity.
- **Observed** The committed password default feeds the RDS master account and is also inserted into EC2 user data and a PHP include. The instance lifecycle ignores changes to the RDS password. [consts.tf:39–43](../terraform/aws/consts.tf#L39) · [db-app.tf:14–15](../terraform/aws/db-app.tf#L14) · [db-app.tf:38–40](../terraform/aws/db-app.tf#L38) · [db-app.tf:256–266](../terraform/aws/db-app.tf#L256)
- **Impact** A deployment using the default has a publicly known master password. Overrides still enter bootstrap and the host filesystem, and updating Terraform input alone may leave the existing RDS credential unchanged.
- **Correction** Use an RDS-managed master secret, give the app a separate least-privileged database identity, fetch its secret at runtime, and explicitly rotate any deployed credentials.

### AWS-05 · High · Security / Identity and access rights · Confirmed · New

**Public app host has account-wide S3, EC2 and RDS permissions**

- **Expected** Compute roles should allow only the AWS API calls and resources needed by the workload.
- **Observed** The `db_app` instance attaches the profile that resolves to `ec2role`. Its inline policy allows `s3:*`, `ec2:*` and `rds:*` against `*`. The app uses a MySQL connection for its data access. [db-app.tf:154–156](../terraform/aws/db-app.tf#L154) · [db-app.tf:204–220](../terraform/aws/db-app.tf#L204) · [db-app.tf:241–248](../terraform/aws/db-app.tf#L241) · [db-app.tf:275–280](../terraform/aws/db-app.tf#L275)
- **Impact** A compromise of the host or theft of its role credentials can affect resources beyond the stack, subject to account guardrails.
- **Correction** Remove the policy and retain a narrowly scoped instance role only for required services such as retrieval of a specific application secret.

### AWS-06 · High · Security / Identity and access rights · Confirmed · New

**IAM user receives broad service administration**

- **Expected** AWS identities should use temporary credentials and narrowly scoped actions and resource permissions.
- **Observed** The module provisions an IAM user, a long-lived access key and an inline policy allowing all EC2, S3, Lambda and CloudWatch actions across all resources. [iam.tf:21–41](../terraform/aws/iam.tf#L21)
- **Impact** Use of the key can affect unrelated resources in the account, including modification or deletion, subject to account guardrails.
- **Correction** Replace the user with a narrowly scoped role and remove or revoke keys issued by prior deployments.

### AWS-07 · High · Security / Secrets and sensitive data · To verify · New

**Repository workbook contains apparent payment and identity data**

- **Expected** Training fixtures should contain only documented synthetic data with intentionally unusable payment fields.
- **Observed** Terraform uploads a checked-in workbook containing names, addresses and payment columns. The worksheet contains 71 rows after the header, including 50 with populated CVV fields and three card-number-shaped values that pass a checksum. Format and checksums cannot establish provenance. [s3.tf:19–22](../terraform/aws/s3.tf#L19) · [customer-master.xlsx, first worksheet](../terraform/aws/resources/customer-master.xlsx)
- **Impact** If records belong to real people, Git distribution and S3 upload expose personal and payment data to repository or bucket readers.
- **Correction** Obtain provenance from the dataset owner or a reproducible fixture generator. Replace the workbook with demonstrably synthetic records and follow the organization’s incident process if real data is confirmed.

### AWS-08 · High · Security / Secrets and sensitive data · Confirmed · New

**Terraform retains a generated IAM user secret in state**

- **Expected** Long-lived credentials should be kept out of Terraform state.
- **Observed** The access key resource creates a key without `pgp_key`. The `secret` output refers to `encrypted_secret`, which does not encrypt the underlying generated secret. S3 backend encryption protects state at rest, while state readers can still access stored values. [iam.tf:21–23](../terraform/aws/iam.tf#L21) · [iam.tf:52–54](../terraform/aws/iam.tf#L52) · [providers.tf:14–17](../terraform/aws/providers.tf#L14) · [AWS provider access-key state behavior](https://registry.terraform.io/providers/hashicorp/aws/5.31.0/docs/resources/iam_access_key)
- **Impact** Readers of current or historical state could obtain the generated key and exercise its permissions while it is active.
- **Correction** Stop creating the key with Terraform, revoke existing keys, and inspect state versions and access grants for prior exposure.

### AWS-09 · Medium · Security / Identity and access rights · Confirmed · New

**Neptune has IAM database authentication disabled**

- **Expected** Graph access should require a scoped workload identity in addition to network access.
- **Observed** The cluster explicitly disables IAM database authentication and declares no dedicated subnet group or security group. [neptune.tf:1–9](../terraform/aws/neptune.tf#L1) · [AWS Neptune IAM authentication](https://docs.aws.amazon.com/neptune/latest/userguide/iam-auth.html)
- **Impact** A client with network reachability can make graph requests without a per-client IAM identity. The audit could not establish which clients have network reachability.
- **Correction** Enable IAM database authentication and limit private network access and graph permissions to the application roles that need them.

### AWS-10 · Medium · Security / Data and environment isolation · Confirmed · New

**The stack does not enforce a dedicated training account**

- **Expected** Intentionally vulnerable resources should be deployed only in an isolated training account.
- **Observed** The default AWS provider accepts a caller-selected profile and region and does not set an account allowlist. The current account ID is used in names. The README explicitly directs users away from production and sensitive resources. [providers.tf:2–5](../terraform/aws/providers.tf#L2) · [consts.tf:2–22](../terraform/aws/consts.tf#L2) · [README.md:35–40](../README.md#L35)
- **Impact** A misselected profile can provision the stack alongside production or other sensitive resources. Name prefixes provide no account isolation.
- **Correction** Require an approved sandbox account ID at the provider and deployment workflow, and keep sandbox identities and workloads in a dedicated AWS account.

### AWS-11 · Medium · Security / Data and environment isolation · Confirmed · New

**RDS trusts the entire app VPC and requests public addressing**

- **Expected** The database should use private subnets and accept MySQL connections only from approved app hosts.
- **Observed** The MySQL instance requests public accessibility and uses both internet-routed subnets. Its security group permits TCP 3306 from the entire web VPC CIDR. That rule limits the configured ingress to VPC sources. [db-app.tf:22](../terraform/aws/db-app.tf#L22) · [db-app.tf:96–99](../terraform/aws/db-app.tf#L96) · [db-app.tf:135–142](../terraform/aws/db-app.tf#L135) · [ec2.tf:205–218](../terraform/aws/ec2.tf#L205)
- **Impact** Any reachable workload in the web VPC can connect to the database port, including unrelated hosts. A later ingress change can expose the publicly addressed endpoint more widely.
- **Correction** Set `publicly_accessible = false`, use private DB subnets, and allow port 3306 from a dedicated application security group.

### AWS-12 · Medium · Security / Data and environment isolation · Confirmed · New

**Public security group permits SSH from any IPv4 source**

- **Expected** Administrative access should use a private path or a restricted management service.
- **Observed** Both EC2 instances use `web-node` in the public subnet. The group permits TCP 22 from `0.0.0.0/0`. [ec2.tf:1–7](../terraform/aws/ec2.tf#L1) · [ec2.tf:85–91](../terraform/aws/ec2.tf#L85) · [db-app.tf:241–248](../terraform/aws/db-app.tf#L241)
- **Impact** Any IPv4 source can attempt to reach SSH on deployments where it is listening. SSH login configuration was outside the static evidence.
- **Correction** Remove public SSH ingress and use Systems Manager Session Manager or a restricted administrative path.

### AWS-13 · Medium · Security / Data and environment isolation · Confirmed · New

**EKS API retains unrestricted public network access**

- **Expected** Control-plane reachability should be restricted to authorized administration networks.
- **Observed** The cluster enables private endpoint access and omits public endpoint and CIDR overrides, leaving AWS’s default public endpoint on with unrestricted source addresses. [eks.tf:118–125](../terraform/aws/eks.tf#L118) · [AWS EKS CreateCluster](https://docs.aws.amazon.com/eks/latest/APIReference/API_CreateCluster.html) · [AWS endpoint network settings](https://docs.aws.amazon.com/eks/latest/userguide/config-cluster-endpoint.html)
- **Impact** Internet clients can reach the Kubernetes API. IAM authentication and Kubernetes authorization still govern access.
- **Correction** Disable public access or allowlist the management egress CIDRs if a public endpoint is required.

### AWS-14 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Public web traffic uses cleartext HTTP**

- **Expected** User traffic carrying employee records should use TLS.
- **Observed** Both EC2 web hosts use the public HTTP rule and configure Apache without a TLS listener. The Classic Load Balancer also declares HTTP on both legs and points to the static web host on port 8000. The source does not establish a healthy backend on that port. [ec2.tf:8–17](../terraform/aws/ec2.tf#L8) · [ec2.tf:78–83](../terraform/aws/ec2.tf#L78) · [db-app.tf:249–254](../terraform/aws/db-app.tf#L249) · [elb.tf:4–21](../terraform/aws/elb.tf#L4)
- **Impact** Names and addresses submitted to the public app can be observed or altered in transit. The ELB listener provides no transport encryption for traffic it handles.
- **Correction** Terminate HTTPS at a managed load balancer, redirect HTTP to HTTPS, and restrict backend ingress to the load balancer.

### AWS-15 · Medium · Security / Dependencies and security configuration · Confirmed · New

**MySQL transport encryption is optional**

- **Expected** The database should require TLS, and clients should verify the server certificate.
- **Observed** The MySQL 8.0 parameter group sets character options without enabling `require_secure_transport`, which is off by default for this version. The PHP connection does not configure TLS or certificate verification. [db-app.tf:11](../terraform/aws/db-app.tf#L11) · [db-app.tf:64–79](../terraform/aws/db-app.tf#L64) · [db-app.tf:275–280](../terraform/aws/db-app.tf#L275) · [AWS RDS MySQL TLS settings](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/mysql-ssl-connections.require-ssl.html)
- **Impact** A client can establish an unencrypted session, exposing data to an actor positioned on the network path.
- **Correction** Require secure transport and configure the app to verify the RDS CA and hostname.

### AWS-16 · Medium · Security / Dependencies and security configuration · Confirmed · New

**MySQL and Neptune explicitly request unencrypted storage**

- **Expected** Managed database volumes and snapshots should be encrypted at rest.
- **Observed** The MySQL instance and Neptune cluster both set `storage_encrypted = false`. Neptune also declares a snapshot of that cluster. [db-app.tf:19](../terraform/aws/db-app.tf#L19) · [neptune.tf:9](../terraform/aws/neptune.tf#L9) · [neptune.tf:40–42](../terraform/aws/neptune.tf#L40)
- **Impact** Where AWS accepts the requested settings, stored data and derived snapshots lack the intended at-rest encryption protection.
- **Correction** Explicitly enable service-supported encryption and migrate existing data using encrypted copies or a replacement cluster as required.

### AWS-17 · Medium · Security / Dependencies and security configuration · Confirmed · New

**EC2 metadata configuration does not enforce IMDSv2**

- **Expected** Workloads using instance metadata should require IMDSv2, especially if a role is attached.
- **Observed** Both instance resources omit `metadata_options`. Account and AMI settings may still enforce tokens. [ec2.tf:1–31](../terraform/aws/ec2.tf#L1) · [db-app.tf:241–249](../terraform/aws/db-app.tf#L241) · [db-app.tf:396–409](../terraform/aws/db-app.tf#L396) · [AWS metadata setting precedence](https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/configuring-instance-metadata-options.html)
- **Impact** If IMDSv1 is permitted, a vulnerable local workload can more readily expose instance metadata and the app’s role credentials.
- **Correction** Explicitly require IMDSv2 and verify effective settings for existing instances.

### AWS-18 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**Object access is not consistently logged by the module**

- **Expected** Reads, writes and deletions of sensitive objects should have a durable audit record.
- **Observed** Only `data_science` declares S3 access logging. The bucket receiving the workbook, financials, operations and log buckets lack a logging configuration, and the module declares no CloudTrail S3 data-event selectors. AWS’s default event history covers management calls. [s3.tf:1–22](../terraform/aws/s3.tf#L1) · [s3.tf:38–89](../terraform/aws/s3.tf#L38) · [s3.tf:103–131](../terraform/aws/s3.tf#L103) · [ec2.tf:265–282](../terraform/aws/ec2.tf#L265) · [AWS S3 CloudTrail events](https://docs.aws.amazon.com/AmazonS3/latest/userguide/cloudtrail-logging-s3-info.html)
- **Impact** Without a centrally managed trail or other external logging, investigators may be unable to attribute object reads or deletions.
- **Correction** Enable scoped CloudTrail S3 data events, or document and verify equivalent central coverage with protected retention.

### AWS-19 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**S3 server access log destination uses incompatible default encryption**

- **Expected** The configured log destination should reliably accept and expose access logs to authorized investigators.
- **Observed** `data_science` sends server access logs to `logs`, whose default encryption uses a customer-managed KMS key. AWS specifies SSE-S3 for this destination and warns that SSE-KMS can produce inaccessible log objects. Delivery also relies on a legacy ACL. [s3.tf:86–89](../terraform/aws/s3.tf#L86) · [s3.tf:103–116](../terraform/aws/s3.tf#L103) · [AWS S3 server access log requirements](https://docs.aws.amazon.com/AmazonS3/latest/userguide/enable-server-access-logging.html)
- **Impact** The one configured bucket access-log stream may be unavailable to investigators.
- **Correction** Use a dedicated SSE-S3 delivery bucket and a scoped policy for the logging service, then verify delivery and readability.

### AWS-20 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**EKS control-plane audit logs are not enabled**

- **Expected** Kubernetes authorization and administrative actions should be recorded for investigation.
- **Observed** The cluster omits `enabled_cluster_log_types`. AWS defaults control-plane export to off. [eks.tf:118–141](../terraform/aws/eks.tf#L118) · [AWS EKS control-plane logging](https://docs.aws.amazon.com/eks/latest/userguide/control-plane-logs.html)
- **Impact** Kubernetes API actions and authenticator events may be unavailable during incident review.
- **Correction** Enable audit, API and authenticator logs with protected retention and review access.

### AWS-21 · Medium · Security / Traceability of sensitive actions · Confirmed · New

**EKS VPC has no declared flow logs**

- **Expected** Network activity around the control plane should be available for incident investigation when network logging is part of the stack.
- **Observed** The module’s only flow log attaches to `web_vpc`. The distinct EKS VPC has no flow-log attachment. [eks.tf:44–60](../terraform/aws/eks.tf#L44) · [ec2.tf:244–248](../terraform/aws/ec2.tf#L244)
- **Impact** The module cannot supply flow records for traffic to EKS network interfaces. A central configuration could supply those records.
- **Correction** Enable VPC flow logs for the EKS VPC or verify and document central enrollment.

### AWS-22 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Terraform can purge data and audit buckets on destroy**

- **Expected** Durable data and audit evidence should survive routine stack teardown.
- **Observed** Every declared S3 bucket enables `force_destroy`, including both audit-log destinations. Versioning is absent from the data, financials and flow-log bucket declarations. [s3.tf:1–3](../terraform/aws/s3.tf#L1) · [s3.tf:38–41](../terraform/aws/s3.tf#L38) · [s3.tf:58–90](../terraform/aws/s3.tf#L58) · [s3.tf:103–117](../terraform/aws/s3.tf#L103) · [ec2.tf:265–267](../terraform/aws/ec2.tf#L265)
- **Impact** An authorized destroy can purge the workbook, other retained objects, and investigation records, including versions where the bucket is versioned.
- **Correction** Disable forced teardown for durable buckets, enable versioning where data requires it, and retain audit records in a separately protected destination.

### AWS-23 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Database recovery settings leave deletion and restore gaps**

- **Expected** Databases should retain a recoverable backup through accidental deletion or destructive changes.
- **Observed** MySQL sets zero backup retention and skips the final snapshot. Neptune skips its final snapshot while retaining five days of backups and a declared manual snapshot. The first standalone RDS cluster requests zero retention, outside the documented cluster range of 1–35 days. [db-app.tf:18–20](../terraform/aws/db-app.tf#L18) · [neptune.tf:4–6](../terraform/aws/neptune.tf#L4) · [neptune.tf:40–42](../terraform/aws/neptune.tf#L40) · [rds.tf:1–4](../terraform/aws/rds.tf#L1) · [AWS backup retention](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/USER_WorkingWithAutomatedBackups.BackupRetention.html)
- **Impact** MySQL has no module-configured automated recovery or final snapshot. Deletion can leave Neptune without a final recovery point. The invalid cluster value can prevent deployment.
- **Correction** Set a supported positive retention period, enable deletion protection and final snapshots for persistent databases, and verify restore procedures.

### AWS-24 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Lambda uses a retired Node.js runtime**

- **Expected** Serverless runtimes should receive security patches and support deployment and updates.
- **Observed** The function selects `nodejs12.x`. AWS lists March 31, 2023 as its deprecation date and April 30, 2023 as its update-block date. The bundled archive contains only an `index.js` console message and has no configured handler export. [lambda.tf:32–40](../terraform/aws/lambda.tf#L32) · [Lambda archive](../terraform/aws/resources/lambda_function_payload.zip) · [AWS Lambda deprecation schedule](https://docs.aws.amazon.com/lambda/latest/dg/runtime-support-policy.html)
- **Impact** An existing function on the runtime is outside normal patch support, and the declaration cannot be relied on for deployment or updates.
- **Correction** Choose a supported runtime, regenerate the package with a matching handler, and validate invocation in an isolated environment.

### AWS-25 · Medium · Security / Dependencies and security configuration · Confirmed · New

**The database app uses Amazon Linux 2 past end of life**

- **Expected** Internet-facing hosts should use an OS covered by standard security support.
- **Observed** The AMI filter resolves to Amazon Linux 2. AWS identifies June 30, 2026 as end of life, although it continues to publish some release updates after that date. [db-app.tf:226–244](../terraform/aws/db-app.tf#L226) · [AWS AL2 release notes](https://docs.aws.amazon.com/AL2/latest/relnotes/relnotes-20261109.html)
- **Impact** Selecting the latest image in the AL2 family leaves the workload dependent on post-EOL patch coverage.
- **Correction** Migrate to a supported AMI family, adjust package names and bootstrap for that family, and verify patching and application startup.

### AWS-26 · Medium · Security / Dependencies and security configuration · Confirmed · New

**ECR publishes an image based on end-of-life Python**

- **Expected** Container base images should receive security patches and be reproducibly selected.
- **Observed** The image build uses `python:3.7-slim` by mutable base tag. Python 3.7 reached end of life in June 2023. The Terraform provisioner builds and pushes the resulting image to the declared ECR repository. [Dockerfile:1](../terraform/aws/resources/Dockerfile#L1) · [ecr.tf:25–33](../terraform/aws/ecr.tf#L25) · [Python 3.7 release lifecycle](https://www.python.org/downloads/release/python-3717/)
- **Impact** Consumers can inherit an unmaintained interpreter, and builds can change when the base tag is republished.
- **Correction** Use a supported base release pinned by digest and refresh it through a reviewed update process.

### AWS-27 · Medium · Security / Dependencies and security configuration · Confirmed · New

**ECR tags can be overwritten after publication**

- **Expected** Deployed image references should identify stable, reviewed artifacts.
- **Observed** ECR is configured as `MUTABLE`, and the push provisioner omits an explicit tag, publishing under Docker’s default `latest` tag. [ecr.tf:1–3](../terraform/aws/ecr.tf#L1) · [ecr.tf:20–33](../terraform/aws/ecr.tf#L20) · [AWS ECR tag immutability](https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-tag-mutability.html)
- **Impact** A principal with push access can replace the artifact resolved by the same tag. The module does not declare a consuming workload.
- **Correction** Enable immutable versioned tags and use a digest for downstream deployments.

### AWS-28 · Medium · Security / Dependencies and security configuration · Confirmed · New

**OpenSearch domain uses legacy Elasticsearch 2.3**

- **Expected** Managed search deployments should use a supported engine with available security controls.
- **Observed** The domain requests Elasticsearch 2.3. AWS lists it in extended support through November 7, 2027, after standard support ended November 7, 2025. [es.tf:1–6](../terraform/aws/es.tf#L1) · [AWS engine lifecycle](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/) The version predates support for storage encryption, node-to-node encryption and fine-grained access controls. [AWS features by engine version](https://docs.aws.amazon.com/opensearch-service/latest/developerguide/features-by-version.html)
- **Impact** The domain depends on a time-limited support window and a legacy engine when implementing modern security settings.
- **Correction** Plan a migration to a supported OpenSearch version and require HTTPS, encryption at rest, node-to-node encryption and fine-grained access controls on the replacement.

### AWS-29 · Medium · Security / Dependencies and security configuration · Confirmed · New

**S3 backend workflow has no configured state locking**

- **Expected** Changes to shared remote state should be serialized.
- **Observed** The backend enables encryption, while the checked-in backend block and documented init commands omit a locking mechanism. The documented setup enables bucket versioning. [providers.tf:14–18](../terraform/aws/providers.tf#L14) · [README.md:58–93](../README.md#L58) · [HashiCorp S3 backend](https://developer.hashicorp.com/terraform/language/backend/s3)
- **Impact** Concurrent state writers can overwrite state changes and leave the recorded state inconsistent with AWS resources.
- **Correction** Configure locking compatible with the selected Terraform version and verify it in the deployment workflow.

### AWS-30 · Medium · Security / Dependencies and security configuration · Confirmed · New

**Terraform provider selection is unpinned**

- **Expected** Provider binaries and schemas should be reproducible across deployment environments.
- **Observed** The AWS root does not declare provider source and version constraints or a required Terraform CLI version. The repository ignores `.terraform.lock.hcl`. [providers.tf:2–18](../terraform/aws/providers.tf#L2) · [.gitignore:28](../.gitignore#L28) · [HashiCorp provider requirements](https://developer.hashicorp.com/terraform/language/providers/requirements)
- **Impact** Different provider releases can change resource defaults, validation, or behavior, making controls less reproducible and breaking legacy arguments.
- **Correction** Declare compatible CLI and provider constraints, commit the generated provider lock file, and verify upgrades in CI.

### AWS-31 · Medium · Security / Input validation · Confirmed · New

**ECR provisioner embeds the region into shell source**

- **Expected** Provisioners should validate identifiers and treat deployment inputs as data.
- **Observed** `region` is an unconstrained Terraform variable interpolated directly into the command sent to `local-exec`. [consts.tf:24–26](../terraform/aws/consts.tf#L24) · [ecr.tf:25–33](../terraform/aws/ecr.tf#L25)
- **Impact** Malformed inputs can alter the command. A runner that accepts this variable from an untrusted caller can interpret the supplied value as shell code. No such caller was identified in the reviewed deployment instructions.
- **Correction** Validate the region and pass it as an environment value referenced through a quoted shell expansion.

### AWS-32 · Medium · Security / Input validation · Confirmed · New

**Database bootstrap embeds the password into executable source**

- **Expected** Secret values should reach applications as data without interpretation by a shell or language parser.
- **Observed** The password variable is interpolated into an unquoted shell heredoc and a PHP string literal. Terraform has no validation for this input. [consts.tf:39–43](../terraform/aws/consts.tf#L39) · [db-app.tf:256–265](../terraform/aws/db-app.tf#L256)
- **Impact** Ordinary password characters can break bootstrap or PHP configuration. A deployment workflow that takes this input from an untrusted source would also give that source influence over the instance bootstrap shell.
- **Correction** Use runtime secret retrieval through an application SDK and keep passwords out of generated shell and PHP source.

### AWS-33 · Low · Security / Input validation · Confirmed · New

**Employee field constraints are enforced only by the browser**

- **Expected** The server should check field type, presence and length before writing employee data.
- **Observed** The PHP handler checks whether either field is nonempty. Length limits are specified in HTML and column definitions, and posted values receive no server-side type or length check. [db-app.tf:285–307](../terraform/aws/db-app.tf#L285) · [db-app.tf:352–370](../terraform/aws/db-app.tf#L352)
- **Impact** The server can accept incomplete records or produce errors for malformed and oversized inputs.
- **Correction** Require both expected string fields within server-side bounds, use parameterized statements, and encode values for HTML when rendering.

### AWS-34 · Low · Security / Data and environment isolation · Confirmed · New

**S3 public access blocks are left to defaults and external controls**

- **Expected** Private data and log buckets should have an enforceable public-access guardrail defined in infrastructure policy.
- **Observed** The module declares no S3 Public Access Block resources. AWS enables all blocks by default for new buckets, and account or organization controls may already enforce them. [s3.tf:1–17](../terraform/aws/s3.tf#L1) · [s3.tf:38–131](../terraform/aws/s3.tf#L38) · [ec2.tf:265–282](../terraform/aws/ec2.tf#L265) · [AWS S3 Public Access Block](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)
- **Impact** Imported, legacy or drifted buckets may lack protection against a later public grant.
- **Correction** Manage all four block settings at bucket or account level and verify effective configuration.

### AWS-35 · Low · Security / Dependencies and security configuration · Confirmed · New

**S3 bucket policies do not require TLS**

- **Expected** Data and audit buckets should reject plaintext transport.
- **Observed** The module defines no bucket policy denying requests when `aws:SecureTransport` is false. [s3.tf:1–131](../terraform/aws/s3.tf#L1) · [ec2.tf:265–282](../terraform/aws/ec2.tf#L265) · [AWS Security Hub S3 controls](https://docs.aws.amazon.com/securityhub/latest/userguide/s3-controls.html)
- **Impact** Clients that use an insecure endpoint can transfer data without TLS if no external policy denies the request.
- **Correction** Manage an explicit TLS-only bucket policy that preserves required AWS service delivery.

### AWS-36 · Low · Security / Dependencies and security configuration · Confirmed · New

**EC2 does not explicitly require EBS encryption**

- **Expected** EC2 data volumes and their snapshots should have encryption enforced.
- **Observed** The attached EBS volume omits `encrypted`, and Terraform snapshots it. The two instance declarations omit explicit root-volume encryption. Regional EBS defaults and AMI backing snapshots may provide it. [ec2.tf:1–7](../terraform/aws/ec2.tf#L1) · [ec2.tf:33–70](../terraform/aws/ec2.tf#L33) · [db-app.tf:241–249](../terraform/aws/db-app.tf#L241) · [AWS EBS encryption by default](https://docs.aws.amazon.com/ebs/latest/userguide/encryption-by-default.html)
- **Impact** In an environment without protective defaults, new volumes or derived snapshots can lack at-rest encryption.
- **Correction** Require encryption for the attached volume and instance root volumes, and verify the account’s regional EBS default.

### AWS-37 · Low · Security / Dependencies and security configuration · Confirmed · New

**Container image defaults to running as root**

- **Expected** Container workloads should run as an unprivileged user when root is unnecessary.
- **Observed** The one-line Dockerfile inherits the base image user and declares no `USER`. The module publishes the image and declares no runtime security context. [Dockerfile:1](../terraform/aws/resources/Dockerfile#L1) · [ecr.tf:25–33](../terraform/aws/ecr.tf#L25)
- **Impact** A downstream workload using the default process identity would start with root privileges in the container.
- **Correction** Set a non-root UID in the image and enforce a non-root security context in consuming workloads.

### AWS-38 · Low · Security / Dependencies and security configuration · Confirmed · New

**Image scanning is not guaranteed on publication**

- **Expected** Pushed images should be scanned automatically under an explicit registry policy.
- **Observed** The repository and push workflow do not configure automated scanning or gate publication on results. AWS defaults basic repository scanning to manual unless a registry rule changes it. [ecr.tf:1–18](../terraform/aws/ecr.tf#L1) · [ecr.tf:25–33](../terraform/aws/ecr.tf#L25) · [AWS ECR scan settings](https://docs.aws.amazon.com/AmazonECR/latest/userguide/image-scanning-basic-enabling.html)
- **Impact** A published image can reach a consumer without a vulnerability scan if the registry has no external scanning policy.
- **Correction** Manage registry-level scanning and make scan results part of image promotion.

### AWS-39 · Low · Security / Dependencies and security configuration · Confirmed · New

**Log encryption key has a short deletion window and no explicit rotation**

- **Expected** Log encryption keys should remain available for the retention period and follow the organization’s key rotation policy.
- **Observed** The log key uses a seven-day deletion window with no rotation setting or prevent-destroy lifecycle protection. The log bucket uses this key for default encryption. [kms.tf:1–15](../terraform/aws/kms.tf#L1) · [s3.tf:109–115](../terraform/aws/s3.tf#L109) · [AWS KMS deletion consequences](https://docs.aws.amazon.com/kms/latest/developerguide/deleting-keys.html)
- **Impact** If the key is deleted while retained logs still depend on it, those objects become unreadable.
- **Correction** Protect the key for the full retention period and apply the organization’s rotation and deletion controls.

### AWS-40 · Informational · Security / Secrets and sensitive data · Confirmed · New

**Two scanner hits are the published AWS example pair**

- **Expected** Credential scan findings should be verified against fixture provenance before assessing exposure.
- **Observed** The aliased provider and Lambda environment contain the same values, which match AWS’s documented example pair exactly. The provider alias has no in-scope consumer. [providers.tf:7–12](../terraform/aws/providers.tf#L7) · [lambda.tf:42–47](../terraform/aws/lambda.tf#L42) · [AWS IAM example access keys](https://docs.aws.amazon.com/en_gb/IAM/latest/UserGuide/id_credentials_access-keys.html)
- **Impact** These occurrences exercise secret detectors as part of the vulnerable-by-design fixture.
- **Correction** Keep the pair documented as an example fixture or remove these occurrences from any deployable configuration.

## Coverage and limitations

- **Files** 17 in scope: 17 read in full, 0 sampled, 0 not read. The workbook and Lambda archive were inspected in memory. Workbook checks reported only column names and aggregate counts.
- **Sub-categories** 6 assessed, 0 not applicable, 0 not assessed.
- Traced instance placement, routing and security groups, IAM attachments, service defaults, data and secret flows, deletion and backup settings, and logging paths. Consulted the README AWS setup and the Checkov workflow for context. The checkout has no earlier audit report.
- Ran the audit pre-scan for secrets, dependencies and containers. It flagged five working-tree matches, no history-only matches and one missing Dockerfile user declaration. The scan did not inventory Terraform provider versions or inspect binary contents. Manual review found the EC2 secret paired with the flagged ID and checked the repeated AWS example pair against AWS documentation. Gitleaks was unavailable. Automated secret detection was limited to 12 known token formats without entropy analysis.
- S3 applies SSE-S3 to new uploads and blocks public access by default for new buckets. The review treats missing explicit controls as an enforcement gap and does not infer public buckets or plaintext objects from their absence. [AWS default encryption](https://docs.aws.amazon.com/AmazonS3/latest/API/API_ServerSideEncryptionByDefault.html) · [AWS S3 changes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/WhatsNew.html)
- Terraform and Checkov executables were unavailable. No initialization, plan, deployment, credential authentication, or live AWS inspection was performed. Findings describe repository configuration and conditional runtime effects. Account policies, existing state, network behavior, successful provisioning, credential status, and workbook provenance were outside the available evidence.
