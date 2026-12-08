# AWS CloudWatch Logs

## 1. Overview

**Amazon CloudWatch Logs** is a regional AWS service used to:

- Collect and centralize log data.
- Store and monitor application and infrastructure logs.
- Search, analyze, and visualize log data.
- Detect specific patterns in logs and generate metrics.
- Trigger CloudWatch Alarms based on log-derived metrics.

CloudWatch Logs can collect logs from:
- AWS services (EC2, Lambda, VPC Flow Logs, CloudTrail, Route 53, ECS, etc.).
- Applications running on EC2 instances.
- On-premises servers and applications.
- Other environments that can send data through the CloudWatch Logs API.

### Network access

CloudWatch Logs is a **public AWS service endpoint**, but it can also be accessed privately through **AWS PrivateLink (Interface VPC Endpoints)**.

This allows resources in a VPC to communicate with CloudWatch Logs without requiring internet access or a NAT Gateway.

---

## 2. CloudWatch Logs Architecture

CloudWatch Logs uses the following hierarchy:

```text
CloudWatch Logs
    |
    +-- Log Group
          |
          +-- Log Stream 1
          |      |
          |      +-- Log Event 1
          |      +-- Log Event 2
          |      +-- Log Event 3
          |
          +-- Log Stream 2
                 |
                 +-- Log Event 1
                 +-- Log Event 2
```

### Log Events

A **Log Event** is the basic unit of logging data.

Each log event contains:
- **Timestamp:** When the event occurred.
- **Message:** The actual log data (text, JSON, etc.).

Example:

```json
{
  "timestamp": 1733659200000,
  "message": "ERROR: Database connection failed"
}
```

The message can contain structured JSON data. CloudWatch Logs can automatically discover fields in JSON messages for querying and analysis.

### Log Streams

A **Log Stream** is a sequence of log events from the same source.

Examples:
- An EC2 instance.
- A Lambda function execution environment.
- An individual container or application instance.

Multiple log streams can exist inside the same log group.

### Log Groups

A **Log Group** is a collection of log streams.

It is used to configure common settings for its log streams, including:

- **Retention:** How long logs are kept (1 day to 10 years, or never expire).
- **Access control:** IAM permissions determine who can access logs.
- **Encryption:** Logs are encrypted at rest by default using AWS-managed encryption keys; you can also use AWS KMS customer-managed keys.
- **Log class:** Determines the storage and analysis capabilities.
- **Deletion protection:** AWS does not provide a general log-group deletion-protection setting; use IAM policies and controls to prevent unauthorized deletion.

Important:
- Log groups and log streams are regional.
- A log group can contain multiple log streams.
- Retention is configured at the log-group level.
- Once a log group is created, its log class cannot be changed.

---

## 3. Sending Logs to CloudWatch Logs

### CloudWatch Agent

The **CloudWatch Agent** can be installed on:

- EC2 instances.
- On-premises Linux servers.
- On-premises Windows servers.

It collects:
- Application logs.
- System logs.
- Custom log files.
- System-level metrics (CPU, memory, disk, etc.).

Important distinction:

EC2 provides basic CPU metrics by default through CloudWatch, but memory and disk utilization generally require the CloudWatch Agent.

The agent can send logs to CloudWatch Logs and metrics to CloudWatch Metrics.

### AWS Service Integrations

Several AWS services can send logs to CloudWatch Logs directly or through configured integrations.

Examples:

| AWS Service | Logging capability |
|---|---|
| EC2 | Application and system logs via CloudWatch Agent |
| Lambda | Function execution logs |
| VPC | VPC Flow Logs |
| CloudTrail | API activity logs (when configured to deliver to CloudWatch Logs) |
| API Gateway | Access and execution logs |
| Route 53 | DNS query logs |
| ECS | Container logs |

---

## 4. Metric Filters

**Metric Filters** allow you to extract numerical metrics from incoming log events.

They are configured at the **Log Group level**.

Example use case:

You want to count the number of ERROR messages in application logs.

```text
Application Logs
       |
       v
CloudWatch Log Group
       |
       v
Metric Filter (ERROR)
       |
       v
CloudWatch Metric
       |
       v
CloudWatch Alarm
       |
       v
SNS Notification
```

Example filter pattern:

```text
ERROR
```

For JSON logs:

```text
{ $.level = "ERROR" }
```

The metric filter:
1. Examines incoming log events.
2. Identifies events matching the filter pattern.
3. Publishes a metric value to CloudWatch Metrics.

