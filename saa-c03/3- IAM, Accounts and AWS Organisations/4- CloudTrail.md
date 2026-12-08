# AWS CloudTrail

## 1. Overview

**AWS CloudTrail** is an AWS service that records and tracks account activity and API calls across your AWS environment.

It provides visibility into actions performed by:
- IAM users.
- IAM roles.
- AWS services.
- Applications using AWS APIs.
- The AWS root user.

CloudTrail records these activities as **CloudTrail Events**.

### Why use CloudTrail?

CloudTrail is commonly used for:

- **Security auditing:** Identify who performed an action and when.
- **Troubleshooting:** Investigate unexpected changes or failed API operations.
- **Compliance:** Maintain an audit history of account activity.
- **Governance:** Monitor actions performed across AWS accounts.
- **Incident investigation:** Identify potentially unauthorized or suspicious activity.

Important distinction:

- CloudTrail tracks API activity and account events.
- CloudWatch monitors metrics, logs, and operational performance.

---

## 2. CloudTrail Event History (Enabled by Default)

CloudTrail is enabled by default in every AWS account.

AWS automatically provides **CloudTrail Event History**, which allows you to view the last **90 days of Management Events**.

Important:
- No trail needs to be created.
- Management events are recorded automatically.
- Event History is available at no additional charge.
- Event History is regional: you must select the AWS Region to view its events.
- Only management events are included, not data events or network activity events.
- Event History is not a permanent archive.

If you need to retain events for longer than 90 days, you should create a CloudTrail Trail or use CloudTrail Lake.

---

## 3. CloudTrail Events

CloudTrail events represent activities occurring in your AWS account.

There are several event categories:

### A. Management Events (Control Plane Events)

Management Events record operations that manage AWS resources.

They include API calls such as:
- Creating an EC2 instance.
- Deleting an S3 bucket.
- Creating an IAM user.
- Modifying a security group.
- Changing an RDS database configuration.

Management Events are divided into:

| Type | Description |
|---|---|
| Read events | Operations that read or retrieve resource information |
| Write events | Operations that create, modify, or delete resources |

Examples:

```text
DescribeInstances  -> Read
GetBucketPolicy    -> Read
RunInstances       -> Write
DeleteBucket       -> Write
CreateUser         -> Write
```

Important:
- Management Events are enabled by default in CloudTrail Event History.
- When creating a trail, you can configure whether to log Read events, Write events, or both.
- They are useful for auditing administrative and configuration changes.

### B. Data Events (Data Plane Events)

Data Events record operations performed on or within resources.

They generally represent actions involving the data itself rather than managing the resource.

Examples:

| AWS Service | Data Events |
|---|---|
| Amazon S3 | GetObject, PutObject, DeleteObject |
| AWS Lambda | InvokeFunction |
| Amazon DynamoDB | PutItem, GetItem, DeleteItem |
| Amazon SNS | Publish |

Example:

```text
Management Event:
DeleteBucket -> Deleting an S3 bucket

Data Event:
GetObject -> Downloading an object from an S3 bucket
```

Important:
- Data Events are NOT enabled by default.
- They must be explicitly configured.
- They can generate a large volume of events.
- Additional charges apply.
- You can configure advanced event selectors to include or exclude specific resources and event types.

### C. Network Activity Events

Network Activity Events record AWS service network activity associated with VPC endpoints.

They help monitor API requests made through VPC endpoints and can provide visibility into network access to supported AWS services.

Important:
- They are not enabled by default.
- They require configuration through advanced event selectors.
- Additional charges apply.

### D. CloudTrail Insights Events

CloudTrail Insights helps identify unusual API activity by detecting anomalous patterns in management write events and supported data event activity.

Examples:
- An unusual increase in EC2 API calls.
- Unexpected spikes in resource creation operations.
- Abnormal API activity compared with historical patterns.

Important:
- Insights must be explicitly enabled.
- Additional charges apply.

---

## 4. CloudTrail Trails

A **Trail** is a configuration that allows CloudTrail to deliver events to destinations for long-term storage, monitoring, and analysis.

