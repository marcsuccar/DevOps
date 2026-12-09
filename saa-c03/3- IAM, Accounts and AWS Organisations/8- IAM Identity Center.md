# SAML 2.0 Identity Federation in AWS

## 1. What is Identity Federation?

Identity Federation is the process of allowing users to access AWS resources using identities managed by an external Identity Provider (IdP), instead of creating and managing individual IAM users in AWS.

It is particularly useful for organizations that already have an identity management system, such as:
- Microsoft Active Directory.
- Active Directory Federation Services (AD FS).
- Microsoft Entra ID (Azure AD).
- Okta.
- Other enterprise identity providers supporting SAML 2.0.

**Main objective:** Allow users to authenticate using their existing corporate credentials and access AWS resources without having separate AWS IAM user credentials.

## 2. What is SAML 2.0?

SAML stands for **Security Assertion Markup Language**.

SAML 2.0 is an open, XML-based standard used to exchange authentication and authorization-related information between an Identity Provider (IdP) and a Service Provider (SP).

In AWS:
- **Identity Provider (IdP):** The external system responsible for authenticating users.
- **Service Provider (SP):** AWS, which provides access to AWS resources.
- **SAML Assertion:** An XML-based document containing information about the authenticated user and the attributes required for federation.

### Why use SAML 2.0 with AWS?

SAML 2.0 is commonly used in enterprise environments where organizations already have an identity provider.

For example:

An employee authenticates using their corporate Active Directory credentials. Once authenticated, the employee can access AWS using an IAM role without having an individual IAM user.

### Important characteristics

- SAML 2.0 is an open standard.
- It supports Single Sign-On (SSO).
- It allows external identities to access AWS through federation.
- It avoids the need to create individual IAM users for federated employees.
- It relies on trust between the IdP and AWS.
- It uses temporary AWS security credentials rather than permanent IAM user access keys.

**Important:** SAML is generally used for enterprise identity federation. Social identity providers such as Facebook and Google can also participate in federation through other mechanisms, such as OpenID Connect (OIDC) or Amazon Cognito. Google Workspace can also act as a SAML IdP.

## 3. How does AWS establish trust with an external IdP?

AWS and the external IdP must be configured to trust each other.

This is commonly described as a two-way trust relationship.

There are two configuration steps:

### Step 1: Register AWS in the external IdP

- Configure AWS as a Service Provider (SP) inside the organization's IdP.
- Provide the AWS SAML metadata document to the IdP.
- Configure the IdP to recognize AWS as an application/service that users can access.

### Step 2: Register the external IdP in AWS IAM

- Create a SAML Identity Provider in AWS IAM.
- Upload the IdP's SAML metadata XML document.
- AWS uses the metadata, including the IdP's signing certificate, to validate SAML responses.

### Step 3: Create IAM roles

- Create one or more IAM roles for federated users.
- Configure the trust policy to allow the external SAML IdP to assume the role.
- Attach permissions policies to define what AWS resources and actions users can access.

The IdP maps users or groups to the appropriate IAM roles.

For example:

| Corporate group | AWS IAM role |
|---|---|
| Developers | DeveloperRole |
| Administrators | AdministratorRole |
| Operations | OperationsRole |
| Read-only users | ReadOnlyRole |

This allows organizations to manage user authentication centrally while AWS IAM controls access to AWS resources.

## 4. SAML 2.0 Federation – Programmatic Access

This approach allows applications, scripts, or clients to obtain temporary AWS credentials and interact with AWS services through AWS APIs or the CLI.

### Authentication and authorization flow

1. The user attempts to access an application that requires AWS access.
2. The application redirects the user to the external Identity Provider (IdP).
3. The IdP authenticates the user using corporate credentials.
4. The IdP identifies which AWS IAM roles the authenticated user is authorized to assume.
5. The IdP generates a signed SAML assertion containing the user's identity and relevant attributes, including the permitted role information.
6. The application receives the SAML assertion.
7. The application sends the assertion to AWS Security Token Service (STS).
8. The application calls the STS API operation:

   `AssumeRoleWithSAML`

9. AWS STS validates the SAML assertion and the IAM role's trust policy.
10. AWS STS returns temporary security credentials to the application.

### Temporary credentials

AWS STS returns three important values:

- Access Key ID
- Secret Access Key
- Session Token

The application uses these temporary credentials to access AWS resources according to the permissions attached to the assumed IAM role.

### Important exam concept

The application does not need permanent IAM user credentials.

It obtains temporary credentials through AWS STS using the SAML assertion.

### Programmatic access flow

```text
          User
           |
           v
    Application
           |
           v
   External IdP
           |
     Authenticate
           |
           v
    SAML Assertion
           |
           v
      AWS STS
           |
   AssumeRoleWithSAML
           |
           v
      IAM Role
           |
           v
 Temporary Credentials
           |
           v
   AWS Resources
 (S3, EC2, DynamoDB...)
```

## 5. SAML 2.0 Federation – AWS Management Console SSO

This approach allows users to sign in to the AWS Management Console using their existing corporate credentials.

The authentication process is similar to programmatic federation, but the final steps are different.

### Authentication flow

