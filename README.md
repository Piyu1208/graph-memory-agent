# Graph Memory Agent

A terminal-style chat app that remembers lasting facts about you in a Neo4j knowledge graph and uses them in later replies. Built with Next.js.

## Screenshots

### Homepage

<img width="1917" height="867" alt="image" src="https://github.com/user-attachments/assets/7feeb177-6a0b-47a2-9f5a-5e6a225cbf45" />


### Knowledge graph in Neo4j

<img width="1635" height="698" alt="bloom-visualisation" src="https://github.com/user-attachments/assets/74dbb598-ee23-42b5-8f70-0613090f0f3c" />


## Features

- **Streaming replies** in a minimal terminal-style interface
- **Long-term memory** stored as entities and relationships in Neo4j
- **Evidence check:** a fact is saved only if it comes with an exact quote from one of your messages
- **Connected graph:** new facts must link to `User` or to an existing entity
- **Name de-duplication:** `Next.js`, `nextjs` and `Next-JS` resolve to one node
- **Non-blocking memory:** if lookup fails or takes over 5 seconds, the chat replies without it

## How it works

```mermaid
flowchart TD
    A[Your message] --> B[POST /api/chat]
    B --> C[Model picks relevant entity names]
    C --> D[(Neo4j)]
    D -->|up to 60 facts| E[Chat model]
    E -->|streamed reply| F[Terminal UI]
    E -.->|every 3rd exchange| G[Extract, de-duplicate and filter facts]
    G -.-> D
```

### Recalling facts (`lib/memory.ts`)

1. The app reads the entity names already in the graph.
2. A model picks the names relevant to the last 4 messages.
3. A fixed Cypher query fetches facts about those entities and about `User`, listing the picked entities first (60 at most).
4. The facts are added to the chat model's instructions.

### Saving facts (`lib/knowledge-graph.ts`)

After every third successful exchange, once the reply has finished:

1. A model extracts entities and relationships from the last 6 messages as structured JSON.
2. Names are matched against existing ones.
3. Relationships are dropped if they are self-loops, lack a supporting quote or do not connect to the graph.
4. The rest is written with `MERGE`, so existing nodes and relationships are not duplicated.

## Graph model

```
(:Entity {key, name, type, createdAt})-[:RELATES_TO {type}]->(:Entity)
```

| Property | Meaning |
| --- | --- |
| `key` | Lower-cased, whitespace-normalised name (unique) |
| `name` | Display name |
| `type` on a node | Kind of entity, as labelled by the model |
| `type` on a relationship | The fact, such as `WORKS_AT` or `LOCATED_IN` |

For example, "I work at Acme, which is based in Pune" is intended to produce:

```
(User)-[:RELATES_TO {type: "WORKS_AT"}]->(Acme)-[:RELATES_TO {type: "LOCATED_IN"}]->(Pune)
```

To view the graph in Neo4j Browser:

```cypher
MATCH (a:Entity)-[r:RELATES_TO]->(b:Entity)
RETURN a, r, b
LIMIT 100
```

## Tech stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16.5 (App Router), React 19 |
| Language | TypeScript |
| Database | Neo4j, via `neo4j-driver` |
| Models | OpenAI SDK (Responses API) through [AICredits](https://api.aicredits.in/v1) |
| Styling | CSS in the page component; Tailwind CSS 4 is configured |

## Getting started

### Prerequisites

- Node.js 20.9 or later
- A Neo4j 5+ database (local or AuraDB)
- An AICredits API key

### Installation

```bash
git clone https://github.com/Piyu1208/graph-memory-agent.git
cd graph-memory-agent
npm install
```

### Environment variables

Create `.env.local` in the project root:

```env
# Model access
OPENAI_API_KEY=your-aicredits-key

# Neo4j
NEO4J_URI=neo4j://localhost:7687
NEO4J_USERNAME=neo4j
NEO4J_PASSWORD=your-password
# NEO4J_DATABASE=neo4j

# Optional model overrides
# OPENAI_MODEL=gpt-6-luna
# OPENAI_GRAPH_MODEL=gpt-4o-mini
```

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENAI_API_KEY` | Yes | none | Key for the model API |
| `NEO4J_URI` | For memory | none | Database address |
| `NEO4J_USERNAME` | For memory | none | Database user |
| `NEO4J_PASSWORD` | For memory | none | Database password |
| `NEO4J_DATABASE` | No | server default | Database name |
| `OPENAI_MODEL` | No | `gpt-6-luna` | Chat model |
| `OPENAI_GRAPH_MODEL` | No | `gpt-4o-mini` | Model for fact extraction and entity selection |

The API base URL is set in the code. To use another provider, change `baseURL` in `app/api/chat/route.ts`, `lib/memory.ts` and `lib/knowledge-graph.ts`.

### Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For production, run `npm run build` and then `npm start`.

## Usage

| Action | How |
| --- | --- |
| Send a message | Type and press Enter |
| Clear the chat | `/clear` (saved facts stay in Neo4j) |
| Stop a reply | Ctrl+C |

## Project structure

```text
.
├── app/
│   ├── api/chat/route.ts    # Chat endpoint and streaming
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx             # Terminal-style UI
├── lib/
│   ├── knowledge-graph.ts   # Extraction, filtering and writes
│   └── memory.ts            # Fact lookup
└── next.config.ts
```

## Limitations

- **Single user:** there is no authentication, and everyone using one deployment shares the same memory. Do not expose it publicly as it is.
- **Delayed memory:** facts are extracted only on every third exchange, so a short chat may save nothing.
- **Chat history is not persisted:** reloading the page clears it.
- **External processing:** messages, entity names and recalled facts are sent to the model API.
