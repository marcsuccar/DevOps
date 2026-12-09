# AWS Service Catalog

## 1. What is AWS Service Catalog?

AWS Service Catalog is a service that allows organizations to centrally manage, organize, and distribute a catalog of **approved IT products and services** to their employees.

Think of it as an internal IT self-service catalog or marketplace where users can discover and deploy pre-approved infrastructure without having to build everything from scratch.

It is particularly useful for large organizations that want to standardize infrastructure provisioning, enforce security policies, and maintain control over costs.

### Key benefits

- **Standardization:** Ensure that infrastructure follows organizational standards and best practices.
- **Self-service provisioning:** Allow end users to deploy approved infrastructure without requiring IT teams to manually provision every resource.
- **Governance and security:** Control which users can access and deploy specific products.
- **Cost management:** Apply resource limits, tagging strategies, and standardized configurations to help control costs.
- **Scalability:** Distribute approved infrastructure products across multiple teams and AWS accounts.
- **Lifecycle management:** Manage product versions and update or terminate provisioned products.

## 2. What information does a product contain?

A product represents an IT service or application that an organization wants to make available to its users.

A product can contain multiple AWS resources, such as:
- EC2 instances
- EBS volumes
- RDS databases
- VPCs and networking components
- Security groups
- Complete multi-tier application architectures

Product information can include:
- Product name and description
- Product owner
- Product versions
- Support information (email address or external support link)
- Configuration parameters and requirements
- Associated AWS resources and dependencies
- Tags and other metadata

## 3. How does AWS Service Catalog work?

AWS Service Catalog provides a **self-service portal** where end users can browse and launch predefined IT products.

The main components are:

### A. Products

A product is an IT service or infrastructure configuration that administrators make available to end users.

Administrators define products using:

- **AWS CloudFormation templates:** Define the AWS resources to provision, their configuration, relationships, and parameters.
- **HashiCorp Terraform configurations:** Service Catalog also supports Terraform Open Source and Terraform Cloud products.

Example:

An administrator creates a product called `Standard Linux Server`.

Its CloudFormation template defines:
- An EC2 instance.
- An EBS volume.
- A security group.
- An IAM instance profile.

The administrator can also define parameters, such as:
- EC2 instance type.
- Operating system configuration.
- EBS volume size.
- VPC and subnet.

End users can select the available options when launching the product, subject to the configured constraints.

### B. Portfolios

A portfolio is a collection of products.

It allows administrators to organize products and control which users or teams can access them.

Example:

An organization creates three portfolios:

- **Development Portfolio:** Development servers, test databases, development environments.
- **Production Portfolio:** Production servers, production databases, monitoring infrastructure.
- **Data Engineering Portfolio:** Data processing environments, storage resources, analytics infrastructure.

Administrators grant access to portfolios using IAM permissions.

Portfolios can also be shared across AWS accounts, including through AWS Organizations.

### C. Provisioned Products

A provisioned product is an actual deployed instance of a product.

For example:

- Product: Standard Linux Server.
- Provisioned product: Linux Server deployed for the Development team.

When an end user launches a product, AWS Service Catalog provisions the infrastructure defined in its template.

For CloudFormation products, the provisioned product is generally represented by an AWS CloudFormation stack.

### D. Constraints

Constraints allow administrators to control how users can provision and manage products.

Important constraint types include:

**1. Launch constraints**

- Specify an IAM role that AWS Service Catalog assumes when provisioning a product.
- Allow users to launch products without having direct permissions to create all the underlying AWS resources.
- Help implement the principle of least privilege.

**2. Template constraints**

- Restrict the parameters and configuration options available to end users.
- For example, restrict users to specific EC2 instance types or permitted IP address ranges.

**3. Notification constraints**

- Configure notifications through Amazon SNS when CloudFormation stack events occur.

**4. Stack Set constraints**

- Control product deployment across multiple AWS accounts and Regions using CloudFormation StackSets.

### E. Service Actions

Service Actions allow end users to perform predefined operational tasks on provisioned products.

They integrate with **AWS Systems Manager Automation**.

Examples:
- Restart an EC2 instance.
- Stop or start an instance.
- Perform predefined maintenance operations.
- Execute approved operational procedures.

Administrators define which actions are available and associate them with products.

Note: Service Actions are not supported for Terraform Open Source or Terraform Cloud products.

## 4. How provisioning works

There are two main actors:

### Administrator workflow

1. Create a product using a CloudFormation template or a supported Terraform configuration.
2. Organize products into portfolios.
3. Configure constraints, such as launch roles and template restrictions.
4. Define the IAM permissions required to access and launch products.
5. Grant users or groups access to the appropriate portfolios.
6. Optionally share portfolios with other AWS accounts.

### End-user workflow

1. Access the AWS Service Catalog self-service portal.
2. Browse the portfolios and products they have permission to access.
3. Select a product and its available version.
4. Configure the permitted parameters.
5. Launch the product.
6. AWS Service Catalog provisions the infrastructure using the predefined template and configured launch role.
7. Manage the provisioned product through its lifecycle.

## 5. IAM permissions and launch constraints

One important concept for the AWS SAA-C03 exam:

**End users do not necessarily need direct permissions to provision all the underlying AWS resources.**

When an administrator configures a launch constraint, AWS Service Catalog assumes the specified IAM role to provision the resources.

For example:

- An end user has permission to launch a product through AWS Service Catalog.
- The product has a launch constraint associated with an IAM role.
- That IAM role has permissions to create EC2 instances, EBS volumes, and security groups.
- AWS Service Catalog uses this role to provision the infrastructure.

This approach prevents end users from requiring broad permissions to create infrastructure directly.

Without a launch constraint, end users generally need sufficient permissions to provision and manage the underlying resources using their own IAM credentials.

## 6. Important concepts to remember for the exam

| Concept | Description |
|---|---|
| Product | An approved IT service or infrastructure template. |
| Portfolio | A collection of products with access-control configuration. |
| Provisioned Product | An actual deployed instance of a product. |
| Launch Constraint | Specifies the IAM role used to provision a product. |
| Template Constraint | Restricts the parameters users can configure. |
| Notification Constraint | Sends provisioning notifications through SNS. |
| Stack Set Constraint | Controls deployment across multiple accounts and Regions. |
| Service Actions | Predefined operational tasks integrated with Systems Manager Automation. |

### Important exam facts

- AWS Service Catalog is a **Regional AWS service**.
- It provides a self-service portal for deploying approved infrastructure.
- Products can be created using CloudFormation templates or supported Terraform configurations.
- A portfolio is a collection of products.
- Portfolios can be shared across AWS accounts.
- IAM permissions control who can access and manage the catalog.
- Launch constraints use IAM roles to provision infrastructure on behalf of end users.
- Template constraints restrict the configuration options available to end users.
- Product versions allow administrators to manage infrastructure updates.
- Provisioned products can be updated and terminated.
- Service Actions integrate with AWS Systems Manager Automation.

### When should you use AWS Service Catalog?

Use AWS Service Catalog when an organization wants to:

- Provide developers with self-service infrastructure provisioning.
- Ensure that employees deploy only approved AWS resources.
- Standardize infrastructure configurations across teams.
- Enforce governance and security policies.
- Control provisioning permissions using IAM roles.
- Distribute reusable infrastructure templates across multiple AWS accounts.

**Remember:** AWS Service Catalog is primarily about governance, standardization, and self-service provisioning of approved IT products. It is not a replacement for CloudFormation or Terraform; it uses them to define and deploy infrastructure.
