
# AWS VPC (Virtual Private Cloud)

## 1. What is a VPC?

**VPC (Virtual Private Cloud)** is a logically isolated virtual network within AWS.

- A VPC belongs to **one AWS account and one AWS Region**.
- A VPC is regional and can span multiple Availability Zones (AZs).
- A VPC is private and isolated by default. It cannot communicate with the internet or other networks unless connectivity is explicitly configured.
- You can create multiple VPCs within the same AWS Region.
- VPCs in the same Region cannot communicate with each other by default. Connectivity can be established using VPC Peering, Transit Gateway, or other networking solutions.

### Default VPC vs. Custom VPC

AWS automatically creates one **Default VPC per Region**.

- The Default VPC can be deleted and recreated.
- Its default IPv4 CIDR block is `172.31.0.0/16`.
- AWS automatically creates one subnet per Availability Zone in the Region.
- Default subnets are configured to automatically assign public IPv4 addresses to instances launched inside them.
- Custom VPCs are not created automatically and require manual configuration.

**Best practice:** Use custom VPCs for production workloads because they provide greater control over IP addressing, subnet architecture, routing, and network security.

---

## 2. CIDR (Classless Inter-Domain Routing)

CIDR is a method of allocating and representing IP address ranges.

It allows you to define the size of an IP address range using a prefix notation.

Example:

`10.0.0.0/16`

- `10.0.0.0` represents the network address.
- `/16` indicates that the first 16 bits identify the network.
- The remaining 16 bits are available for host addresses.

A VPC CIDR block defines the private IPv4 address range available within the VPC.

Example:

| CIDR Block | Total IPv4 Addresses |
|---|---:|
| `10.0.0.0/16` | 65,536 |
| `10.0.1.0/24` | 256 |
| `10.0.1.0/28` | 16 |

**Important:**
- A VPC can have multiple IPv4 CIDR blocks.
- A subnet belongs to exactly one VPC.
- A subnet uses a smaller, non-overlapping IP range from the VPC's CIDR blocks.
- AWS reserves 5 IPv4 addresses in every subnet, so they cannot be assigned to resources.
<img width="789" height="420" alt="image" src="https://github.com/user-attachments/assets/835dc6c5-d1d8-4c10-8679-4bc57a46b63c" />

---

## 3. VPCs, Availability Zones and Subnets

### VPC

A VPC is a regional resource.

It can span multiple Availability Zones within the same AWS Region.

### Availability Zone (AZ)

An Availability Zone is an isolated location within an AWS Region, consisting of one or more data centers.

Deploying resources across multiple AZs improves application availability and fault tolerance.

### Subnet

A subnet is a smaller IP address range within a VPC.

- A subnet belongs to exactly one Availability Zone.
- A subnet cannot span multiple AZs.
- A VPC can contain multiple subnets across different AZs.
- Each subnet must have a unique, non-overlapping CIDR block within its VPC.

### Public vs. Private Subnets

Subnets are not inherently public or private.

Their classification depends primarily on their route table configuration.

**Public subnet:**
- Has a route to an Internet Gateway (IGW).
- Resources can communicate with the internet if they also have appropriate public IP addressing and security rules.

**Private subnet:**
- Does not have a direct route to an Internet Gateway.
- Resources can access the internet through a NAT Gateway if one is configured and routing is properly set up.
- Commonly used for application servers, databases, and internal services.

**Important:** Assigning a public IPv4 address to an EC2 instance does not automatically make it reachable from the internet. The subnet must also have an appropriate route to an Internet Gateway, and security rules must allow the traffic.

---

## 4. The Three Main VPC Networking Controls

There are three important components to understand when configuring VPC networking:

| Component | Purpose |
|---|---|
| Subnets | Determine where resources are deployed. |
| Route Tables | Determine where network traffic is directed. |
| Security Groups | Control which inbound and outbound traffic is allowed for network interfaces. |

### Route Tables

A route table contains rules (routes) that determine where network traffic is directed.

Each route specifies:
- A destination CIDR block.
- A target (for example, an Internet Gateway, NAT Gateway, or another network resource).

Every subnet must be associated with a route table.

If a subnet is not explicitly associated with a custom route table, it uses the VPC's main route table.

Example:

| Destination | Target | Purpose |
|---|---|---|
| `10.0.0.0/16` | Local | Communication within the VPC. |
| `0.0.0.0/0` | Internet Gateway | Internet access for IPv4 traffic. |

### Security Groups (SG)

Security Groups act as virtual firewalls for AWS resources.

- They operate at the network interface (ENI) level.
- They control inbound and outbound traffic.
- They are **stateful**: when a connection is allowed, its response traffic is automatically allowed.
- They support allow rules only. You cannot explicitly define deny rules.
- Multiple Security Groups can be associated with a network interface.

Example:
- Allow inbound SSH traffic on port 22.
- Allow inbound HTTP traffic on port 80.
- Allow outbound HTTPS traffic on port 443.

### Network Access Control Lists (NACLs)

Network ACLs are optional subnet-level firewalls.

- They apply to traffic entering and leaving a subnet.
- They are **stateless**: inbound and outbound traffic must be explicitly allowed.
- They support both allow and deny rules.
- Rules are evaluated in numerical order, starting with the lowest rule number.
- The first matching rule determines whether traffic is allowed or denied.

---

## 5. Security Groups vs. Network ACLs

| Feature | Security Groups | Network ACLs |
|---|---|---|
| Level | Network interface (ENI) | Subnet |
| Stateful / Stateless | Stateful | Stateless |
| Allow rules | Yes | Yes |
| Deny rules | No | Yes |
| Rule evaluation | All applicable rules are evaluated together | Rules evaluated in numerical order |
| Return traffic | Automatically allowed | Must be explicitly allowed |
| Default behavior | Default SG allows inbound traffic from itself and all outbound traffic | Default NACL allows all inbound and outbound traffic |

**Remember:**

- Security Groups = Stateful, instance/network interface level, allow rules only.
- NACLs = Stateless, subnet level, allow and deny rules.

---

## 6. Default VPC vs. Custom VPC

| Feature | Default VPC | Custom VPC |
|---|---|---|
| Created by AWS | Yes, one per Region by default | No, manually created |
| CIDR Block | `172.31.0.0/16` by default | Customizable |
| Subnets | One default subnet per AZ | Must be created manually |
| Route Tables | Preconfigured | Must be configured |
| Internet Gateway | Automatically attached | Must be attached manually |
| Public IP Assignment | Default subnets automatically assign public IPv4 addresses | Disabled by default |
| Flexibility | Limited preconfigured architecture | Highly customizable |
| Use Case | Quick testing and simple deployments | Production and custom architectures |

**Note:** A Default VPC is not inherently less resilient than a Custom VPC. Both can span multiple Availability Zones. Resilience depends on how resources are deployed across those AZs.

---

## 7. Key Takeaways

- A VPC belongs to one AWS Region and one AWS account.
- A VPC can span multiple Availability Zones.
- A subnet belongs to exactly one Availability Zone.
- A VPC can contain multiple CIDR blocks.
- Subnets divide the VPC IP address space into smaller ranges.
- A public subnet has a route to an Internet Gateway.
- A private subnet does not have a direct route to an Internet Gateway.
- Route Tables control where network traffic goes.
- Security Groups control traffic at the network interface level.
- NACLs control traffic at the subnet level.
- Security Groups are stateful; NACLs are stateless.
- VPCs are isolated from other networks by default.
- Custom VPCs provide greater flexibility and control over network architecture.
