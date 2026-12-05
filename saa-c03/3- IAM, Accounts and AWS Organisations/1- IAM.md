# AWS IAM — SAA-C03 Study Notes

> **Goal:** Review the core AWS Identity and Access Management (IAM) concepts for the AWS Certified Solutions Architect – Associate (SAA-C03) exam.

## Table of Contents

- [1. What Is IAM?](#1-what-is-iam)
- [2. IAM Policies](#2-iam-policies)
- [3. IAM Users](#3-iam-users)
- [4. IAM Groups](#4-iam-groups)
- [5. IAM Roles](#5-iam-roles)
- [6. Lambda Execution Roles](#6-lambda-execution-roles)
- [7. Identity Federation and Single Sign-On](#7-identity-federation-and-single-sign-on)
- [8. Web Identity Federation](#8-web-identity-federation)
- [9. Cross-Account Access](#9-cross-account-access)
- [10. `iam:PassRole`](#10-iampassrole)
- [11. Service-Linked Roles](#11-service-linked-roles)
- [12. IAM Policy Evaluation: Exam Essentials](#12-iam-policy-evaluation-exam-essentials)
- [13. Quick Comparison](#13-quick-comparison)
- [14. Exam Traps to Remember](#14-exam-traps-to-remember)

---

## 1. What Is IAM?

**AWS Identity and Access Management (IAM)** controls who can authenticate to AWS and what actions they are authorized to perform.

IAM concepts include:

- **Principal:** An entity that can make a request to AWS, such as an IAM user, an assumed role session, or an AWS service.
- **Authentication:** Establishing who or what is making a request.
- **Authorization:** Determining whether the request is allowed.
- **Least privilege:** Granting only the permissions needed to perform a task.

IAM is a global AWS service. IAM resources such as users, groups, roles, and policies are not created separately in each Region.

## 2. IAM Policies

An **IAM policy** is a JSON document that defines permissions: what actions are allowed or denied on which resources, optionally under specified conditions.

### Policy statement structure

A policy statement commonly contains:

| Element | Purpose |
|---|---|
| `Sid` | Optional statement identifier |
| `Effect` | `Allow` or `Deny` |
| `Action` | The API actions covered, such as `s3:GetObject` |
| `Resource` | The resources the statement applies to |
| `Condition` | Optional conditions that must be met |
| `Principal` | Used in resource-based policies and role trust policies to identify who is granted access |

`Principal` is **not normally included in an identity-based policy**. Identity-based policies are attached to users, groups, or roles and define what those identities can do.

### Example: allow reading objects from one S3 bucket

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowReadObjects",
      "Effect": "Allow",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::example-bucket/*"
    }
  ]
}
```

This allows the applicable identity to read objects in `example-bucket`, subject to any other applicable permissions controls.

### Main policy types

#### Identity-based policies

Attached to an IAM user, group, or role. They define what the identity can do.

- **AWS managed policies:** Created and maintained by AWS.
- **Customer managed policies:** Created and maintained in your AWS account; reusable across multiple identities.
- **Inline policies:** Embedded directly in one identity (user, group, or role). They are not standalone reusable policy resources.

Use managed policies for common or reusable permission sets. Inline policies can be appropriate when a policy is intentionally tied to a single identity and its lifecycle.

#### Resource-based policies

Attached to a supported resource, such as an S3 bucket or SQS queue. They specify what access the resource grants and commonly include a `Principal`.

Resource-based policies can grant access to principals in the same or another account, depending on the service and policy configuration. **IAM groups cannot be named as a `Principal`** in a resource-based policy.

#### Other policy controls to know

- **Permissions boundaries:** Set the maximum permissions an identity-based policy can grant to a user or role; they do not grant permissions by themselves.
- **Service control policies (SCPs):** In AWS Organizations, set the maximum permissions available to accounts or organizational units. SCPs do not grant permissions.
- **Session policies:** Can restrict permissions for a role session or federated session; they do not grant permissions beyond the applicable identity policy.
- **Access control lists (ACLs):** A legacy or service-specific resource access mechanism used by some AWS services. Know that not every AWS service uses IAM resource policies in the same way.

## 3. IAM Users

An **IAM user** is an identity in an AWS account, typically used for a specific person or workload that needs long-term credentials.

An IAM user can have:

- A console password for AWS Management Console access.
- Access keys for programmatic access.
- Multi-factor authentication (MFA).
- Permissions from policies attached directly to the user and from policies attached to its groups.

**Best practice:** For human users, prefer federation and temporary credentials where possible. Avoid creating long-term access keys unless needed, and rotate or remove credentials according to your security requirements.

**Exam fact:** An AWS account can have up to **5,000 IAM users** by default, and an IAM user can belong to up to **10 groups**. AWS quotas can change, so consult the current IAM quotas documentation if you need an operational limit rather than an exam note.

## 4. IAM Groups

An **IAM group** is a collection of IAM users. Groups simplify permission management by letting you attach policies to a group instead of maintaining the same policy separately for each user.

Key points:

- A user can belong to multiple groups, up to the applicable quota.
- A group can have identity-based policies attached to it.
- A group is **not an identity that can sign in or assume a role**.
- A group cannot be used as the `Principal` in a resource-based policy.
- Groups contain users; they do not contain roles or other groups.

**Example:** Put developers in a `Developers` group and attach a policy that grants access to the development environment.

## 5. IAM Roles

An **IAM role** is an identity with a set of permissions that can be assumed by a trusted principal. Unlike a user configured with long-term credentials, a role is commonly used to obtain **temporary security credentials**.

Common use cases:

- Giving an AWS service permission to access another service.
- Granting a user temporary elevated access.
- Enabling cross-account access.
- Providing access to federated users or applications.

### Two important role policies

1. **Trust policy (role trust relationship):** Specifies which principals are allowed to assume the role.
2. **Permissions policies:** Specify which actions the role session is authorized to perform.

A trust policy answers **“Who can assume this role?”** A permissions policy answers **“What can the role do?”**

### How role assumption works

1. A principal requests permission to assume a role, often using AWS STS.
2. AWS evaluates whether the principal is authorized to assume the role and whether the role's trust policy trusts that principal.
3. If permitted, AWS Security Token Service (STS) returns temporary security credentials.
4. Requests made with those credentials are authorized against the role session's applicable permissions and other relevant policy controls.
5. The credentials expire. The principal must obtain new credentials to continue.

The STS API commonly used for IAM role assumption is `sts:AssumeRole`. Other federation flows use other STS operations, such as `AssumeRoleWithWebIdentity` or `AssumeRoleWithSAML`.

**Important:** A role does not automatically grant access merely because a trust policy allows assumption. The role also needs appropriate permissions, and other applicable policy controls can restrict access.

## 6. Lambda Execution Roles

An **execution role** gives an AWS Lambda function permission to access the AWS services it needs.

For example, a Lambda function might need to:

- Write logs to Amazon CloudWatch Logs.
- Read objects from a particular Amazon S3 bucket.
- Read or write items in a DynamoDB table.

The role has:

- **Trust policy:** Allows the Lambda service (`lambda.amazonaws.com`) to assume the role.
- **Permissions policies:** Grant the function the required actions, such as the permissions needed for logging or accessing a specific S3 bucket.

When Lambda runs the function, the service obtains temporary credentials for the execution role and makes them available to the function's execution environment. The function uses these credentials to make authorized AWS API requests.

**Best practice:** Grant only the permissions the function requires. Do not hardcode AWS access keys in the function's source code or environment variables.

## 7. Identity Federation and Single Sign-On

**Identity federation** lets users authenticate through an external identity provider (IdP) and access AWS without needing a separate long-term IAM user credential for each person.

An IdP might be an enterprise identity system or a corporate directory integrated through a federation solution.

Typical flow:

1. The user authenticates with the organization's IdP.
2. The IdP or federation workflow establishes the user's identity.
3. AWS grants access through an appropriately configured role or federation mechanism.
4. The user receives temporary AWS credentials or a federated console session, depending on the flow.

For workforce access, AWS IAM Identity Center is commonly used to manage access to multiple AWS accounts and supported applications. SAML 2.0 federation is also a common enterprise integration mechanism.

**Correction to remember:** External identities can access AWS through supported federation mechanisms. They do not have to be recreated as IAM users. The integration must be configured correctly, and the trusted identity must be authorized for the relevant role or access assignment.

## 8. Web Identity Federation

**Web identity federation** lets an application use an external identity provider to authenticate end users and obtain temporary AWS credentials for an IAM role.

Examples of providers and standards depend on the solution; common patterns use OpenID Connect (OIDC).

Typical use case: a mobile or web application with a very large user base needs direct, limited access to AWS resources, such as uploading a file to S3.

Typical flow:

1. The end user signs in through a trusted identity provider.
2. The application obtains an identity token.
3. The application exchanges the token through an appropriate AWS STS federation operation.
4. STS returns temporary credentials for a role.
5. The application uses those credentials to access only the AWS resources permitted by the role.

Benefits:

- No need to create an IAM user for every application end user.
- No need to embed long-term AWS access keys in the app.
- Temporary credentials can scale to large numbers of users.
- Permissions can be limited to the required actions and resources.

**Exam tip:** Trusting an identity provider does not mean every user automatically gets unrestricted AWS access. The role trust policy, token claims or conditions, role permissions, and other applicable controls matter.

## 9. Cross-Account Access

Cross-account access allows a principal in one AWS account to access resources in another account when the required permissions and trust relationships are configured.

A common pattern is **assuming a role in the target account**.

Example: Account A has an application that needs to upload objects to an S3 bucket in Account B.

1. Create a role in Account B.
2. Configure its trust policy to trust the intended principal or account from Account A.
3. Attach permissions to the role that allow the required S3 actions on the target bucket.
4. Grant the principal in Account A permission to call `sts:AssumeRole` on that role.
5. The principal assumes the role and uses the temporary credentials to make the allowed requests.

Cross-account access often requires permission on both sides: the source principal must be allowed to assume the role, and the target role must trust that principal. Resource policies and other controls may also be relevant depending on the access pattern.

**Best practice:** Grant access to specific roles or principals and specific resources instead of granting broad account-wide access.

## 10. `iam:PassRole`

`iam:PassRole` allows a principal to **pass an IAM role to an AWS service** when configuring or invoking an operation that supports a service role.

It does **not** itself allow the principal to assume that role or receive the role's credentials.

Example: A developer creates a Lambda function and selects an execution role. The developer may need `iam:PassRole` permission to pass that role to Lambda.

Key requirements and checks:

- The caller needs `iam:PassRole` permission for the specific role.
- The role's trust policy must allow the intended AWS service to assume it.
- The caller also needs permission to perform the relevant service operation, such as creating or updating the function.
- Restrict `iam:PassRole` to specific role ARNs and, where appropriate, use conditions such as `iam:PassedToService`.

**Important:** The caller and the role generally need to be in the same AWS account for `iam:PassRole`. Cross-account role assumption is a different mechanism.

**Security risk:** If a user can pass a highly privileged role to a service they control, they may be able to cause that service to perform actions with the role's permissions. Apply least privilege to both `iam:PassRole` and the role itself.

## 11. Service-Linked Roles

A **service-linked role** is a special IAM role linked to a specific AWS service. It allows that service to perform actions in your account on your behalf.

Key characteristics:

- The AWS service defines the role's intended permissions and trust relationship.
- The role is linked to a particular service and follows that service's requirements.
- You generally cannot edit its permissions in the same way as an ordinary role; the service controls the permissions policy.
- You may be unable to delete the role while the service still requires it.
- The service may create the role automatically or require you to create it as part of setup.

**Do not confuse:**

- **Service role / execution role:** A role configured for a service or workload to use.
- **Service-linked role:** A special role directly linked to a particular AWS service and managed according to that service's requirements.

## 12. IAM Policy Evaluation: Exam Essentials

For a typical request, AWS evaluates applicable policies and other authorization controls. Use these rules as a high-level exam model:

1. **Requests are denied by default** unless an applicable policy grants the required access.
2. An applicable **explicit `Deny` overrides an `Allow`**.
3. An `Allow` in one policy does not override an applicable explicit `Deny` in another.
4. Identity-based policies and resource-based policies can both affect access. The exact evaluation depends on the principal type, account relationship, service, and policy type.
5. Permissions boundaries, session policies, SCPs, and resource control policies where applicable can limit permissions; they do not independently grant permissions.
6. Cross-account access commonly requires authorization from the calling side and trust or resource-side authorization in the target account.

Avoid assuming every policy type is simply added together. AWS policy evaluation has service- and scenario-specific rules, especially for resource-based policies, role sessions, permissions boundaries, and Organizations policies.

## 13. Quick Comparison

| Feature | IAM User | IAM Group | IAM Role |
|---|---|---|---|
| Main purpose | Identity often associated with long-term credentials | Organize users and manage their permissions | Assumable identity commonly used for temporary access |
| Can sign in directly? | Yes, if configured for console access | No | Not as a user; a trusted principal assumes it |
| Has its own permissions? | Yes, through applicable policies | Policies apply to member users | Yes, through role permissions policies and applicable controls |
| Has a trust policy? | No | No | Yes |
| Common use case | Legacy or specific long-term identity needs | Permission management for multiple users | AWS services, federation, temporary access, cross-account access |

| Policy type | What it does |
|---|---|
| Identity-based policy | Defines actions an identity can perform |
| Resource-based policy | Defines access granted by a resource to specified principals |
| Trust policy | Defines who can assume a role |
| Permissions boundary | Limits the maximum permissions identity-based policies can grant to a user or role |
| SCP | Sets maximum available permissions for accounts in AWS Organizations; does not grant permissions |
| Session policy | Restricts permissions for a session; does not grant permissions |

## 14. Exam Traps to Remember

- **Trust policy ≠ permissions policy.** Trust controls who can assume a role; permissions control what the role can do.
- **`iam:PassRole` ≠ `sts:AssumeRole`.** PassRole lets a caller give a role to a supported AWS service; AssumeRole obtains temporary credentials for the caller.
- **IAM groups cannot be principals.** A resource-based policy cannot name an IAM group as its `Principal`.
- **Roles are not users.** A role is assumed by a trusted principal and commonly provides temporary credentials.
- **Lambda permissions belong on its execution role.** Do not store long-term access keys in the function.
- **An explicit deny wins.** A separate allow does not override an applicable explicit deny.
- **A permissions boundary does not grant permissions.** It limits what identity-based policies can grant.
- **An SCP does not grant permissions.** It defines the maximum permissions available within the affected AWS Organizations scope.
- **Cross-account role access needs both sides configured.** The source principal must be allowed to assume the role, and the target role must trust the source principal.
- **Federation avoids creating a separate IAM user for every external user.** Correct trust and permission configuration is still required.
- **Service-linked roles are service-managed.** Their lifecycle and permissions are controlled by the linked service.

---

## Official AWS Documentation

- [What is IAM?](https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction.html)
- [IAM policies and permissions](https://docs.aws.amazon.com/IAM/latest/UserGuide/access_policies.html)
- [IAM roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles.html)
- [Using roles to delegate permissions to AWS services](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use.html)
- [Granting a user permissions to pass a role to an AWS service](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_use_passrole.html)
- [Service-linked roles](https://docs.aws.amazon.com/IAM/latest/UserGuide/using-service-linked-roles.html)
- [IAM and AWS STS quotas](https://docs.aws.amazon.com/IAM/latest/UserGuide/reference_iam-quotas.html)

*Study note: AWS features, defaults, and quotas can change. Use the official documentation for implementation details and current limits.*
