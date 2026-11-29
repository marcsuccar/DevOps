1| # Access Keys
2| 
3| AWS access keys are credentials used by applications and command-line tools to make programmatic requests to AWS. They are not used to sign in to the AWS Management Console.
4| 
5| ## Key Characteristics
6| 
7| - An access key consists of an **Access Key ID** and a **Secret Access Key**.
8| - The Access Key ID identifies the key, while the Secret Access Key is used to cryptographically sign requests.
9| - The secret key is shown only when the key is created, so it must be stored securely.
10| - Access keys should use the least required permissions and be rotated regularly.
11| - AWS recommends using IAM roles and temporary credentials instead of long-term access keys when possible.
12| - An IAM User can have 2 access keys.
13| - They don't change automatically or regularly.
14| - Access Keys can created, deleted, made inactive or made active.
15| 
16| <img width="1245" height="695" alt="image" src="https://github.com/user-attachments/assets/d10bc6f0-a171-475d-9c35-dae6439971ea" />
17| 
18| 