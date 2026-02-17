import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import { eq, and } from "drizzle-orm";
import * as schema from "../shared/schema";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const db = drizzle(pool, { schema });

const DEMO_COURSES = [
  {
    title: "Cloud Security",
    description:
      "Master cloud-native security patterns including IAM policies, encryption at rest and in transit, network segmentation, and compliance automation across AWS, GCP, and Azure.",
    category: "security",
    difficulty: "intermediate" as const,
    isPublished: true,
    metadata: { estimatedHours: 24, tags: ["cloud", "iam", "encryption", "compliance"] },
  },
  {
    title: "Applied AI",
    description:
      "Build production-ready AI systems: prompt engineering, RAG pipelines, fine-tuning open-source models, evaluation frameworks, and deploying inference APIs at scale.",
    category: "ai",
    difficulty: "advanced" as const,
    isPublished: true,
    metadata: { estimatedHours: 32, tags: ["llm", "rag", "fine-tuning", "mlops"] },
  },
  {
    title: "Rust Mastery",
    description:
      "Go from Rust fundamentals to advanced ownership patterns, async runtimes, FFI interop, and building high-performance web services with Axum and Tokio.",
    category: "programming",
    difficulty: "advanced" as const,
    isPublished: true,
    metadata: { estimatedHours: 40, tags: ["rust", "async", "axum", "systems"] },
  },
  {
    title: "Frontend Patterns",
    description:
      "Modern frontend architecture: component composition, state machines, server components, micro-frontends, design system tokens, and accessibility-first development.",
    category: "frontend",
    difficulty: "intermediate" as const,
    isPublished: true,
    metadata: { estimatedHours: 20, tags: ["react", "typescript", "a11y", "design-systems"] },
  },
];

