# AWS IAM Identity Center

## 1. What is AWS IAM Identity Center?

AWS IAM Identity Center (formerly AWS Single Sign-On / AWS SSO) is a service that simplifies the configuration and management of **Single Sign-On (SSO)** and centralized access permissions across multiple AWS accounts and business applications.

It allows organizations to manage user identities centrally and provide employees with access to:
- Multiple AWS accounts within an AWS Organization.
- AWS-managed applications.
- Third-party business applications.
- Custom applications supporting SAML 2.0 or OIDC, depending on the application and instance capabilities.

Instead of creating IAM users in every AWS account, organizations can manage identities centrally and assign permissions across accounts.

### Main benefits

- **Centralized identity management:** Manage users and groups from a single location.
- **Single Sign-On (SSO):** Users authenticate once and access multiple authorized AWS accounts and applications.
- **Centralized permissions management:** Control what users can do across multiple AWS accounts.
- **Simplified administration:** Avoid manually creating and managing IAM users in every account.
- **External identity integration:** Integrate existing corporate identity providers and Active Directory.
- **Scalability:** Easily manage access for large organizations with multiple AWS accounts.

**Remember:** IAM Identity Center simplifies identity management and SSO across AWS accounts and business applications.

---

## 2. Flexible Identity Sources

IAM Identity Center allows organizations to choose where their users and groups are managed.

There are three main identity source options.

### A. IAM Identity Center Directory (Built-in Identity Store)

This is the default identity source when enabling IAM Identity Center for the first time.

- Create and manage users directly within IAM Identity Center.
- Create groups and assign users to groups.
- Manage user access to AWS accounts and applications.
- No external identity provider is required.

**Use case:** An organization does not have an existing corporate identity provider and wants to manage identities directly in AWS.

### B. Active Directory (AD)

IAM Identity Center can integrate with an existing Microsoft Active Directory environment.

Two main options are available:

**1. AWS Managed Microsoft AD**

- AWS provides and manages the Microsoft Active Directory infrastructure.
- IAM Identity Center can connect to AWS Managed Microsoft AD.
- It can also use users from trusted Active Directory domains.
- Trust relationships can connect AWS Managed Microsoft AD to an existing on-premises AD environment.

**2. AD Connector**

- A directory gateway that redirects authentication requests to an existing on-premises Active Directory.
- It does not store user credentials or replicate the entire directory.
- Allows IAM Identity Center to use an existing corporate AD without migrating users to AWS.

**Use case:** An organization already uses Microsoft Active Directory and wants employees to access AWS using their existing corporate credentials.

### C. External Identity Provider (IdP)

IAM Identity Center can integrate with an external identity provider that supports SAML 2.0.

Examples:
- Microsoft Entra ID (Azure AD).
- Okta.
- Other enterprise SAML 2.0 identity providers.

The external IdP is responsible for authenticating users, while IAM Identity Center manages access to AWS accounts and applications.

**Use case:** An organization already manages identities using an external enterprise identity provider and wants to integrate it with AWS.

### Identity Source Comparison

| Identity Source | Description |
|---|---|
| Identity Center Directory | Users and groups managed directly in AWS. |
| AWS Managed Microsoft AD | AWS-managed Microsoft Active Directory. |
| AD Connector | Connects IAM Identity Center to an existing on-premises AD. |
| External IdP | Integrates an external identity provider using SAML 2.0. |

**Important:** An IAM Identity Center organization instance supports only ONE identity source at a time.

---

## 3. AWS Organizations Integration

IAM Identity Center is particularly useful in organizations managing multiple AWS accounts.

It provides centralized access management across all member accounts within an AWS Organization.

### Organization Instance

An organization instance is the recommended deployment model.

Important characteristics:

- Created from the AWS Organizations management account.
- Requires AWS Organizations.
- Provides centralized access management across multiple AWS accounts.
- Supports assigning users and groups to AWS accounts.
- Supports centralized permission management using Permission Sets.
- Supports SSO for business applications.
- Can be managed by a delegated administrator in a member account.

### Delegated Administration

By default, the IAM Identity Center organization instance is created in the AWS Organizations management account.

However, organizations can delegate IAM Identity Center administration to another member account.

Benefits:
- Reduces the number of administrators requiring access to the management account.
- Separates identity administration from general organization management.
- Allows delegated administrators to manage users' access to AWS accounts and applications.

**Important exam point:** Delegated administration does not move the IAM Identity Center instance. The instance remains in the management account, but administration is delegated to a member account.

