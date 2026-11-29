## Key Global Infrastructure Concepts:
- AWS Regions
- AWS Edge Locations
- AWS Availability Zones
- Resiliency Levels: Global, Regional, and Zone Resilience

AWS provides a global high-speed network that links regions and edge locations to offer various levels of resiliency and availability.

# Regions 
<img width="1259" height="698" alt="image" src="https://github.com/user-attachments/assets/8ccb686f-c252-4848-8b85-8ca9352e08ba" />

An AWS region is a defined geographic area that contains a full deployment of AWS services, including compute, storage, 
database, AI, analytics, and more. Each region operates independently and is fully isolated from other regions. 
AWS regions are distributed globally, allowing architects to design systems that can withstand failures at a global level. 
When interacting with AWS services, you're often working within a specific region, such as EC2 in Northern Virginia, 
which is distinct from EC2 in Sydney.
Regions are designed to be 100% isolated, which helps AWS ensure fault tolerance and high availability.



AWS Edge Locations are local distribution points. Useful for services such as Netflix so they can store data closer to 
customers for low latency (latency is how long data takes to transfer, bandwidth: how much data can be transferred per second) 
high speed transfers. 
A location closer to user, used by services such as Amazon CloudFront

# AWS Availability Zones (AZ)
## What is an Availability Zone?
An availability zone (AZ) is an isolated location within an AWS region. Each region typically has two or more 
availability zones (e.g., ap-southeast-2a, ap-southeast-2b, and ap-southeast-2c in the Sydney region). 
These zones are isolated from one another, with independent power, networking, and facilities.

### Availability Zones and Resiliency
Availability zones allow you to design systems that are resilient to localized failures. 
For example, you can distribute resources like EC2 instances across multiple availability zones. 
If one AZ experiences an issue (e.g., a power outage), the other AZs in the region can continue to operate without disruption.

### Misconception: Availability Zones are Data Centers
While some might think of AZs as individual data centers, they are often composed of multiple data centers or parts of data centers, 
all connected by high-speed, redundant networking.


1. Globally Resilient Services
These services operate across multiple regions, offering resilience at a global level. Data is replicated across regions, allowing the service to remain operational even if a region fails.
Examples:
IAM
Route 53

2. Regionally Resilient Services
Regionally resilient services operate within a single region, with their data replicated across multiple availability zones. If an AZ fails, the service remains operational within the region, but a full region failure would result in a service outage.
Examples:
RDS (Relational Database Service)

3. Zone Resilient Services
These services are confined to a single availability zone. If the AZ fails, the service will go down. Some hardware failures can be tolerated, but generally, AZ-resilient services are more vulnerable to outages.
Examples:
Services that aren’t replicated across AZs, such as a specific EC2 instance deployed in one AZ.


<img width="1364" height="542" alt="image" src="https://github.com/user-attachments/assets/3d6d6b92-abe2-4635-8e7f-8cda8ade29ce" />

