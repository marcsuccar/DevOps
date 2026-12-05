it is a service that helps large businesses to manage mutliple AWS Accounts wiht low management overhead
- Centralized Identity Management
- Centralized Billing Management
- Centralized Governance 

Management Account is the account that from you create the organization
every account that join the organization become a member account
there is only 1 management account
Organization Root : just a root container for the aws organization
Organization Unit (OU) can be created in the organization root

Consolidated billing : individual billing for member accounts will be removed and they will pass their billing to the management account
Also with certian AWS Services they get cheaper for more usage that you have

Also AWS Organization supprt service control policies SCP

also we can create new account within an organization directly

with organization you don't need to have IAM Users in each account, instead IAM Roles can be used to allow IAM Users to access other accounts
and there is also Identity center which can be used to manage identities across organizations
we can create an account to handle only logins
we can use also identity federations, because large enterprises have their own existing identity systems




