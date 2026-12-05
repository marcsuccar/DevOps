# AWS Organizations — SAA-C03 Study Notes

> Review notes for the AWS Certified Solutions Architect – Associate (SAA-C03) exam.

## Table of Contents
- [1. What Is AWS Organizations?](#1-what-is-aws-organizations)
- [2. Organization Structure](#2-organization-structure)
- [3. Consolidated Billing](#3-consolidated-billing)
- [4. Account Management](#4-account-management)
- [5. Identity and Cross-Account Access](#5-identity-and-cross-account-access)
- [6. Service Control Policies (SCPs)](#6-service-control-policies-scps)
- [7. SCP Evaluation: Allow List vs. Deny List](#7-scp-evaluation-allow-list-vs-deny-list)
- [8. Exam Traps](#8-exam-traps)
- [9. Quick Comparison](#9-quick-comparison)
- [Official Documentation](#official-documentation)

## 1. What Is AWS Organizations?

**AWS Organizations** helps businesses centrally manage and govern multiple AWS accounts with lower administrative overhead.

Main benefits:
- **Centralized account management:** Manage accounts together.
- **Consolidated billing:** Combine billing information and payment at the organization level.
- **Centralized governance:** Apply organization-wide permission guardrails using Service Control Policies (SCPs).
- **Account organization:** Group accounts into Organizational Units (OUs).
- **Service integration:** Use supported AWS services that integrate with Organizations.

A multi-account strategy can help isolate workloads, teams, environments, and security boundaries.

## 2. Organization Structure

### Management account
The **management account** is the account used to create and administer the organization.

- An organization has exactly one management account.
- It manages organization-level settings and account membership.
- It is responsible for consolidated billing.
- **SCPs do not restrict the management account.**
- Best practice: avoid using it for ordinary workloads when a separate member account is suitable.

Older materials may call this the *master account*. The current term is **management account**.

### Member accounts
Every account in the organization other than the management account is a **member account**. Accounts can be created within the organization or invited to join, subject to AWS requirements.

Member accounts remain separate AWS accounts and security boundaries.

### Organization root
The **organization root** is the top-level container in the organization hierarchy. It contains OUs and accounts.

Do not confuse it with an AWS account's **root user**:
- Organization root = hierarchy container.
- Root user = highly privileged identity within an individual AWS account.

### Organizational Units (OUs)
An **Organizational Unit (OU)** groups accounts to make governance easier. OUs can be nested.

Examples: `Production`, `Development`, `Security`, and `Sandbox`.

Policies attached to a parent OU can affect descendant OUs and accounts, depending on the policy type and evaluation rules.

### Example structure

```text
AWS Organization
├── Management account
└── Organization root
    ├── Production OU
    │   ├── Production account A
    │   └── Production account B
    └── Development OU
        ├── Development account
        └── Sandbox account
```

*Conceptually, the management account belongs to the organization; the organization root is the hierarchy's top-level container.*

## 3. Consolidated Billing

With **consolidated billing**, charges for accounts in the organization are combined into a central billing view associated with the management account.

Key points:
- The management account receives the consolidated bill.
- Member account usage and charges can still be analyzed using billing tools and reports, depending on permissions and configuration.
- Consolidated billing does not merge accounts or erase their account-level usage records.
- The organization may benefit from aggregated usage for eligible volume-based pricing or discounts, depending on the service and pricing rules.
- Billing tools can help analyze spending across accounts.

**Exam tip:** Consolidated billing centralizes payment and cost visibility. It does not automatically grant cross-account resource access.

## 4. Account Management

Organizations lets authorized administrators create new AWS accounts directly within the organization or invite eligible existing accounts.

A multi-account approach can help:
- Separate production from development and testing.
- Isolate security-sensitive workloads.
- Separate teams or business units.
- Apply different governance controls to different account groups.
- Improve cost allocation and visibility.

Being in the same organization does **not** automatically let a user access resources in another account.

## 5. Identity and Cross-Account Access

Organizations manages accounts and governance; identity and permissions still need to be configured.

### IAM roles for cross-account access
A common pattern is to create a role in the target account and allow an authorized principal from another account to assume it.

1. Create an IAM role in the target account.
2. Configure its **trust policy** to trust the intended principal.
3. Attach **permissions policies** that grant only the required actions and resources.
4. Allow the source principal to call `sts:AssumeRole`.
5. The principal assumes the role and receives temporary credentials.

### AWS IAM Identity Center
**AWS IAM Identity Center** centrally manages workforce access to multiple AWS accounts and supported applications. Administrators can assign users or groups permission sets for selected accounts.

A dedicated account for security or identity administration can be part of an enterprise design, but it is not mandatory for every organization.

### Identity federation
Organizations may already use an external identity provider (IdP), such as a corporate directory. Federation lets users authenticate through that existing system and access AWS through a supported integration.

**Remember:** AWS Organizations manages multi-account structure and governance. IAM Identity Center and federation address workforce identity and access. They complement one another but are not interchangeable.

## 6. Service Control Policies (SCPs)

A **Service Control Policy (SCP)** is an AWS Organizations policy that defines the maximum permissions available to IAM users and roles in affected **member accounts**.

SCPs are JSON policy documents and can be attached to:
- The organization root.
- An Organizational Unit (OU).
- An individual member account.

### What SCPs do
- Establish permission guardrails across member accounts.
- Restrict which AWS actions identities in member accounts can use.
- Apply to IAM users and roles, including the member account's root user.
- Prevent actions even when an IAM policy otherwise allows them, if an applicable SCP denies or does not permit the action under the configured policy strategy.

### What SCPs do not do
- **They do not grant permissions.** An identity still needs an applicable permission grant.
- They do not replace IAM policies.
- They do not restrict the management account.
- They do not, by themselves, configure resource sharing or grant cross-account access.

### Example: deny disabling CloudTrail

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "DenyDisablingCloudTrail",
      "Effect": "Deny",
      "Action": [
        "cloudtrail:StopLogging",
        "cloudtrail:DeleteTrail"
      ],
      "Resource": "*"
    }
  ]
}
```

If this SCP applies to a member account, an IAM policy allowing those actions cannot override the explicit deny.

> SCPs define maximum available permissions; they are not a complete authorization policy. Effective access depends on IAM policies, resource policies, role/session context, and other applicable controls.

## 7. SCP Evaluation: Allow List vs. Deny List

SCPs can be used in two broad styles.

### Allow-list strategy
- Allow only the AWS actions accounts should be able to use.
- An action must be allowed through the applicable SCP hierarchy and also granted by relevant permission policies.
- A child OU or account cannot restore an action excluded by a required allow-list policy higher in the hierarchy.

**Key point:** With allow-list logic, permissions must be allowed through the hierarchy from the root to the OU and account.

### Deny-list strategy
- Use `FullAWSAccess` (commonly attached by default) or another suitable allow baseline, then add explicit denies for prohibited actions.
- Explicit denies inherited from a parent root or OU continue to restrict descendant accounts.
- A more permissive policy at a lower level cannot override an applicable explicit deny.

### Inheritance rules
- **Allows must be permitted throughout the hierarchy.** A child-level allow cannot override a missing allow in a parent level when using allow-list logic.
- **Explicit denies flow down** and override allows for the denied action.
- SCPs do not grant access on their own; identity/resource permissions must also allow the request.

## 8. Exam Traps

- **One management account per organization.**
- **Management account vs. organization root:** an AWS account vs. a hierarchy container.
- **Organization root vs. account root user:** entirely different concepts.
- **SCPs do not grant permissions.** They define maximum available permissions for member accounts.
- **SCPs restrict the member account's root user too,** but not the management account.
- **SCPs can attach to the organization root, OUs, and member accounts.**
- **An explicit deny wins.** A child-level allow cannot override an inherited explicit deny.
- **Allow-list policies require an action to be allowed through the hierarchy.**
- **Consolidated billing does not merge accounts.**
- **Organization membership does not automatically grant cross-account access.** Configure roles, trust policies, resource policies, and permissions as needed.
- **IAM Identity Center is for centralized workforce access; Organizations is for multi-account management and governance.**
- **Discounts depend on the service and pricing rules.** Do not assume every AWS service becomes cheaper when accounts are combined.

## 9. Quick Comparison

| Feature | Main purpose |
|---|---|
| AWS Organizations | Centrally manage and govern multiple AWS accounts |
| Management account | Administer the organization and manage consolidated billing |
| Member account | An AWS account in the organization other than the management account |
| Organization root | Top-level container in the organization hierarchy |
| Organizational Unit (OU) | Group accounts for governance and policy application |
| Consolidated billing | Combine organization billing into a central billing view |
| SCP | Set maximum permissions available to identities in affected member accounts |
| IAM role | Assumable identity, commonly used with temporary credentials |
| IAM Identity Center | Centrally manage workforce access to AWS accounts and supported apps |
| Federation | Use an external identity provider for authentication and AWS access |

---

## Official Documentation

- [What is AWS Organizations?](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_introduction.html)
- [Managing the management account](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_accounts_management.html)
- [Consolidated billing](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/consolidated-billing.html)
- [Service control policies (SCPs)](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps.html)
- [SCP syntax](https://docs.aws.amazon.com/organizations/latest/userguide/orgs_manage_policies_scps_syntax.html)
- [AWS IAM Identity Center](https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html)
- [Cross-account role access](https://docs.aws.amazon.com/IAM/latest/UserGuide/tutorial_cross-account-with-roles.html)

*Study note: AWS features, defaults, and quotas can change. Use official documentation for implementation details and current behavior.*