### Account Instance

IAM Identity Center also supports account instances.

An account instance:
- Is associated with a single AWS account.
- Can be created in a standalone AWS account or an AWS Organizations member account.
- Supports application assignments.
- Does NOT support centralized multi-account AWS access management.

**Remember:** Use an organization instance for centralized SSO and permissions management across multiple AWS accounts.

---

## 4. Permission Sets

Permission Sets are one of the most important IAM Identity Center concepts.

A Permission Set defines the permissions that a user or group receives when accessing an AWS account through IAM Identity Center.

Instead of manually creating IAM users and policies in every account, administrators define Permission Sets centrally.

When a Permission Set is assigned to a user or group for an AWS account, IAM Identity Center provisions the corresponding IAM role in that account.

### Examples

| Permission Set | Purpose |
|---|---|
| AdministratorAccess | Full administrative access. |
| ReadOnlyAccess | Read-only access to AWS resources. |
| DeveloperAccess | Permissions required by developers. |
| BillingAccess | Access to billing-related resources. |

### How does it work?

1. Create a Permission Set in IAM Identity Center.
2. Select an AWS account.
3. Assign the Permission Set to a user or group.
4. IAM Identity Center provisions the corresponding IAM role in the target account.
5. The user accesses the account through the AWS access portal.
6. The user receives temporary credentials associated with the assigned permissions.

**Important:** Permission Sets are not IAM policies attached directly to users. They define the permissions used to provision IAM roles in AWS accounts.

---

## 5. SCIM – System for Cross-domain Identity Management

SCIM is an open standard protocol used to automatically provision and synchronize users and groups between an external Identity Provider and IAM Identity Center.

It eliminates the need to manually create users and groups in IAM Identity Center when an organization already manages identities in an external IdP.

### Why use SCIM?

Imagine an organization using Microsoft Entra ID to manage employee identities.

When a new employee joins:
- The administrator creates the employee in Microsoft Entra ID.
- SCIM automatically provisions the user in IAM Identity Center.
- The user's group memberships can also be synchronized.
- Administrators can assign access through IAM Identity Center.

When an employee leaves:
- The IdP can send a deprovisioning update.
- IAM Identity Center can synchronize the change.
- The user's access can be revoked.

### How does SCIM work?

1. Configure an external IdP in IAM Identity Center using SAML 2.0.
2. Enable automatic provisioning (SCIM).
3. Generate a SCIM access token in IAM Identity Center.
4. Configure the external IdP with the SCIM endpoint and token.
5. The IdP automatically synchronizes supported user and group information with IAM Identity Center.

### Important exam facts

- SCIM stands for System for Cross-domain Identity Management.
- SCIM automates user and group provisioning.
- SCIM reduces manual identity administration.
- SCIM is commonly used alongside SAML 2.0.
- SAML 2.0 handles authentication federation.
- SCIM handles identity provisioning and synchronization.

**Remember the difference:**

- SAML 2.0 = Authentication / SSO.
- SCIM = User and group provisioning / synchronization.

---

## 6. AWS Account SSO – How does it work?

IAM Identity Center provides an AWS access portal where employees can view and access the AWS accounts and applications assigned to them.

### Authentication and authorization flow

1. The user opens the AWS access portal.
2. The user authenticates using the configured identity source.
3. IAM Identity Center identifies the user and their group memberships.
4. IAM Identity Center checks the assigned AWS accounts and Permission Sets.
5. The user selects an authorized AWS account.
6. IAM Identity Center provisions and uses the corresponding IAM role in that account.
7. The user receives temporary credentials.
8. The user accesses the AWS Management Console or uses programmatic access through the AWS CLI.

### Architecture

```text
          Employee
              |
              v
      AWS Access Portal
              |
              v
     IAM Identity Center
              |
       Authentication
              |
              v
       Identity Source
       (AD / External IdP /
        Built-in Directory)
              |
              v
       User / Group
              |
              v
       Permission Set
              |
              v
       AWS Organizations
              |
       +------+------+
       |             |
       v             v
   AWS Account A  AWS Account B
       |             |
       v             v
   IAM Role       IAM Role
       |             |
       v             v
   AWS Resources  AWS Resources
```

---

## 7. SSO for Business Applications

IAM Identity Center is not limited to AWS account access.

It also provides SSO access to business applications.

Examples include:
- Salesforce.
- Microsoft 365.
- Custom enterprise applications.
- Other applications supporting SAML 2.0 or compatible integration methods.