You can create one or more trails in an AWS account.

A trail can be configured to:
- Collect Management Events.
- Collect Data Events.
- Collect Network Activity Events.
- Collect CloudTrail Insights Events.
- Deliver events to an S3 bucket.
- Send events to CloudWatch Logs.
- Send notifications through SNS when log files are delivered to S3.

### Regional Trail

By default, a trail created in a Region records events in that Region.

For example:

```text
Trail in eu-west-3
       |
       +-- Events from eu-west-3
```

### Multi-Region Trail

A Multi-Region Trail records events from all enabled AWS Regions in your account.

```text
                 CloudTrail
                     |
             Multi-Region Trail
                     |
       +-------------+-------------+
       |             |             |
   eu-west-1     eu-west-3     us-east-1
       |             |             |
       +-------------+-------------+
                     |
                     v
                  Amazon S3
```

Important:
- A Multi-Region Trail provides centralized logging across Regions.
- Events from newly enabled Regions are automatically included.
- It is recommended for security auditing and centralized monitoring.

### Organization Trail

An **Organization Trail** allows you to create a trail that collects CloudTrail events across all AWS accounts in an AWS Organization.

```text
              AWS Organization
                     |
              Organization Trail
                     |
          +----------+----------+
          |          |          |
       Account A  Account B  Account C
          |          |          |
          +----------+----------+
                     |
                     v
               Central S3 Bucket
```

Important:
- The trail is created in the organization's management account or a delegated administrator account.
- It can collect events from all organization accounts.
- It simplifies centralized security auditing and governance.
- Organization trails are particularly useful in multi-account architectures.

---

## 5. Global Service Events

Some AWS services are global rather than associated with a specific Region.

Examples:
- IAM
- CloudFront
- Some AWS STS operations using the global endpoint.

CloudTrail records global service events, which are generally associated with **us-east-1**.

Important:
- IAM and CloudFront events are examples of global service events.
- STS behavior depends on the endpoint used. Regional STS endpoints generate events in their respective Regions, while global endpoint events are generally associated with us-east-1.
- Multi-Region trails simplify collecting global service events alongside regional events.

---

## 6. CloudTrail Storage and Integrations

### Amazon S3

By default, when configuring a trail, CloudTrail delivers log files to an S3 bucket.

Characteristics:
- Logs are stored in JSON format.
- Log files are compressed using gzip.
- S3 provides durable, long-term storage.
- You can configure S3 Lifecycle policies to transition or delete old logs.
- You can retain logs indefinitely, subject to your storage lifecycle configuration.

Example architecture:

```text
AWS Services
     |
     v
CloudTrail
     |
     v
Amazon S3
     |
     +-- Long-term storage
     +-- Compliance
     +-- Security auditing
     +-- Historical investigations
```

### CloudWatch Logs

CloudTrail can also integrate with CloudWatch Logs.

This allows you to:
- Monitor API activity.
- Create metric filters.
- Configure CloudWatch Alarms.
- Trigger notifications through SNS.
- Detect suspicious or unexpected activities.

Example:

```text
CloudTrail
    |
    v
CloudWatch Logs
    |
    v
Metric Filter
    |
    v
CloudWatch Alarm
    |
    v
SNS Notification
```

Example use case:

You want to receive an alert whenever someone modifies an IAM policy.

CloudTrail records the API event, CloudWatch Logs receives it, and a metric filter detects the relevant API operation.

### CloudTrail Lake

CloudTrail Lake is a managed data lake that allows you to store, query, and analyze CloudTrail events using SQL.

It is useful for:
- Long-term event analysis.
- Security investigations.
- Compliance audits.
- Querying events across multiple accounts and Regions.

Unlike standard Event History, CloudTrail Lake supports querying retained event data beyond the 90-day Event History window, subject to the configured retention period.

---

## 7. Event Delivery and Latency

CloudTrail is NOT a real-time monitoring service.

Events are delivered after the API activity occurs, and there can be a delay.

