# AWS Cost Management Basics

## 1. Why is Cost Management important?

When designing, deploying, or managing AWS infrastructure, it is important to understand the costs associated with the services and resources being used.

AWS provides several tools to help organizations:
- Monitor and analyze their AWS spending.
- Understand which services and resources generate costs.
- Allocate costs to teams, projects, and environments.
- Forecast future spending.
- Identify unexpected cost increases.
- Optimize resource usage and reduce unnecessary expenses.

**Main objective:** Maintain visibility and control over AWS spending while ensuring that resources are used efficiently.

## 2. Important AWS Cost Management tools

Three important tools to understand for the AWS SAA-C03 exam:

1. AWS Cost Explorer
2. Cost Allocation Tags
3. AWS Data Exports (Cost and Usage Reports)

---

## 3. AWS Cost Explorer

AWS Cost Explorer is a cost management tool that allows you to **visualize, analyze, and forecast AWS costs and usage**.

It provides graphical reports that help you understand how much you spend and where your money goes.

### Main capabilities

- Visualize AWS costs over time using graphs and charts.
- Analyze spending by AWS service.
- Group costs by linked AWS account.
- Filter costs by Region, service, usage type, and other dimensions.
- Compare costs across different time periods.
- Identify services responsible for increased spending.
- Forecast future AWS costs based on historical usage.
- Create customized cost and usage reports.

### Example

An organization wants to understand its monthly AWS spending.

Using Cost Explorer, it can:
- See the total monthly AWS expenditure.
- Identify how much is spent on EC2, S3, RDS, and other services.
- Compare spending between Development and Production accounts.
- Forecast next month's spending.

### Important exam facts

- Cost Explorer provides historical cost and usage data.
- It can display up to 13 months of historical data.
- It can forecast costs for up to 18 months.
- Cost data is refreshed at least once every 24 hours, although some data may arrive later.
- It can be accessed through the AWS Management Console and API.

**Remember:** Use Cost Explorer when you want to visualize, analyze, compare, or forecast AWS costs.

---

## 4. Cost Allocation Tags

Cost Allocation Tags are tags that help organizations **categorize and track AWS costs based on their business structure**.

A tag is a key-value pair attached to an AWS resource.

For example:

```text
Environment = Production
Project     = MAV
Department  = IT
Owner       = DevOps
CostCenter  = CC100
```

By using cost allocation tags, organizations can identify which teams, applications, projects, or environments are responsible for AWS spending.

### Types of Cost Allocation Tags

**1. AWS-generated tags**

- Created and applied by AWS.
- Automatically identify certain AWS resources.
- Examples include `aws:createdBy`.

**2. User-defined tags**

- Created and applied by users.
- Allow organizations to define their own tagging strategy.
- Examples include `Environment`, `Project`, `Owner`, and `CostCenter`.

### How do Cost Allocation Tags work?

1. Create a tagging strategy for your AWS resources.
2. Apply tags to supported resources.
3. Open AWS Billing and Cost Management.
4. Navigate to Cost Allocation Tags.
5. Activate the tags you want to use for cost tracking.
6. Allow AWS to process the cost allocation information.
7. Use Cost Explorer or AWS Data Exports to analyze costs based on the activated tags.

**Important:** Creating a tag does not automatically make it available for cost allocation. You must activate the relevant cost allocation tags in the Billing and Cost Management console.

### Example

An organization has three environments:

- Development
- Testing
- Production

It applies the following tag to its resources:

```text
Environment = Development
Environment = Testing
Environment = Production
```

Using Cost Explorer, the organization can group spending by the `Environment` cost allocation tag.

This makes it possible to determine how much each environment costs.

### Important exam facts

- Tags use a key-value structure.
- User-defined tags are customizable.
- AWS-generated tags are created by AWS.
- Cost allocation tags must be activated before they can be used in cost reports.
- Cost allocation tags help implement cost tracking, showback, and chargeback strategies.
- Tags can be used with Cost Explorer and AWS Data Exports.

**Remember:** Use Cost Allocation Tags when you want to identify which application, project, team, or environment is responsible for AWS costs.

---

## 5. AWS Data Exports and Cost and Usage Reports (CUR)

AWS Data Exports allows organizations to create customized exports of billing, cost, and usage information.

One of its most important export types is the **AWS Cost and Usage Report (CUR)**.

CUR provides detailed information about AWS costs and resource usage.

It is particularly useful when organizations need more granular billing information or want to perform advanced cost analysis outside the AWS Management Console.

### What information does CUR contain?

- AWS services used.
- Resource usage.
- Usage quantities.
- Associated costs and charges.
- Pricing information.
- Linked AWS account information.
- Resource IDs (when included).
- Cost allocation tags (when configured).

CUR provides detailed billing information at different levels of granularity:

- Hourly
- Daily
- Monthly

### How does it work?

1. Configure an export in AWS Billing and Cost Management.
2. Select the required billing and usage dataset.
3. Configure the export frequency and columns.
4. Specify an Amazon S3 bucket as the destination.
5. AWS delivers the exported files to S3.
6. Use other AWS services to analyze the exported information.

### Integration with other AWS services

CUR and AWS Data Exports can be integrated with other services for advanced analysis.

| AWS Service | Purpose |
|---|---|
| Amazon S3 | Store exported billing and usage data. |
| AWS Glue | Catalog and prepare data for analysis. |
| Amazon Athena | Query billing data stored in S3 using SQL. |
| Amazon QuickSight | Build dashboards and visualize cost information. |

### AWS Data Exports vs. Legacy CUR