### How does it work?

1. An administrator configures the business application in IAM Identity Center.
2. The application is integrated with IAM Identity Center.
3. Users or groups are assigned access to the application.
4. Users authenticate through the AWS access portal.
5. They can launch the assigned business applications without authenticating separately, subject to the application's SSO configuration.

**Remember:** IAM Identity Center provides centralized SSO for both AWS accounts and business applications.

---

## 8. IAM Identity Center vs. Traditional SAML Federation

Both approaches support external identities, but IAM Identity Center simplifies centralized identity and access management.

| Feature | Traditional SAML Federation | IAM Identity Center |
|---|---|---|
| Identity management | External IdP | Centralized identity management |
| AWS account access | Federated IAM roles | Permission Sets and IAM roles |
| Multi-account management | Requires additional configuration | Centralized |
| SSO portal | Can be configured separately | Built-in AWS access portal |
| User management | Primarily managed by external IdP | Built-in directory, AD, or external IdP |
| User provisioning | Depends on IdP integration | Supports SCIM with external IdPs |
| Application SSO | Possible | Centralized application assignments |

**Main advantage:** IAM Identity Center provides a centralized solution for managing identities, permissions, and SSO across multiple AWS accounts and applications.

---

## 9. Important SAA-C03 Exam Takeaways

- AWS IAM Identity Center was formerly known as AWS Single Sign-On (AWS SSO).
- It simplifies centralized SSO and permissions management.
- It supports access to multiple AWS accounts and business applications.
- AWS Organizations is recommended but is not mandatory for all IAM Identity Center use cases.
- An organization instance is created in the AWS Organizations management account.
- Administration can be delegated to a member account.
- An organization can have only one identity source configured at a time.
- The built-in Identity Center directory can manage users and groups directly.
- IAM Identity Center supports AWS Managed Microsoft AD and AD Connector integrations.
- External identity providers can be integrated using SAML 2.0.
- SCIM automatically synchronizes users and groups from supported external IdPs.
- Permission Sets define the permissions assigned to users and groups.
- Permission Sets are provisioned as IAM roles in the target AWS accounts.
- The AWS access portal provides a central location for accessing authorized AWS accounts and applications.
- Account instances do not support centralized multi-account AWS access management.

## 10. When should you use IAM Identity Center?

Use IAM Identity Center when an organization wants to:

- Provide employees with SSO across multiple AWS accounts.
- Centralize user and group management.
- Integrate an existing corporate identity provider.
- Avoid creating individual IAM users in every AWS account.
- Centrally manage permissions using Permission Sets.
- Automatically synchronize users and groups using SCIM.
- Provide SSO access to business applications.
- Delegate identity administration without giving everyone access to the AWS Organizations management account.

| Scenario | Best fit |
|---|---|
| Centralized SSO across 20 AWS accounts | **AWS IAM Identity Center** |
| Employees use corporate Active Directory (AD) credentials | **IAM Identity Center + AD integration** |
| Synchronize users from Microsoft Entra ID | **IAM Identity Center + SCIM** |
| Centralize permissions across multiple AWS accounts | **IAM Identity Center + Permission Sets** |
| A custom application needs temporary AWS credentials using SAML | **SAML Federation + AWS STS (`AssumeRoleWithSAML`)** |
| Federate a web application using OIDC | **OIDC Federation** |


**Main idea to remember:**

AWS IAM Identity Center is a centralized identity and access management service. It connects your identity source to AWS accounts and applications, uses Permission Sets to define access permissions, and provides employees with a single portal to access their authorized resources.

---

## Official AWS Documentation

- [What is AWS IAM Identity Center?](https://docs.aws.amazon.com/singlesignon/latest/userguide/what-is.html)
- [Manage your Identity Source](https://docs.aws.amazon.com/singlesignon/latest/userguide/manage-your-identity-source.html)
- [Organization and Account Instances](https://docs.aws.amazon.com/singlesignon/latest/userguide/identity-center-instances.html)
- [Delegated Administration](https://docs.aws.amazon.com/singlesignon/latest/userguide/delegated-admin.html)
- [Permission Sets](https://docs.aws.amazon.com/singlesignon/latest/userguide/permissionsetsconcept.html)
- [Automatic Provisioning (SCIM)](https://docs.aws.amazon.com/singlesignon/latest/userguide/provision-automatically.html)
- [AWS Organizations Integration](https://docs.aws.amazon.com/singlesignon/latest/userguide/identity-center-and-orgs.html)