1. The user accesses the organization's corporate portal.
2. The user selects the AWS application.
3. The external IdP authenticates the user.
4. The IdP identifies the IAM roles the user is authorized to assume.
5. The IdP generates a signed SAML assertion.
6. The user's browser receives the SAML assertion.
7. The browser sends the assertion to the AWS SAML sign-in endpoint.
8. The AWS sign-in endpoint processes the assertion and calls AWS STS using `AssumeRoleWithSAML`.
9. AWS STS validates the assertion and returns temporary credentials.
10. The AWS sign-in endpoint uses these credentials to generate a console sign-in URL.
11. The browser is redirected to the AWS Management Console.

The user is now authenticated and can access AWS resources according to the permissions associated with the assumed IAM role.

### Console SSO flow

```text
          User
           |
           v
   Corporate Portal
           |
           v
    External IdP
           |
     Authenticate
           |
           v
    SAML Assertion
           |
           v
  Browser redirects
           |
           v
 AWS SAML Sign-in Endpoint
           |
           v
      AWS STS
           |
   AssumeRoleWithSAML
           |
           v
      IAM Role
           |
           v
 Temporary Credentials
           |
           v
 Generate Console Sign-in URL
           |
           v
   AWS Management Console
```

**Important distinction:**

For Console SSO, the browser sends the SAML assertion to the AWS sign-in endpoint. The endpoint handles the STS operation and generates the console sign-in URL.

The user does not manually call `AssumeRoleWithSAML` from their application in this flow.

## 6. Session Duration and Temporary Credentials

When a federated user assumes an IAM role, AWS STS generates temporary security credentials.

These credentials are valid for a limited period.

Important facts:

- The default IAM role session duration is 1 hour.
- IAM role maximum session duration can be configured between 1 hour and 12 hours.
- The SAML assertion can include a `SessionDuration` attribute to request a specific console session duration.
- The actual session duration is subject to the role's maximum session duration and the relevant federation configuration.
- Once credentials expire, the user must obtain a new session.

**Remember:** SAML federation provides temporary access, not permanent AWS credentials.

## 7. Important AWS Components

| Component | Responsibility |
|---|---|
| External IdP | Authenticates corporate users. |
| IAM SAML Identity Provider | Represents the external IdP in AWS IAM. |
| IAM Role | Defines the permissions available to federated users. |
| Trust Policy | Defines which external IdP can assume the role. |
| Permissions Policy | Defines what AWS actions the assumed role can perform. |
| SAML Assertion | Carries authenticated identity and federation attributes. |
| AWS STS | Generates temporary AWS security credentials. |
| AssumeRoleWithSAML | STS API operation used to exchange a SAML assertion for temporary credentials. |
| AWS Sign-in Endpoint | Handles SAML-based Console SSO and generates a console sign-in URL. |

## 8. SAML 2.0 vs. OIDC Federation

Both SAML 2.0 and OpenID Connect (OIDC) allow external identities to access AWS without requiring individual IAM users.

However, they are commonly used in different scenarios.

| Feature | SAML 2.0 | OIDC |
|---|---|---|
| Main use case | Enterprise SSO | Web and mobile application authentication |
| Format | XML | JSON-based |
| Token/assertion | SAML Assertion | ID Token (JWT) |
| Common IdPs | AD FS, Microsoft Entra ID, Okta | Google, Amazon Cognito, other OIDC providers |
| AWS STS operation | AssumeRoleWithSAML | AssumeRoleWithWebIdentity |
| IAM user required | No | No |

**Important:** OIDC federation commonly uses JWT-based tokens, whereas SAML 2.0 uses XML-based assertions.

## 9. Important SAA-C03 Exam Takeaways

- Identity Federation allows external identities to access AWS resources.
- SAML stands for Security Assertion Markup Language.
- SAML 2.0 is commonly used for enterprise Single Sign-On.
- AWS and the external IdP must establish a trust relationship.
- Create a SAML Identity Provider in AWS IAM.
- Create an IAM role and configure its trust policy to trust the SAML provider.
- The IAM role's permissions policy determines what the federated user can do.
- Users are mapped to one or more IAM roles through the IdP.
- AWS STS generates temporary security credentials.
- `AssumeRoleWithSAML` is the STS operation used for SAML federation.
- Programmatic access returns temporary credentials to the application.
- Console SSO uses the AWS sign-in endpoint to generate a console sign-in URL.
- No individual IAM user is required for each federated employee.
- IAM role sessions can last up to 12 hours, subject to configuration.

## 10. When should you use SAML 2.0 Federation?

Use SAML 2.0 when an organization:

- Already has an enterprise Identity Provider.
- Wants employees to use existing corporate credentials to access AWS.
- Needs centralized authentication and Single Sign-On.
- Wants to avoid creating and managing individual IAM users.
- Needs to map corporate groups to different AWS IAM roles.
- Wants temporary credentials instead of long-term IAM user credentials.

**Main idea to remember:**

SAML 2.0 handles the exchange of authentication information between the external IdP and AWS. IAM roles define AWS permissions, and AWS STS provides temporary credentials to access AWS resources.

---

## Official AWS Documentation

- [SAML 2.0 Federation](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_saml.html)
- [Create a SAML Identity Provider in IAM](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_create_saml.html)
- [Create a Role for SAML 2.0 Federation](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_create_for-idp_saml.html)
- [Enable SAML Federation for AWS Management Console SSO](https://docs.aws.amazon.com/IAM/latest/UserGuide/id_roles_providers_enable-console-saml.html)
- [AWS STS AssumeRoleWithSAML API](https://docs.aws.amazon.com/STS/latest/APIReference/API_AssumeRoleWithSAML.html)