AWS Data Exports is the newer export experience.

It supports **Cost and Usage Report 2.0 (CUR 2.0)**, which AWS recommends for detailed cost and usage information.

It also provides customization capabilities, including selecting columns and filtering rows.

Legacy CUR remains available for existing workflows.

### Example

An organization wants to perform a detailed analysis of its AWS spending.

It configures CUR 2.0 to export billing information to an S3 bucket.

It then uses:
- AWS Glue to catalog the exported data.
- Amazon Athena to execute SQL queries.
- Amazon QuickSight to create dashboards.

The organization can now build customized reports to understand its spending at a much more granular level.

**Remember:** Use AWS Data Exports / CUR when you need detailed billing and usage data for external analysis, reporting, or integration with other tools.

---

## 6. Comparison: Cost Explorer vs. Cost Allocation Tags vs. Data Exports

| Feature | Cost Explorer | Cost Allocation Tags | Data Exports / CUR |
|---|---|---|---|
| Main purpose | Analyze and forecast costs | Categorize and allocate costs | Export detailed billing data |
| Visualization | Yes | Not by itself | Requires another tool |
| Cost tracking by project | Through activated tags | Yes | Through exported tag data |
| Historical analysis | Yes | Provides categorization | Yes, using exported data |
| Forecasting | Yes | No | Requires additional analysis |
| Data export | CSV | Used as a cost dimension | Amazon S3 |
| Advanced SQL analysis | No native SQL interface | No | Yes, with Athena |

**Important:** These tools complement each other rather than replace one another.

For example, an organization can:
1. Use Cost Allocation Tags to identify the project responsible for each resource.
2. Use Cost Explorer to visualize the costs of each project.
3. Use CUR 2.0 to export detailed billing data to S3.
4. Use Athena and QuickSight for advanced analysis and reporting.

---

## 7. Other Important AWS Cost Management Tools

Besides the three tools above, AWS provides additional services and features for controlling spending.

### AWS Budgets

Allows you to create custom budgets to monitor AWS costs, usage, and other metrics.

- Define a monthly spending budget.
- Set cost or usage thresholds.
- Receive notifications when actual or forecasted costs exceed configured thresholds.
- Track spending across accounts, services, and cost allocation tags.

Example: Create a monthly budget of $500 and receive an alert when spending reaches 80% of the budget.

### AWS Cost Anomaly Detection

Uses machine learning to identify unusual spending patterns.

- Continuously monitors AWS spending.
- Detects unexpected cost increases.
- Identifies the services or accounts responsible for anomalies.
- Sends notifications through configured alerts.

Example: An EC2 workload suddenly generates significantly higher costs than usual. Cost Anomaly Detection identifies the unusual spending pattern and sends an alert.

### AWS Pricing Calculator

Allows you to estimate the cost of AWS services before deploying your infrastructure.

Example: Estimate the monthly cost of an architecture containing EC2, RDS, S3, and data transfer.

### AWS Cost Optimization Hub

Provides recommendations to help optimize AWS spending.

It consolidates cost optimization recommendations, such as:
- Rightsizing resources.
- Removing unused resources.
- Identifying Savings Plans opportunities.
- Identifying Reserved Instance opportunities.

---

## 8. AWS SAA-C03 Exam Cheat Sheet

| Requirement in the question | AWS tool or service |
|---|---|
| Visualize AWS spending | Cost Explorer |
| Analyze historical costs | Cost Explorer |
| Forecast future AWS spending | Cost Explorer |
| Track costs by project or department | Cost Allocation Tags |
| Categorize costs based on business rules | AWS Cost Categories |
| Export detailed billing information | AWS Data Exports / CUR 2.0 |
| Store billing reports | Amazon S3 |
| Query billing data using SQL | Amazon Athena |
| Create cost dashboards | Amazon QuickSight |
| Set spending limits and receive alerts | AWS Budgets |
| Detect unexpected spending increases | Cost Anomaly Detection |
| Estimate infrastructure costs before deployment | AWS Pricing Calculator |
| Identify cost optimization opportunities | Cost Optimization Hub |

## 9. Key Takeaways

- **Cost Explorer:** Visualize, analyze, and forecast AWS spending.
- **Cost Allocation Tags:** Track costs by application, project, team, or environment.
- **AWS Data Exports / CUR 2.0:** Export detailed billing and usage information for advanced analysis.
- **AWS Budgets:** Monitor spending against predefined financial thresholds.
- **Cost Anomaly Detection:** Detect unusual spending patterns.
- **AWS Pricing Calculator:** Estimate costs before deploying infrastructure.

The main idea is to understand not only how much AWS infrastructure costs, but also **which resources generate those costs, who is responsible for them, and how to optimize spending.**

---

## Official AWS Documentation

- [AWS Cost Management User Guide](https://docs.aws.amazon.com/cost-management/latest/userguide/)
- [AWS Cost Explorer](https://docs.aws.amazon.com/cost-management/latest/userguide/ce-what-is.html)
- [Cost Allocation Tags](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/cost-alloc-tags.html)
- [AWS Data Exports](https://docs.aws.amazon.com/cur/latest/userguide/what-is-data-exports.html)
- [AWS Cost and Usage Reports](https://docs.aws.amazon.com/cur/latest/userguide/what-is-cur.html)
- [AWS Budgets](https://docs.aws.amazon.com/cost-management/latest/userguide/budgets-managing-costs.html)
- [AWS Cost Anomaly Detection](https://docs.aws.amazon.com/cost-management/latest/userguide/manage-ad.html)