You can then create a CloudWatch Alarm based on that metric.

**Important exam points:**
- Metric filters work on incoming log events only.
- They do NOT process historical log events that were already stored before the filter was created.
- Metric filters are configured on log groups.
- They can extract numerical values from structured logs.
- You can use them to count errors, failed login attempts, HTTP 5XX responses, etc.

---

## 5. CloudWatch Logs Insights

**CloudWatch Logs Insights** is a query engine used to interactively search and analyze log data.

It allows you to:
- Search logs.
- Filter events.
- Extract fields.
- Aggregate results.
- Calculate statistics.
- Identify patterns and troubleshoot application issues.

Example query:

```sql
fields @timestamp, @message
| filter @message like /ERROR/
| sort @timestamp desc
| limit 20
```

Example: Count errors per hour.

```sql
filter @message like /ERROR/
| stats count(*) as error_count by bin(1h)
```

Important:
- Logs Insights queries stored log data.
- Unlike metric filters, it can analyze historical log events.
- It is useful for troubleshooting and analyzing large volumes of logs.
- Query costs can depend on the amount of data scanned.

---

## 6. CloudWatch Logs Classes

CloudWatch Logs offers two main log classes:

| Feature | Standard | Infrequent Access |
|---|---|---|
| General purpose | Yes | No, optimized for infrequent access |
| Logs Insights | Yes | Yes |
| Metric Filters | Yes | No |
| Subscription Filters | Yes | No |
| Data Protection | Yes | No |
| Live Tail | Yes | No |
| Cost | Higher feature availability | Lower ingestion and storage costs, with fewer features |

**Important:**
- Choose Standard for logs requiring full functionality.
- Choose Infrequent Access for logs that are mainly retained for occasional investigation.
- The log class is selected when creating the log group.
- You cannot change the log class after creating the log group.

---

## 7. Retention and Deletion

By default, CloudWatch Logs keeps log events indefinitely.

You can configure a retention policy at the log-group level.

Available retention periods range from:
- 1 day
- 3 days
- 5 days
- 7 days
- 14 days
- 30 days
- Up to 10 years

You can also select Never Expire.

When the retention period expires, CloudWatch Logs eventually deletes the expired events.

---

## 8. CloudWatch Logs vs CloudWatch Metrics

| CloudWatch Logs | CloudWatch Metrics |
|---|---|
| Stores log events | Stores numerical time-series data |
| Contains timestamps and messages | Contains metric values and timestamps |
| Used for troubleshooting | Used for monitoring and alarms |
| Analyzed using Logs Insights | Analyzed using metric statistics |
| Metric filters can generate metrics | Metrics can trigger alarms |

Example:

- CloudWatch Logs stores: `ERROR: Database connection failed`.
- A Metric Filter detects the ERROR message.
- CloudWatch Metrics records the number of errors.
- A CloudWatch Alarm triggers when the number of errors exceeds a threshold.

---

## 9. Important SAA-C03 Exam Tips

Remember these key points:

1. CloudWatch Logs is a **regional service**.
2. It can collect logs from AWS resources and on-premises servers.
3. Private connectivity is possible through AWS PrivateLink.
4. A Log Group contains multiple Log Streams.
5. A Log Stream contains multiple Log Events.
6. Each Log Event contains a timestamp and a message.
7. Retention is configured at the Log Group level.
8. CloudWatch Agent collects application/system logs and additional system metrics.
9. Metric Filters are configured at the Log Group level.
10. Metric Filters process incoming logs, not historical logs.
11. Metric Filters can generate CloudWatch Metrics.
12. CloudWatch Alarms can monitor metrics generated by Metric Filters.
13. CloudWatch Logs Insights is used to query and analyze historical log data.
14. Standard offers more features than Infrequent Access.
15. A Log Group's log class cannot be changed after creation.

### Common exam scenarios

| Scenario | AWS solution |
|---|---|
| Collect application logs from EC2 | CloudWatch Agent |
| Collect logs from on-premises servers | CloudWatch Agent |
| Analyze historical application logs | CloudWatch Logs Insights |
| Count ERROR messages in incoming logs | Metric Filter |
| Trigger an alarm when errors exceed a threshold | Metric Filter + CloudWatch Alarm |
| Send logs privately without internet access | CloudWatch Logs Interface VPC Endpoint (PrivateLink) |
| Keep logs for a specific period | Log Group Retention Policy |
| Reduce log storage costs for infrequently accessed logs | Infrequent Access log class |