Important:
- CloudTrail Event History is not guaranteed to show events instantaneously.
- Delivery to S3 and CloudWatch Logs is asynchronous.
- Delivery delays can occur.
- CloudTrail should not be used when an application requires immediate, synchronous event processing.

For real-time or near-real-time event-driven architectures, consider Amazon EventBridge with CloudTrail events.

Example:

```text
User performs API operation
          |
          v
       CloudTrail
          |
          v
     Amazon EventBridge
          |
          v
      Event Rule
          |
          v
   Lambda / SNS / SQS
```

---

## 8. CloudTrail Log File Integrity Validation

CloudTrail supports **Log File Integrity Validation**.

It uses digital hashing and digital signatures to help determine whether CloudTrail log files have been modified or deleted after delivery.

Important:
- It helps verify the integrity of delivered log files.
- It uses digest files.
- It can help identify modifications or deletions.
- It must be enabled on the trail.

This is particularly useful for compliance and security auditing.

---

## 9. CloudTrail vs CloudWatch

These two services are often confused in the SAA-C03 exam.

| Feature | CloudTrail | CloudWatch |
|---|---|---|
| Main purpose | Audit account activity | Monitor operational performance |
| Tracks API calls | Yes | Not its primary purpose |
| Tracks who performed an action | Yes | Not its primary purpose |
| Collects application logs | Not directly as a general log collector | Yes |
| Collects metrics | No, not as its primary function | Yes |
| Creates alarms | No native CloudWatch-style metric alarms | Yes |
| Historical API activity | Yes | Can receive logs from CloudTrail |
| Security auditing | Yes | Can support monitoring and alerting |

**Easy way to remember:**

- CloudTrail = WHO did WHAT, WHEN, WHERE and HOW.
- CloudWatch = HOW is my infrastructure and application performing?

---

## 10. Important SAA-C03 Exam Tips

1. CloudTrail records API calls and account activity as events.
2. CloudTrail Event History is enabled by default.
3. Event History provides 90 days of Management Events at no additional charge.
4. Event History does not require creating a Trail.
5. Management Events are enabled by default.
6. Management Events include Read and Write operations.
7. Data Events are NOT enabled by default.
8. Data Events include S3 object operations, Lambda invocations, and DynamoDB item operations.
9. Data Events can generate high volumes of logs and incur additional charges.
10. Network Activity Events must be explicitly configured.
11. CloudTrail Insights detects unusual API activity.
12. A Regional Trail collects events from its configured Region.
13. A Multi-Region Trail collects events across enabled Regions.
14. An Organization Trail collects events across AWS Organization accounts.
15. Global service events are generally associated with us-east-1.
16. CloudTrail delivers logs to S3 in compressed JSON format.
17. CloudTrail can integrate with CloudWatch Logs.
18. CloudTrail Lake supports SQL queries on retained events.
19. CloudTrail is asynchronous and does not guarantee real-time delivery.
20. Log File Integrity Validation helps verify the integrity of delivered logs.

---

## 11. Common SAA-C03 Exam Scenarios

| Exam scenario | AWS solution |
|---|---|
| Identify who deleted an EC2 instance | CloudTrail Management Events |
| Identify who modified an IAM policy | CloudTrail Management Events |
| Track who downloaded an S3 object | CloudTrail Data Events |
| Track Lambda function invocations | CloudTrail Data Events |
| Track DynamoDB item modifications | CloudTrail Data Events |
| Keep API activity for more than 90 days | CloudTrail Trail + S3 |
| Collect API activity from every Region | Multi-Region Trail |
| Centralize API activity across an AWS Organization | Organization Trail |
| Analyze historical API activity using SQL | CloudTrail Lake |
| Detect unusual API activity | CloudTrail Insights |
| Alert when an IAM policy is modified | CloudTrail + EventBridge or CloudWatch Logs + Metric Filter + Alarm |
| Verify that delivered log files have not been tampered with | CloudTrail Log File Integrity Validation |
| React automatically to a specific API event | CloudTrail + EventBridge |