const LESSONS_BY_COURSE: Record<string, Array<{ title: string; type: string; content: string; position: number }>> = {
  "Cloud Security": [
    {
      title: "IAM Fundamentals",
      type: "text",
      position: 1,
      content: `# Identity and Access Management (IAM)

IAM is the foundation of cloud security. It controls **who** can do **what** on **which** resources.

## Core Concepts

**Principals** are entities that can make requests: users, service accounts, and federated identities. Every API call in the cloud is made by a principal.

**Policies** are JSON documents that define permissions. A policy attaches to a principal or resource and specifies allowed or denied actions.

**Roles** group permissions together. Instead of assigning individual permissions, you assign roles. For example, a "Storage Reader" role bundles all read-related storage permissions.

## The Principle of Least Privilege

Always grant the minimum permissions needed. This is the single most important rule in IAM:

- Avoid wildcard permissions like \`"Action": "*"\`
- Use conditions to narrow scope (e.g., restrict by IP range or time)
- Prefer resource-level permissions over account-wide access
- Regularly audit and remove unused permissions

## AWS IAM Policy Example

\`\`\`json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::my-app-data",
        "arn:aws:s3:::my-app-data/*"
      ],
      "Condition": {
        "IpAddress": {
          "aws:SourceIp": "203.0.113.0/24"
        }
      }
    }
  ]
}
\`\`\`

This policy grants read-only access to a specific S3 bucket, but only from a trusted IP range.

## Key Takeaways

1. Every cloud action is an authenticated API call
2. Policies define the boundaries of what's allowed
3. Least privilege is not optional — it's essential
4. Audit permissions regularly with tools like IAM Access Analyzer`,
    },
    {
      title: "Encryption Strategies",
      type: "text",
      position: 2,
      content: `# Encryption: At Rest and In Transit

Encryption transforms readable data into ciphertext that can only be decoded with the correct key. In cloud environments, you must protect data in two states: **at rest** (stored) and **in transit** (moving between services).

## Encryption at Rest

Data stored in databases, object storage, or file systems should always be encrypted. Cloud providers offer two main approaches:

**Server-Side Encryption (SSE):** The cloud provider manages encryption transparently. Your data is encrypted before it's written to disk and decrypted when you read it.

**Client-Side Encryption (CSE):** You encrypt data before sending it to the cloud. The provider never sees your plaintext data. This is stronger but more complex to manage.

### Key Management

Keys are the secret to your encryption. Managing them well is critical:

\`\`\`
Cloud KMS Hierarchy:
  Root Key (HSM-protected, never leaves the service)
    └── Data Encryption Key (DEK)
         └── Encrypts your actual data
\`\`\`

- **Envelope encryption**: A master key encrypts the DEK, and the DEK encrypts the data
- **Key rotation**: Regularly generate new keys (e.g., every 90 days)
- **Access control**: Restrict who can use or manage keys via IAM policies

## Encryption in Transit

All network communication should use TLS 1.2 or higher:

- **HTTPS everywhere**: No exceptions for internal services
- **Mutual TLS (mTLS)**: Both client and server present certificates, common in service meshes
- **Certificate pinning**: Prevents man-in-the-middle attacks by validating specific certificates

## Practical Example: S3 Bucket Encryption

\`\`\`bash
# Enable default encryption on an S3 bucket
aws s3api put-bucket-encryption \\
  --bucket my-secure-bucket \\
  --server-side-encryption-configuration '{
    "Rules": [{
      "ApplyServerSideEncryptionByDefault": {
        "SSEAlgorithm": "aws:kms",
        "KMSMasterKeyID": "arn:aws:kms:us-east-1:123456:key/my-key-id"
      },
      "BucketKeyEnabled": true
    }]
  }'
\`\`\`

## Summary

- Encrypt everything, everywhere — no exceptions
- Use managed key services (AWS KMS, GCP Cloud KMS, Azure Key Vault)
- Rotate keys on a schedule
- Enforce TLS 1.2+ for all network traffic`,
    },
    {
      title: "Network Segmentation Lab",
      type: "coding",
      position: 3,
      content: `# Lab: Network Segmentation with VPCs

In this lab, you'll design a network architecture that isolates workloads using Virtual Private Clouds (VPCs), subnets, and security groups.

## Objective

Create a three-tier network architecture:
1. **Public subnet** — Load balancers and bastion hosts
2. **Private subnet** — Application servers
3. **Data subnet** — Databases (no internet access)

## Architecture Diagram

\`\`\`
Internet
   │
   ▼
┌─────────────────────────┐
│  Public Subnet (10.0.1.0/24)  │
│  - ALB (port 443)             │
│  - NAT Gateway                │
└──────────┬──────────────┘
           │
┌──────────▼──────────────┐
│  Private Subnet (10.0.2.0/24) │
│  - App Servers (port 8080)    │
│  - Outbound via NAT           │
└──────────┬──────────────┘
           │
┌──────────▼──────────────┐
│  Data Subnet (10.0.3.0/24)    │
│  - PostgreSQL (port 5432)     │
│  - No internet access         │
└─────────────────────────┘
\`\`\`

## Exercise: Write the Security Group Rules

Define security group rules for each tier using this format:

\`\`\`python
security_groups = {
    "alb-sg": {
        "inbound": [
            {"port": 443, "protocol": "tcp", "source": "0.0.0.0/0"},
        ],
        "outbound": [
            {"port": 8080, "protocol": "tcp", "destination": "app-sg"},
        ],
    },
    "app-sg": {
        "inbound": [
            # TODO: Allow traffic only from the ALB
            {"port": 8080, "protocol": "tcp", "source": "alb-sg"},
        ],
        "outbound": [
            # TODO: Allow traffic only to the database
            {"port": 5432, "protocol": "tcp", "destination": "db-sg"},
            # Allow outbound HTTPS for package updates
            {"port": 443, "protocol": "tcp", "destination": "0.0.0.0/0"},
        ],
    },
    "db-sg": {
        "inbound": [
            # TODO: Allow traffic only from app servers
            {"port": 5432, "protocol": "tcp", "source": "app-sg"},
        ],
        "outbound": [],  # No outbound needed
    },
}
\`\`\`

## Validation Criteria

Your solution should satisfy these constraints:
- The database is never directly accessible from the internet
- App servers can reach the database but not vice versa
- Only the ALB accepts public traffic on port 443
- All east-west traffic is explicitly allowed (no implicit "allow all")`,
    },
    {
      title: "Compliance Automation",
      type: "text",
      position: 4,
      content: `# Automating Compliance in the Cloud

Manual compliance checks don't scale. Modern cloud teams use policy-as-code to enforce security standards automatically.

## Why Automate Compliance?

Cloud environments change constantly — new resources are provisioned, configurations are updated, and services are deployed multiple times per day. Manual auditing can't keep pace.

**Policy-as-code** lets you define compliance rules as executable code that runs continuously, catching violations in real time.

## Common Compliance Frameworks

| Framework | Focus | Industries |
|-----------|-------|------------|
| SOC 2     | Security, availability, confidentiality | SaaS, technology |
| HIPAA     | Protected health information | Healthcare |
| PCI DSS   | Payment card data | Retail, finance |
| GDPR      | Personal data protection | Any company with EU users |
| FedRAMP   | Government cloud security | Government contractors |

## Tools for Policy-as-Code

### Open Policy Agent (OPA)

OPA uses a declarative language called Rego to write policies:

\`\`\`rego
# Deny public S3 buckets
deny[msg] {
  input.resource_type == "aws_s3_bucket"
  input.config.acl == "public-read"
  msg := sprintf("S3 bucket '%s' must not be publicly readable", [input.name])
}

# Require encryption on all EBS volumes
deny[msg] {
  input.resource_type == "aws_ebs_volume"
  not input.config.encrypted
  msg := sprintf("EBS volume '%s' must be encrypted", [input.name])
}
\`\`\`

### AWS Config Rules

AWS Config continuously evaluates resource configurations against your rules:

\`\`\`yaml
# Example: Ensure all RDS instances have encryption enabled
ConfigRule:
  Name: rds-storage-encrypted
  Source:
    Owner: AWS
    SourceIdentifier: RDS_STORAGE_ENCRYPTED
  Scope:
    ComplianceResourceTypes:
      - "AWS::RDS::DBInstance"
\`\`\`

## Building a Compliance Pipeline

\`\`\`
Code Change → Terraform Plan → OPA Check → Deploy → AWS Config Audit
    │              │               │           │            │
    └── PR Review  └── Preview     └── Block   └── Monitor  └── Alert
                      changes       violations   runtime      on drift
\`\`\`

## Key Takeaways

1. Automate compliance — manual audits can't keep up with cloud velocity
2. Shift left: catch violations before deployment, not after
3. Use guardrails (preventive controls) over detective controls where possible
4. Continuously monitor for configuration drift`,
    },
    {
      title: "Security Quiz",
      type: "quiz",
      position: 5,
      content: `# Cloud Security Knowledge Check

Test your understanding of the key security concepts covered in this course.

---

**Question 1: Least Privilege**

A developer needs to read files from an S3 bucket called "app-logs" for debugging. Which IAM policy follows least privilege?

A) Grant \`s3:*\` on all S3 buckets
B) Grant \`s3:GetObject\` and \`s3:ListBucket\` on \`arn:aws:s3:::app-logs\` and \`arn:aws:s3:::app-logs/*\`
C) Grant the \`AdministratorAccess\` managed policy
D) Grant \`s3:GetObject\` on \`arn:aws:s3:::*\`

**Correct answer: B** — It grants only the specific actions needed on the specific resource.

---

**Question 2: Encryption**

What is envelope encryption?

A) Encrypting data twice with the same key
B) Using a master key to encrypt a data encryption key (DEK), which in turn encrypts the data
C) Wrapping data in a digital envelope for email transmission
D) Encrypting only the metadata of a file

**Correct answer: B** — Envelope encryption separates key management from data encryption for better security and performance.

---

**Question 3: Network Segmentation**

In a three-tier VPC architecture, which statement is true?

A) Database subnets should have a direct internet gateway
B) Application servers should be in public subnets for performance
C) Only the load balancer subnet should accept inbound internet traffic
D) Security groups should use "allow all" rules for simplicity

**Correct answer: C** — Public-facing resources belong in public subnets; everything else stays private.

---

**Question 4: Compliance**

What does "shift left" mean in the context of security compliance?

A) Moving servers to a different availability zone
B) Catching security violations earlier in the development process, before deployment
C) Reducing the number of security tools in production
D) Delegating compliance checks to external auditors

**Correct answer: B** — Shift left means integrating security checks into CI/CD pipelines so issues are caught during development, not after deployment.`,
    },
  ],

  "Applied AI": [
    {
      title: "Prompt Engineering 101",
      type: "text",
      position: 1,
      content: `# Prompt Engineering Fundamentals

Prompt engineering is the art of communicating with large language models (LLMs) effectively. A well-crafted prompt can be the difference between a useless response and a production-quality output.

## The Anatomy of a Good Prompt

Every effective prompt has four components:

1. **Context** — Background information the model needs
2. **Instruction** — What you want the model to do
3. **Input data** — The specific content to process
4. **Output format** — How you want the response structured

## Example: Bad vs Good Prompts

**Bad prompt:**
\`\`\`
Summarize this article.
\`\`\`

**Good prompt:**
\`\`\`
You are a technical writer who creates concise summaries for a developer newsletter.

Summarize the following article in exactly 3 bullet points. Each bullet should
be one sentence and focus on actionable takeaways for backend engineers.

Article: [paste article here]

Format your response as a markdown bulleted list.
\`\`\`

## Key Techniques

### Few-Shot Prompting

Provide examples of the desired input/output pattern:

\`\`\`
Convert these natural language queries to SQL.

Example 1:
Input: "How many users signed up last week?"
Output: SELECT COUNT(*) FROM users WHERE created_at >= NOW() - INTERVAL '7 days';

Example 2:
Input: "What's the most popular product?"
Output: SELECT product_name, COUNT(*) as order_count FROM orders GROUP BY product_name ORDER BY order_count DESC LIMIT 1;

Now convert:
Input: "Which customers have spent more than $1000?"
\`\`\`

### Chain of Thought (CoT)

Ask the model to reason step by step:

\`\`\`
Solve this problem step by step:

A server handles 1000 requests/second. Each request takes 50ms.
The server has 4 CPU cores. Is this server overloaded?

Think through each step before giving your final answer.
\`\`\`

### System Prompts

Set the model's persona and behavior rules:

\`\`\`
System: You are a senior code reviewer. You focus on:
1. Security vulnerabilities
2. Performance bottlenecks
3. Error handling gaps

You never suggest cosmetic changes. You always explain WHY
something is a problem, not just WHAT to change.
\`\`\`

## Common Pitfalls

- **Ambiguity**: "Make it better" — better how?
- **No constraints**: Without length/format limits, responses ramble
- **Ignoring temperature**: Use temperature=0 for deterministic tasks, 0.7+ for creative work
- **Prompt injection**: Always sanitize user input that will be embedded in prompts`,
    },
    {
      title: "Building a RAG Pipeline",
      type: "coding",
      position: 2,
      content: `# Building a Retrieval-Augmented Generation (RAG) Pipeline

RAG combines the knowledge stored in your documents with the reasoning power of LLMs. Instead of relying solely on the model's training data, RAG retrieves relevant context from your own data before generating a response.

## How RAG Works

\`\`\`
User Query
    │
    ▼
┌──────────────┐     ┌──────────────┐
│  Embed Query │────▶│ Vector Search │
└──────────────┘     │  (Top-K docs) │
                     └──────┬───────┘
                            │
                     ┌──────▼───────┐
                     │ Build Prompt  │
                     │ (query + docs)│
                     └──────┬───────┘
                            │
                     ┌──────▼───────┐
                     │  LLM Generate │
                     │   Response    │
                     └──────────────┘
\`\`\`

## Step 1: Document Ingestion

Split documents into chunks and create embeddings:

\`\`\`python
from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain.embeddings import OpenAIEmbeddings
import chromadb

# Split documents into overlapping chunks
splitter = RecursiveCharacterTextSplitter(
    chunk_size=500,      # Characters per chunk
    chunk_overlap=50,    # Overlap between chunks for context continuity
    separators=["\\n\\n", "\\n", ". ", " "]
)

chunks = splitter.split_documents(documents)

# Create vector store
client = chromadb.Client()
collection = client.create_collection("my_docs")

# Embed and store each chunk
embeddings = OpenAIEmbeddings()
for i, chunk in enumerate(chunks):
    embedding = embeddings.embed_query(chunk.page_content)
    collection.add(
        documents=[chunk.page_content],
        embeddings=[embedding],
        ids=[f"chunk_{i}"],
        metadatas=[{"source": chunk.metadata.get("source", "")}]
    )
\`\`\`

## Step 2: Retrieval

Find the most relevant chunks for a user query:

\`\`\`python
def retrieve(query: str, k: int = 5):
    query_embedding = embeddings.embed_query(query)
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=k
    )
    return results["documents"][0]
\`\`\`

## Step 3: Generation

Combine retrieved context with the user's question:

\`\`\`python
def generate_answer(query: str):
    relevant_docs = retrieve(query)
    context = "\\n---\\n".join(relevant_docs)

    prompt = f"""Answer the question based on the provided context.
If the context doesn't contain enough information, say so.

Context:
{context}

Question: {query}

Answer:"""

    response = openai.chat.completions.create(
        model="gpt-4",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2
    )
    return response.choices[0].message.content
\`\`\`

## Exercise

Modify the pipeline above to:
1. Add a relevance score threshold — only include chunks with similarity > 0.75
2. Include source citations in the generated answer
3. Handle the case where no relevant documents are found`,
    },
    {
      title: "Fine-Tuning Open Source Models",
      type: "text",
      position: 3,
      content: `# Fine-Tuning Open Source LLMs

Fine-tuning adapts a pre-trained model to your specific domain or task. It's the difference between a general-purpose assistant and one that speaks your company's language.

## When to Fine-Tune vs. Use RAG

| Approach | Best For | Trade-offs |
|----------|----------|------------|
| Prompting | Simple tasks, quick iteration | Limited by context window |
| RAG | Knowledge-heavy tasks, dynamic data | Retrieval quality matters |
| Fine-tuning | Style/format consistency, domain expertise | Requires data, compute, and maintenance |

**Rule of thumb**: Start with prompting, add RAG for knowledge, fine-tune for behavior.

## Preparing Training Data

Fine-tuning data should be high-quality examples of the behavior you want:

\`\`\`jsonl
{"messages": [
  {"role": "system", "content": "You are a medical coding assistant."},
  {"role": "user", "content": "Patient presents with acute bronchitis"},
  {"role": "assistant", "content": "ICD-10: J20.9 - Acute bronchitis, unspecified"}
]}
{"messages": [
  {"role": "system", "content": "You are a medical coding assistant."},
  {"role": "user", "content": "Type 2 diabetes with diabetic nephropathy"},
  {"role": "assistant", "content": "ICD-10: E11.21 - Type 2 diabetes mellitus with diabetic nephropathy"}
]}
\`\`\`

### Data Quality Checklist

- Minimum 50-100 high-quality examples (more is better)
- Consistent format across all examples
- Cover edge cases, not just common scenarios
- Remove contradictions and duplicates
- Have domain experts validate the data

## LoRA: Efficient Fine-Tuning

Low-Rank Adaptation (LoRA) freezes the base model and trains small adapter layers, reducing GPU requirements dramatically:

\`\`\`python
from peft import LoraConfig, get_peft_model

lora_config = LoraConfig(
    r=16,                # Rank — higher = more capacity, more VRAM
    lora_alpha=32,       # Scaling factor
    target_modules=["q_proj", "v_proj"],  # Which layers to adapt
    lora_dropout=0.05,
    task_type="CAUSAL_LM"
)

model = get_peft_model(base_model, lora_config)
# Only 0.1-1% of parameters are trainable now
print(f"Trainable parameters: {model.print_trainable_parameters()}")
\`\`\`

## Evaluation After Fine-Tuning

Always measure the model's performance on a held-out test set:

- **Accuracy/F1**: For classification tasks
- **BLEU/ROUGE**: For text generation
- **Human evaluation**: The gold standard for quality
- **A/B testing**: Compare fine-tuned vs. base model in production`,
    },
    {
      title: "Model Evaluation Frameworks",
      type: "coding",
      position: 4,
      content: `# Building an LLM Evaluation Framework

You can't improve what you can't measure. A robust evaluation framework is essential for shipping AI features with confidence.

## The Evaluation Stack

\`\`\`
┌─────────────────────────────┐
│  Human Evaluation (sample)  │  ← Most accurate, least scalable
├─────────────────────────────┤
│  LLM-as-Judge               │  ← Automated quality scoring
├─────────────────────────────┤
│  Metrics (BLEU, ROUGE, F1)  │  ← Fast, automated baselines
├─────────────────────────────┤
│  Unit Tests (assertions)    │  ← Deterministic safety checks
└─────────────────────────────┘
\`\`\`

## Building Eval Test Cases

Create structured test cases with expected behaviors:

\`\`\`python
eval_cases = [
    {
        "input": "What is the refund policy?",
        "expected_topics": ["30-day window", "original payment method", "receipt required"],
        "expected_tone": "professional",
        "must_not_contain": ["I'm not sure", "I don't know"],
    },
    {
        "input": "How do I cancel my subscription?",
        "expected_topics": ["account settings", "billing section", "confirmation email"],
        "expected_tone": "helpful",
        "must_not_contain": ["call us", "send an email"],
    },
]
\`\`\`

## LLM-as-Judge Pattern

Use a second LLM to evaluate the first LLM's outputs:

\`\`\`python
def judge_response(question: str, response: str, criteria: dict) -> dict:
    judge_prompt = f"""Rate the following AI response on a scale of 1-5 for each criterion.

Question: {question}
Response: {response}

Criteria:
- Accuracy: Does the response contain correct information?
- Completeness: Are all relevant points covered?
- Tone: Is the response professional and helpful?
- Conciseness: Is the response appropriately brief?

Return your evaluation as JSON:
{{"accuracy": <1-5>, "completeness": <1-5>, "tone": <1-5>, "conciseness": <1-5>, "reasoning": "<brief explanation>"}}
"""
    result = openai.chat.completions.create(
        model="gpt-4",
        messages=[{"role": "user", "content": judge_prompt}],
        temperature=0,
        response_format={"type": "json_object"}
    )
    return json.loads(result.choices[0].message.content)
\`\`\`

## Exercise

Build an evaluation pipeline that:
1. Runs your model on 20+ test cases
2. Uses an LLM judge to score each response
3. Computes aggregate metrics (mean accuracy, completeness, etc.)
4. Flags responses below a quality threshold for human review
5. Outputs a summary report as a markdown table`,
    },
    {
      title: "Deploying Inference APIs",
      type: "text",
      position: 5,
      content: `# Deploying LLM Inference at Scale

Taking a model from notebook to production requires careful attention to latency, throughput, cost, and reliability.

## Deployment Architecture

\`\`\`
Client Request
      │
      ▼
┌──────────┐    ┌────────────┐    ┌─────────────┐
│  API GW  │───▶│  Queue     │───▶│  GPU Worker  │
│  (Auth,  │    │  (Redis/   │    │  (vLLM /     │
│   Rate   │    │   SQS)     │    │   TGI)       │
│   Limit) │    └────────────┘    └─────────────┘
└──────────┘           │
                       ▼
              ┌────────────┐
              │   Cache    │
              │  (Redis)   │
              └────────────┘
\`\`\`

## Key Decisions

### Serving Framework

| Framework | Strengths | Use Case |
|-----------|-----------|----------|
| vLLM      | PagedAttention, high throughput | Production serving |
| TGI       | HuggingFace native, streaming | Quick deployment |
| Triton    | Multi-model, GPU scheduling | Enterprise scale |
| Ollama    | Simple local setup | Development / edge |

### Optimization Techniques

**Quantization** reduces model precision to lower memory and increase speed:

\`\`\`python
# Load a model in 4-bit precision (GPTQ quantization)
from transformers import AutoModelForCausalLM

model = AutoModelForCausalLM.from_pretrained(
    "TheBloke/Llama-2-13B-GPTQ",
    device_map="auto",
    quantization_config={"bits": 4}
)
# 13B model: 26GB (FP16) → ~7GB (4-bit) with minimal quality loss
\`\`\`

**Batching** groups multiple requests together for GPU efficiency:

- **Static batching**: Wait for N requests, process together
- **Continuous batching**: New requests join an in-flight batch (vLLM uses this)

**KV Cache**: Store computed attention values to avoid recomputation during token generation.

## Monitoring in Production

Track these metrics for every inference endpoint:

- **Latency**: P50, P95, P99 response times
- **Throughput**: Tokens per second (TPS)
- **Error rate**: Failed requests / total requests
- **GPU utilization**: Aim for 70-85%
- **Queue depth**: Indicates if you need to scale out
- **Cost per request**: GPU-hours / total requests

## Summary

1. Choose a serving framework based on your scale needs
2. Quantize models to reduce cost without sacrificing quality
3. Use continuous batching for maximum GPU utilization
4. Monitor latency, throughput, and cost from day one
5. Plan for autoscaling — GPU instances take minutes to start`,
    },
    {
      title: "AI Systems Quiz",
      type: "quiz",
      position: 6,
      content: `# Applied AI Knowledge Check

Test your understanding of production AI systems.

---

**Question 1: RAG Architecture**

In a RAG pipeline, what is the purpose of the retrieval step?

A) To train the model on new data
B) To find relevant documents from your knowledge base that help answer the user's question
C) To cache previous model responses for faster serving
D) To validate the model's output against a database

**Correct answer: B** — RAG retrieves relevant context from your documents so the LLM can generate informed answers rather than relying only on its training data.

---

**Question 2: Fine-Tuning**

When should you choose fine-tuning over RAG?

A) When you need the model to access frequently changing data
B) When you need consistent output style, format, or domain-specific behavior
C) When you want to avoid any GPU usage
D) When you have fewer than 5 training examples

**Correct answer: B** — Fine-tuning excels at teaching the model consistent behavior patterns, while RAG is better for dynamic knowledge retrieval.

---

**Question 3: Evaluation**

What is the "LLM-as-Judge" pattern?

A) Using a language model to evaluate and score another model's outputs
B) A legal AI system that makes judgments
C) A technique for training models to be more accurate
D) Using model confidence scores as the primary quality metric

**Correct answer: A** — LLM-as-Judge uses a capable model (like GPT-4) to systematically evaluate the quality of another model's responses.

---

**Question 4: Inference Optimization**

What does quantization do to a model?

A) Makes the model larger for better accuracy
B) Reduces numerical precision of model weights to lower memory usage and increase speed
C) Splits the model across multiple servers
D) Compresses the training data

**Correct answer: B** — Quantization trades a small amount of precision for significantly lower memory usage and faster inference (e.g., FP16 → INT4).

---

**Question 5: Prompt Engineering**

Why is Chain of Thought (CoT) prompting effective?

A) It makes the model respond faster
B) It forces the model to show intermediate reasoning steps, reducing errors on complex tasks
C) It encrypts the prompt for security
D) It allows the model to access external databases

**Correct answer: B** — CoT prompting improves accuracy on reasoning tasks by making the model "think out loud" through intermediate steps.`,
    },
  ],

  "Rust Mastery": [
    {
      title: "Ownership & Borrowing",
      type: "text",
      position: 1,
      content: `# Ownership and Borrowing in Rust

Rust's ownership system is its most distinctive feature. It guarantees memory safety at compile time — no garbage collector needed, no null pointer exceptions, no data races.

## The Three Rules of Ownership

1. **Each value has exactly one owner**
2. **When the owner goes out of scope, the value is dropped (freed)**
3. **Ownership can be transferred (moved), but not duplicated (unless the type implements Clone)**

\`\`\`rust
fn main() {
    let s1 = String::from("hello");  // s1 owns the String
    let s2 = s1;                     // Ownership MOVES to s2
    // println!("{}", s1);           // ERROR: s1 is no longer valid
    println!("{}", s2);              // Works fine
}
\`\`\`

## Borrowing: References Without Ownership

Instead of transferring ownership, you can *borrow* a value with references:

\`\`\`rust
fn calculate_length(s: &String) -> usize {
    s.len()  // We can read s, but we don't own it
}  // s goes out of scope, but since it doesn't own the String, nothing happens

fn main() {
    let s = String::from("hello");
    let len = calculate_length(&s);  // Pass a reference
    println!("'{}' has length {}", s, len);  // s is still valid!
}
\`\`\`

## Mutable References

You can have **one mutable reference** OR **many immutable references**, but never both:

\`\`\`rust
fn main() {
    let mut s = String::from("hello");

    let r1 = &s;     // OK: immutable borrow
    let r2 = &s;     // OK: multiple immutable borrows
    println!("{} {}", r1, r2);
    // r1 and r2 are no longer used after this point

    let r3 = &mut s; // OK: mutable borrow (no immutable borrows active)
    r3.push_str(", world");
    println!("{}", r3);
}
\`\`\`

## Lifetimes: How Long References Live

Lifetimes tell the compiler how long a reference is valid:

\`\`\`rust
// This function returns a reference that lives as long as BOTH inputs
fn longest<'a>(x: &'a str, y: &'a str) -> &'a str {
    if x.len() > y.len() { x } else { y }
}
\`\`\`

## Key Takeaways

- Ownership prevents memory leaks — values are freed automatically
- Borrowing prevents use-after-free — the compiler checks all references
- The borrow checker prevents data races — at compile time, not runtime
- These guarantees have zero runtime cost`,
    },
    {
      title: "Error Handling Patterns",
      type: "text",
      position: 2,
      content: `# Error Handling in Rust

Rust doesn't have exceptions. Instead, it uses \`Result<T, E>\` and \`Option<T>\` — types that force you to handle errors explicitly.

## Result and Option

\`\`\`rust
// Result: operation that can fail
fn parse_number(input: &str) -> Result<i32, String> {
    input.parse::<i32>()
        .map_err(|e| format!("Failed to parse '{}': {}", input, e))
}

// Option: value that might be absent
fn find_user(id: u64) -> Option<User> {
    users.iter().find(|u| u.id == id).cloned()
}
\`\`\`

## The ? Operator: Propagating Errors

The \`?\` operator is Rust's way of saying "if this fails, return the error to the caller":

\`\`\`rust
fn read_config(path: &str) -> Result<Config, Box<dyn std::error::Error>> {
    let content = std::fs::read_to_string(path)?;  // Returns error if file not found
    let config: Config = serde_json::from_str(&content)?;  // Returns error if invalid JSON
    Ok(config)
}
\`\`\`

## Custom Error Types with thiserror

\`\`\`rust
use thiserror::Error;

#[derive(Error, Debug)]
enum AppError {
    #[error("Database error: {0}")]
    Database(#[from] sqlx::Error),

    #[error("User '{0}' not found")]
    UserNotFound(String),

    #[error("Validation failed: {0}")]
    Validation(String),

    #[error("Unauthorized: {0}")]
    Unauthorized(String),
}

// Usage in handlers
async fn get_user(id: &str) -> Result<User, AppError> {
    let user = db.fetch_user(id)
        .await?  // sqlx::Error auto-converts to AppError::Database
        .ok_or_else(|| AppError::UserNotFound(id.to_string()))?;
    Ok(user)
}
\`\`\`

## Converting Between Error Types

Use \`anyhow\` for applications (flexible error handling) and \`thiserror\` for libraries (typed errors):

\`\`\`rust
// anyhow: For application code — any error type, with context
use anyhow::{Context, Result};

fn process_order(order_id: &str) -> Result<()> {
    let order = fetch_order(order_id)
        .context("Failed to fetch order from database")?;

    validate_inventory(&order)
        .context("Inventory check failed")?;

    charge_payment(&order)
        .with_context(|| format!("Payment failed for order {}", order_id))?;

    Ok(())
}
\`\`\`

## Summary

- Use \`Result<T, E>\` for operations that can fail
- Use \`Option<T>\` for values that might be absent
- The \`?\` operator propagates errors cleanly
- \`thiserror\` for library error types, \`anyhow\` for applications
- Always add context to errors — future-you will thank you`,
    },
    {
      title: "Async with Tokio",
      type: "coding",
      position: 3,
      content: `# Async Rust with Tokio

Tokio is the most popular async runtime for Rust. It powers high-performance servers that handle thousands of concurrent connections with minimal memory overhead.

## How Async Rust Works

In synchronous code, a thread blocks while waiting for I/O. In async code, the runtime can do other work while waiting:

\`\`\`rust
// Synchronous: thread blocked during network call
let response = reqwest::blocking::get(url)?;

// Asynchronous: task yields, runtime does other work
let response = reqwest::get(url).await?;
\`\`\`

## Setting Up Tokio

\`\`\`rust
use tokio;

#[tokio::main]
async fn main() {
    // This macro sets up the Tokio runtime
    // By default, it creates a multi-threaded runtime
    // with one thread per CPU core
    println!("Running on Tokio!");
}
\`\`\`

## Spawning Concurrent Tasks

\`\`\`rust
use tokio::time::{sleep, Duration};

async fn fetch_data(source: &str) -> String {
    sleep(Duration::from_secs(1)).await;  // Simulate network delay
    format!("Data from {}", source)
}

#[tokio::main]
async fn main() {
    // Run three fetches concurrently — total time ~1 second, not 3
    let (a, b, c) = tokio::join!(
        fetch_data("database"),
        fetch_data("cache"),
        fetch_data("api"),
    );
    println!("{}, {}, {}", a, b, c);
}
\`\`\`

## Channels for Task Communication

\`\`\`rust
use tokio::sync::mpsc;

#[tokio::main]
async fn main() {
    let (tx, mut rx) = mpsc::channel::<String>(32);  // Buffer size 32

    // Producer task
    let producer = tokio::spawn(async move {
        for i in 0..5 {
            tx.send(format!("Message {}", i)).await.unwrap();
            tokio::time::sleep(Duration::from_millis(100)).await;
        }
    });

    // Consumer task
    let consumer = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            println!("Received: {}", msg);
        }
    });

    let _ = tokio::join!(producer, consumer);
}
\`\`\`

## Exercise

Build an async web scraper that:
1. Takes a list of 5 URLs
2. Fetches them all concurrently using \`tokio::join!\` or \`futures::future::join_all\`
3. Measures the total elapsed time
4. Prints each URL's response size and the total time taken
5. Compare the time against sequential fetching`,
    },
    {
      title: "Building an Axum API",
      type: "coding",
      position: 4,
      content: `# Building a REST API with Axum

Axum is a web framework built on top of Tokio and Tower. It uses Rust's type system for routing, extraction, and middleware — catching errors at compile time.

## Hello World with Axum

\`\`\`rust
use axum::{routing::get, Router};

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/", get(|| async { "Hello, World!" }))
        .route("/health", get(health_check));

    let listener = tokio::net::TcpListener::bind("0.0.0.0:3000").await.unwrap();
    axum::serve(listener, app).await.unwrap();
}

async fn health_check() -> &'static str {
    "OK"
}
\`\`\`

## Extractors: Type-Safe Request Parsing

Axum uses extractors to parse request data. If parsing fails, Axum returns an error automatically:

\`\`\`rust
use axum::{extract::{Path, Query, State, Json}, http::StatusCode};
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
struct Pagination {
    page: Option<u32>,
    limit: Option<u32>,
}

#[derive(Serialize)]
struct User {
    id: u64,
    name: String,
    email: String,
}

// Path parameters
async fn get_user(Path(id): Path<u64>) -> Json<User> {
    Json(User {
        id,
        name: "Alice".into(),
        email: "alice@example.com".into(),
    })
}

// Query parameters
async fn list_users(Query(params): Query<Pagination>) -> Json<Vec<User>> {
    let page = params.page.unwrap_or(1);
    let limit = params.limit.unwrap_or(20);
    // Fetch users with pagination...
    Json(vec![])
}

// JSON body
#[derive(Deserialize)]
struct CreateUser {
    name: String,
    email: String,
}

async fn create_user(Json(payload): Json<CreateUser>) -> (StatusCode, Json<User>) {
    let user = User {
        id: 1,
        name: payload.name,
        email: payload.email,
    };
    (StatusCode::CREATED, Json(user))
}
\`\`\`

## Shared State

\`\`\`rust
use std::sync::Arc;
use tokio::sync::RwLock;

struct AppState {
    db: sqlx::PgPool,
    cache: RwLock<HashMap<String, String>>,
}

#[tokio::main]
async fn main() {
    let state = Arc::new(AppState {
        db: sqlx::PgPool::connect("postgres://...").await.unwrap(),
        cache: RwLock::new(HashMap::new()),
    });

    let app = Router::new()
        .route("/users", get(list_users).post(create_user))
        .route("/users/:id", get(get_user))
        .with_state(state);
}
\`\`\`

## Exercise

Build a complete CRUD API for a "Task" resource with:
- GET /tasks — list all tasks (with pagination)
- POST /tasks — create a task (title, description, status)
- GET /tasks/:id — get a single task
- PATCH /tasks/:id — update task status
- DELETE /tasks/:id — delete a task
- Use in-memory storage with \`Arc<RwLock<Vec<Task>>>\``,
    },
    {
      title: "Traits and Generics",
      type: "text",
      position: 5,
      content: `# Traits and Generics: Polymorphism in Rust

Traits define shared behavior. Generics let you write code that works with multiple types. Together, they are the foundation of Rust's type system.

## Defining Traits

A trait is like an interface — it declares methods that types must implement:

\`\`\`rust
trait Summary {
    fn summarize(&self) -> String;

    // Default implementation (types can override this)
    fn headline(&self) -> String {
        format!("(Read more from {}...)", self.summarize())
    }
}

struct Article {
    title: String,
    author: String,
    content: String,
}

impl Summary for Article {
    fn summarize(&self) -> String {
        format!("{} by {}", self.title, self.author)
    }
}

struct Tweet {
    username: String,
    text: String,
}

impl Summary for Tweet {
    fn summarize(&self) -> String {
        format!("@{}: {}", self.username, self.text)
    }
}
\`\`\`

## Generic Functions with Trait Bounds

\`\`\`rust
// This function works with ANY type that implements Summary
fn notify(item: &impl Summary) {
    println!("Breaking news: {}", item.summarize());
}

// Equivalent with explicit trait bound syntax
fn notify_explicit<T: Summary>(item: &T) {
    println!("Breaking news: {}", item.summarize());
}

// Multiple trait bounds
fn display_and_summarize<T: Summary + std::fmt::Display>(item: &T) {
    println!("{}", item);
    println!("{}", item.summarize());
}
\`\`\`

## Common Standard Library Traits

| Trait | Purpose | Example |
|-------|---------|---------|
| \`Display\` | Human-readable formatting | \`println!("{}", x)\` |
| \`Debug\` | Developer-readable formatting | \`println!("{:?}", x)\` |
| \`Clone\` | Explicit deep copy | \`x.clone()\` |
| \`Copy\` | Implicit copy for small types | integers, booleans |
| \`From/Into\` | Type conversion | \`String::from("hello")\` |
| \`Iterator\` | Lazy sequence processing | \`.map().filter().collect()\` |
| \`Serialize/Deserialize\` | JSON/YAML encoding | serde integration |

## Trait Objects for Dynamic Dispatch

When you need a collection of different types that share a trait:

\`\`\`rust
fn get_notifiers() -> Vec<Box<dyn Summary>> {
    vec![
        Box::new(Article {
            title: "Rust 2024".into(),
            author: "Team".into(),
            content: "...".into(),
        }),
        Box::new(Tweet {
            username: "rustlang".into(),
            text: "New release!".into(),
        }),
    ]
}
\`\`\`

## Key Takeaways

- Traits define shared behavior without inheritance
- Generics + trait bounds = compile-time polymorphism (zero cost)
- Trait objects (\`dyn Trait\`) = runtime polymorphism (small cost)
- Derive macros auto-implement common traits: \`#[derive(Debug, Clone, Serialize)]\``,
    },
    {
      title: "Rust Mastery Quiz",
      type: "quiz",
      position: 6,
      content: `# Rust Mastery Knowledge Check

---

**Question 1: Ownership**

What happens when you assign a \`String\` variable to another variable in Rust?

A) The data is copied to a new location in memory
B) Both variables point to the same data (shared ownership)
C) Ownership moves to the new variable; the original is invalidated
D) The compiler throws an error because Strings can't be assigned

**Correct answer: C** — String doesn't implement Copy, so assignment moves ownership. The original variable can no longer be used.

---

**Question 2: Borrowing**

Which of these is valid Rust code?

A) \`let r1 = &mut s; let r2 = &mut s; // two mutable refs\`
B) \`let r1 = &s; let r2 = &s; // two immutable refs\`
C) \`let r1 = &s; let r2 = &mut s; // mix while r1 is still used\`
D) Both B and C

**Correct answer: B** — You can have multiple immutable references, but you cannot mix mutable and immutable references when both are active.

---

**Question 3: Error Handling**

What does the \`?\` operator do in Rust?

A) Checks if a value is null
B) Throws an exception
C) Returns the error from the current function if the Result is Err, otherwise unwraps the Ok value
D) Converts a Result to an Option

**Correct answer: C** — The ? operator is shorthand for propagating errors. On Err, it returns early with the error; on Ok, it unwraps the value.

---

**Question 4: Async**

What does \`tokio::join!\` do?

A) Runs tasks sequentially, one after another
B) Runs multiple async tasks concurrently and waits for all of them to complete
C) Creates a new thread for each task
D) Merges the results of two functions into a single return value

**Correct answer: B** — \`tokio::join!\` runs futures concurrently on the same thread(s) and returns when all complete.

---

**Question 5: Traits**

What is the difference between \`impl Trait\` and \`dyn Trait\`?

A) They are identical — just different syntax
B) \`impl Trait\` uses static dispatch (zero cost); \`dyn Trait\` uses dynamic dispatch (vtable lookup)
C) \`dyn Trait\` is faster because it avoids code duplication
D) \`impl Trait\` only works with primitive types

**Correct answer: B** — \`impl Trait\` is monomorphized at compile time (faster, but more code). \`dyn Trait\` uses a vtable for runtime dispatch (more flexible, tiny overhead).`,
    },
  ],

  "Frontend Patterns": [
    {
      title: "Component Composition",
      type: "text",
      position: 1,
      content: `# Component Composition Patterns

The best React components are like LEGO bricks — small, focused, and designed to snap together. Composition patterns let you build complex UIs from simple building blocks.

## The Problem with Prop Drilling

Deeply nested props create brittle, hard-to-maintain components:

\`\`\`tsx
// BAD: Prop drilling — every layer passes props it doesn't use
<App user={user}>
  <Layout user={user}>
    <Sidebar user={user}>
      <UserMenu user={user} />
    </Sidebar>
  </Layout>
</App>
\`\`\`

## Pattern 1: Compound Components

Compound components share implicit state through React Context:

\`\`\`tsx
// Usage — clean, declarative API
<Select onValueChange={setColor}>
  <Select.Trigger>Choose a color</Select.Trigger>
  <Select.Content>
    <Select.Item value="red">Red</Select.Item>
    <Select.Item value="blue">Blue</Select.Item>
    <Select.Item value="green">Green</Select.Item>
  </Select.Content>
</Select>
\`\`\`

Implementation:

\`\`\`tsx
const SelectContext = createContext<{
  value: string;
  onChange: (value: string) => void;
} | null>(null);

function Select({ children, onValueChange }: Props) {
  const [value, setValue] = useState("");
  const handleChange = (v: string) => {
    setValue(v);
    onValueChange?.(v);
  };

  return (
    <SelectContext.Provider value={{ value, onChange: handleChange }}>
      {children}
    </SelectContext.Provider>
  );
}

Select.Item = function SelectItem({ value, children }: ItemProps) {
  const ctx = useContext(SelectContext)!;
  return (
    <button
      onClick={() => ctx.onChange(value)}
      data-selected={ctx.value === value}
    >
      {children}
    </button>
  );
};
\`\`\`

## Pattern 2: Render Props

Pass a function as a child to inject data into the rendering:

\`\`\`tsx
function MouseTracker({ children }: { children: (pos: {x: number, y: number}) => ReactNode }) {
  const [position, setPosition] = useState({ x: 0, y: 0 });

  return (
    <div onMouseMove={(e) => setPosition({ x: e.clientX, y: e.clientY })}>
      {children(position)}
    </div>
  );
}

// Usage
<MouseTracker>
  {({ x, y }) => <p>Mouse is at ({x}, {y})</p>}
</MouseTracker>
\`\`\`

## Pattern 3: Slots via Children

Design components with "slots" for maximum flexibility:

\`\`\`tsx
function PageLayout({ header, sidebar, children, footer }: {
  header: ReactNode;
  sidebar: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[240px_1fr] grid-rows-[64px_1fr_auto]">
      <header className="col-span-2">{header}</header>
      <aside>{sidebar}</aside>
      <main>{children}</main>
      {footer && <footer className="col-span-2">{footer}</footer>}
    </div>
  );
}
\`\`\`

## Key Takeaway

Favor composition over configuration. Instead of a component with 30 props, build 5 components that compose together.`,
    },
    {
      title: "State Machines with XState",
      type: "coding",
      position: 2,
      content: `# Modeling UI State with State Machines

Complex UI flows — multi-step forms, authentication, media players — often have messy state logic. State machines make this explicit and bug-free.

## The Problem: Boolean Soup

\`\`\`tsx
// BAD: What does isLoading + hasError + isRetrying mean?
const [isLoading, setIsLoading] = useState(false);
const [hasError, setHasError] = useState(false);
const [isRetrying, setIsRetrying] = useState(false);
const [data, setData] = useState(null);
// What about isLoading=true AND hasError=true? Is that valid?
\`\`\`

## The Solution: Finite State Machine

A state machine has:
1. **States** — a finite set of conditions (idle, loading, success, error)
2. **Events** — things that trigger transitions (FETCH, RETRY, RESET)
3. **Transitions** — rules for moving between states

\`\`\`
         FETCH              SUCCESS
  idle ────────▶ loading ────────▶ success
    ▲               │                 │
    │               │ FAILURE         │ RESET
    │               ▼                 │
    └─────────── error ◀──────────────┘
                    │
                    │ RETRY
                    ▼
                 loading
\`\`\`

## XState Implementation

\`\`\`tsx
import { createMachine, assign } from "xstate";
import { useMachine } from "@xstate/react";

const fetchMachine = createMachine({
  id: "fetch",
  initial: "idle",
  context: {
    data: null as any,
    error: null as string | null,
    retries: 0,
  },
  states: {
    idle: {
      on: { FETCH: "loading" },
    },
    loading: {
      invoke: {
        src: "fetchData",
        onDone: {
          target: "success",
          actions: assign({ data: (_, event) => event.data }),
        },
        onError: {
          target: "error",
          actions: assign({ error: (_, event) => event.data.message }),
        },
      },
    },
    success: {
      on: { RESET: "idle", FETCH: "loading" },
    },
    error: {
      on: {
        RETRY: {
          target: "loading",
          actions: assign({ retries: (ctx) => ctx.retries + 1 }),
          guard: (ctx) => ctx.retries < 3,
        },
        RESET: "idle",
      },
    },
  },
});

// React component using the machine
function DataFetcher() {
  const [state, send] = useMachine(fetchMachine, {
    services: {
      fetchData: async () => {
        const response = await fetch("/api/data");
        if (!response.ok) throw new Error("Fetch failed");
        return response.json();
      },
    },
  });

  return (
    <div>
      {state.matches("idle") && (
        <button onClick={() => send("FETCH")}>Load Data</button>
      )}
      {state.matches("loading") && <Spinner />}
      {state.matches("success") && <DataTable data={state.context.data} />}
      {state.matches("error") && (
        <div>
          <p>Error: {state.context.error}</p>
          <button onClick={() => send("RETRY")}>
            Retry ({state.context.retries}/3)
          </button>
        </div>
      )}
    </div>
  );
}
\`\`\`

## Exercise

Model a multi-step checkout flow as a state machine:
- States: cart, shipping, payment, review, processing, confirmed, failed
- Events: NEXT, BACK, SUBMIT, PAYMENT_SUCCESS, PAYMENT_FAILURE, RETRY
- The user can go back from shipping and payment but not from processing
- Maximum 2 retries on payment failure`,
    },
    {
      title: "Custom Hooks & Data Fetching",
      type: "coding",
      position: 3,
      content: `# Custom Hooks and Modern Data Fetching

Custom hooks encapsulate reusable logic. Combined with TanStack Query, they create a powerful data layer.

## Anatomy of a Custom Hook

A custom hook is a function that starts with "use" and can call other hooks:

\`\`\`tsx
function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedValue(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debouncedValue;
}

// Usage
function SearchInput() {
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 300);
  // Only fetches after user stops typing for 300ms
  const { data } = useQuery({
    queryKey: ["search", debouncedQuery],
    enabled: debouncedQuery.length > 2,
  });

  return <input value={query} onChange={e => setQuery(e.target.value)} />;
}
\`\`\`

## TanStack Query Patterns

### Dependent Queries

Fetch data that depends on a previous query's result:

\`\`\`tsx
function useUserPosts(userId: string) {
  const userQuery = useQuery({
    queryKey: ["user", userId],
    queryFn: () => fetchUser(userId),
  });

  const postsQuery = useQuery({
    queryKey: ["posts", userId],
    queryFn: () => fetchUserPosts(userId),
    enabled: !!userQuery.data,  // Only runs after user is loaded
  });

  return { user: userQuery.data, posts: postsQuery.data };
}
\`\`\`

### Optimistic Updates

Update the UI immediately, then sync with the server:

\`\`\`tsx
function useToggleLike(postId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => apiRequest("POST", \`/api/posts/\${postId}/like\`),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: ["post", postId] });
      const previous = queryClient.getQueryData(["post", postId]);
      queryClient.setQueryData(["post", postId], (old: Post) => ({
        ...old,
        isLiked: !old.isLiked,
        likeCount: old.isLiked ? old.likeCount - 1 : old.likeCount + 1,
      }));
      return { previous };
    },
    onError: (_err, _vars, context) => {
      queryClient.setQueryData(["post", postId], context?.previous);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["post", postId] });
    },
  });
}
\`\`\`

### Infinite Scroll

\`\`\`tsx
function useInfiniteProducts() {
  return useInfiniteQuery({
    queryKey: ["products"],
    queryFn: ({ pageParam = 1 }) =>
      fetch(\`/api/products?page=\${pageParam}&limit=20\`).then(r => r.json()),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.nextPage : undefined,
  });
}
\`\`\`

## Exercise

Build a \`useLocalStorage<T>\` hook that:
1. Reads initial value from localStorage
2. Syncs state to localStorage on every change
3. Handles JSON serialization/deserialization
4. Works with any serializable type via generics
5. Gracefully handles errors (invalid JSON, storage full)`,
    },
    {
      title: "Accessibility First",
      type: "text",
      position: 4,
      content: `# Accessibility-First Development

Accessibility (a11y) isn't an afterthought — it's a fundamental requirement. 15% of the world's population experiences some form of disability. Building accessible applications benefits everyone.

## The POUR Principles (WCAG 2.1)

| Principle | Meaning | Example |
|-----------|---------|---------|
| **Perceivable** | Users can perceive content | Alt text on images, sufficient color contrast |
| **Operable** | Users can interact with the UI | Keyboard navigation, focus management |
| **Understandable** | Users can understand content | Clear labels, consistent navigation |
| **Robust** | Works with assistive technologies | Semantic HTML, ARIA attributes |

## Semantic HTML First

Before reaching for ARIA, use the right HTML elements:

\`\`\`html
<!-- BAD: div soup -->
<div class="nav">
  <div class="nav-item" onclick="goHome()">Home</div>
  <div class="nav-item" onclick="goAbout()">About</div>
</div>

<!-- GOOD: semantic HTML -->
<nav aria-label="Main navigation">
  <ul>
    <li><a href="/">Home</a></li>
    <li><a href="/about">About</a></li>
  </ul>
</nav>
\`\`\`

## Keyboard Navigation

Every interactive element must be usable with a keyboard:

\`\`\`tsx
function TabPanel({ tabs }: { tabs: Tab[] }) {
  const [activeIndex, setActiveIndex] = useState(0);

  const handleKeyDown = (e: KeyboardEvent, index: number) => {
    switch (e.key) {
      case "ArrowRight":
        setActiveIndex((index + 1) % tabs.length);
        break;
      case "ArrowLeft":
        setActiveIndex((index - 1 + tabs.length) % tabs.length);
        break;
      case "Home":
        setActiveIndex(0);
        break;
      case "End":
        setActiveIndex(tabs.length - 1);
        break;
    }
  };

  return (
    <div role="tablist" aria-label="Content sections">
      {tabs.map((tab, i) => (
        <button
          key={tab.id}
          role="tab"
          aria-selected={i === activeIndex}
          aria-controls={\`panel-\${tab.id}\`}
          tabIndex={i === activeIndex ? 0 : -1}
          onKeyDown={(e) => handleKeyDown(e, i)}
          onClick={() => setActiveIndex(i)}
        >
          {tab.label}
        </button>
      ))}
      <div
        role="tabpanel"
        id={\`panel-\${tabs[activeIndex].id}\`}
        aria-labelledby={\`tab-\${tabs[activeIndex].id}\`}
      >
        {tabs[activeIndex].content}
      </div>
    </div>
  );
}
\`\`\`

## Color Contrast

WCAG requires minimum contrast ratios:
- **Normal text**: 4.5:1 contrast ratio
- **Large text** (18px+ or 14px+ bold): 3:1 contrast ratio
- **UI components**: 3:1 contrast ratio against adjacent colors

## Focus Management

When content changes dynamically (modals, route changes), manage focus:

\`\`\`tsx
function Modal({ isOpen, onClose, children }: ModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (isOpen) {
      closeButtonRef.current?.focus();  // Move focus into modal
    }
  }, [isOpen]);

  return (
    <div role="dialog" aria-modal="true" aria-label="Dialog">
      <button ref={closeButtonRef} onClick={onClose}>
        Close
      </button>
      {children}
    </div>
  );
}
\`\`\`

## Testing Accessibility

- **Automated**: axe-core, eslint-plugin-jsx-a11y, Lighthouse
- **Manual**: Tab through the page, use a screen reader, zoom to 200%
- **Real users**: Include people with disabilities in your testing`,
    },
    {
      title: "Design System Tokens",
      type: "text",
      position: 5,
      content: `# Design System Tokens

Design tokens are the single source of truth for visual design decisions: colors, spacing, typography, shadows, and animation timing. They bridge the gap between design tools and code.

## What Are Design Tokens?

Tokens are named values that represent design decisions:

\`\`\`json
{
  "color": {
    "primary": { "value": "#6366f1" },
    "primary-foreground": { "value": "#ffffff" },
    "destructive": { "value": "#ef4444" },
    "muted": { "value": "#f1f5f9" }
  },
  "spacing": {
    "xs": { "value": "4px" },
    "sm": { "value": "8px" },
    "md": { "value": "16px" },
    "lg": { "value": "24px" },
    "xl": { "value": "32px" }
  },
  "radius": {
    "sm": { "value": "4px" },
    "md": { "value": "6px" },
    "lg": { "value": "8px" },
    "full": { "value": "9999px" }
  },
  "font": {
    "body": { "value": "'Inter', sans-serif" },
    "display": { "value": "'Outfit', sans-serif" },
    "mono": { "value": "'JetBrains Mono', monospace" }
  }
}
\`\`\`

## Tokens in CSS (Custom Properties)

\`\`\`css
:root {
  /* Semantic tokens — these map to intentions, not raw values */
  --background: 0 0% 100%;
  --foreground: 222 47% 11%;
  --primary: 239 84% 67%;
  --primary-foreground: 0 0% 100%;
  --muted: 210 40% 96%;
  --muted-foreground: 215 16% 47%;

  --radius-sm: 4px;
  --radius-md: 6px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
}

.dark {
  --background: 222 47% 6%;
  --foreground: 210 40% 98%;
  --primary: 239 84% 67%;
  --muted: 217 33% 17%;
  --muted-foreground: 215 20% 65%;
}
\`\`\`

## Token Categories

| Category | Examples | Purpose |
|----------|----------|---------|
| **Primitive** | blue-500, gray-100 | Raw values (rarely used directly) |
| **Semantic** | primary, destructive, muted | Intentions (what it means) |
| **Component** | button-bg, card-border | Specific component overrides |

**Best practice**: Components use semantic tokens, semantic tokens reference primitives.

## Building a Token Pipeline

\`\`\`
Design Tool (Figma)
    │ Export tokens (JSON)
    ▼
Token Transformer (Style Dictionary)
    │ Generate platform outputs
    ├──▶ CSS custom properties
    ├──▶ Tailwind config
    ├──▶ iOS Swift constants
    └──▶ Android Kotlin values
\`\`\`

## Key Takeaways

1. Tokens create consistency — one change updates everywhere
2. Semantic tokens decouple meaning from value
3. Dark mode is just a token swap, not a rewrite
4. Tokens enable multi-platform design systems
5. Automate token delivery from design tools to code`,
    },
    {
      title: "Frontend Patterns Quiz",
      type: "quiz",
      position: 6,
      content: `# Frontend Patterns Knowledge Check

---

**Question 1: Composition**

What is the main advantage of compound components over a single component with many props?

A) Compound components are always faster
B) They provide a more flexible, declarative API where consumers control layout and content
C) They automatically handle accessibility
D) They reduce the total number of components in the app

**Correct answer: B** — Compound components let consumers compose UI pieces freely rather than being locked into a fixed structure dictated by props.

---

**Question 2: State Machines**

Why is a state machine better than multiple boolean flags for complex UI state?

A) State machines use less memory
B) They make impossible states impossible — each state is explicitly defined with valid transitions
C) They're required by React
D) They eliminate the need for event handlers

**Correct answer: B** — Boolean flags can create impossible combinations (e.g., loading=true AND error=true). State machines only allow transitions you define.

---

**Question 3: Data Fetching**

What is an "optimistic update" in the context of TanStack Query?

A) A query that always returns cached data
B) Immediately updating the UI as if the mutation succeeded, then syncing with the server
C) A mutation that doesn't check for errors
D) Pre-fetching data before the user requests it

**Correct answer: B** — Optimistic updates make the UI feel instant by updating state before the server confirms, with rollback logic if the request fails.

---

**Question 4: Accessibility**

What is the purpose of \`aria-label\` in HTML?

A) It styles the element with a specific CSS class
B) It provides an accessible name for elements that don't have visible text
C) It creates a tooltip that appears on hover
D) It links the element to a JavaScript event handler

**Correct answer: B** — \`aria-label\` gives assistive technologies (like screen readers) a name for an element when there's no visible text to describe it.

---

**Question 5: Design Tokens**

What is the difference between a primitive token and a semantic token?

A) Primitive tokens are for JavaScript; semantic tokens are for CSS
B) Primitive tokens are raw values (blue-500); semantic tokens describe intent (primary, destructive)
C) Semantic tokens are only used in dark mode
D) Primitive tokens are faster to render

**Correct answer: B** — Primitive tokens hold raw values. Semantic tokens map those values to meanings, so changing "primary" from blue to purple updates the entire system.`,
    },
  ],
};

async function seed() {
  console.log("Seeding demo data...\n");

  const existingCourses = await db.select().from(schema.courses);
  if (existingCourses.length > 0) {
    console.log(`Found ${existingCourses.length} existing courses.`);

    for (const course of existingCourses) {
      const existingLessons = await db.select().from(schema.lessons).where(eq(schema.lessons.courseId, course.id));
      const newLessons = LESSONS_BY_COURSE[course.title];

      if (newLessons && existingLessons.length < newLessons.length) {
        console.log(`  Updating lessons for "${course.title}" (${existingLessons.length} → ${newLessons.length})...`);
        await db.delete(schema.progress).where(
          eq(schema.progress.lessonId, existingLessons[0]?.id ?? "")
        );
        for (const lesson of existingLessons) {
          await db.delete(schema.progress).where(eq(schema.progress.lessonId, lesson.id));
        }
        await db.delete(schema.lessons).where(eq(schema.lessons.courseId, course.id));
        for (const lesson of newLessons) {
          await db.insert(schema.lessons).values({ ...lesson, courseId: course.id });
        }
        console.log(`    Replaced with ${newLessons.length} rich lessons`);
      } else if (newLessons && existingLessons.length === newLessons.length) {
        const firstLesson = existingLessons[0];
        if (firstLesson && (!firstLesson.content || firstLesson.content.length < 200)) {
          console.log(`  Updating lesson content for "${course.title}"...`);
          for (const lesson of existingLessons) {
            await db.delete(schema.progress).where(eq(schema.progress.lessonId, lesson.id));
          }
          await db.delete(schema.lessons).where(eq(schema.lessons.courseId, course.id));
          for (const lesson of newLessons) {
            await db.insert(schema.lessons).values({ ...lesson, courseId: course.id });
          }
          console.log(`    Updated ${newLessons.length} lessons with rich content`);
        } else {
          console.log(`  "${course.title}" already has rich lessons — skipping.`);
        }
      }
    }
  } else {
    for (const courseData of DEMO_COURSES) {
      const [course] = await db.insert(schema.courses).values(courseData).returning();
      console.log(`  Created course: ${course.title} (${course.id})`);

      const lessons = LESSONS_BY_COURSE[course.title];
      if (lessons) {
        for (const lesson of lessons) {
          await db.insert(schema.lessons).values({ ...lesson, courseId: course.id });
        }
        console.log(`    Added ${lessons.length} lessons`);
      }
    }
    console.log("\n4 courses with lessons created.\n");
  }

  const allCourses = await db.select().from(schema.courses);
  const allUsers = await db.select().from(schema.users);

  if (allUsers.length === 0) {
    console.log("No users found — skipping enrollment creation. Log in first, then re-run.");
  } else {
    const currentUser = allUsers[0];
    console.log(`Checking enrollments for user: ${currentUser.firstName} ${currentUser.lastName} (${currentUser.id})`);

    const existingEnrollments = await db
      .select()
      .from(schema.enrollments)
      .where(eq(schema.enrollments.userId, currentUser.id));

    if (existingEnrollments.length > 0) {
      console.log(`  User already has ${existingEnrollments.length} enrollments — skipping.`);
    } else {
      const coursesToEnroll = allCourses.slice(0, 2);
      for (const course of coursesToEnroll) {
        const progress = course.title === "Cloud Security" ? 0.35 : 0.6;
        await db.insert(schema.enrollments).values({
          userId: currentUser.id,
          courseId: course.id,
          status: "active",
          progressPercent: progress,
        });
        console.log(`  Enrolled in "${course.title}" — ${Math.round(progress * 100)}% progress`);
      }
      console.log("\n2 in-progress enrollments created.\n");
    }
  }

  console.log("Seed complete.");
  await pool.end();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
