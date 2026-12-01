# PrintForge

A catalog for browsing 3D-printable models, built with the Next.js App Router, React Server Components, and SQLite. Search, filter, sort, and page through the library. All of that state lives in the URL, so every view can be bookmarked and shared.

PrintForge also has an AI assistant that recommends models in a chat window. It reads the catalog through PrintForge's own [MCP](https://modelcontextprotocol.io) server, which any other MCP client can connect to as well.

![PrintForge home page](docs/screenshots/home.png)

## Features

- **Browse the catalog:** a responsive grid of model cards, 12 per page.
- **Filter by category:** 10 categories (Art, Miniatures, Tools, Toys & Games, …) in a sidebar on desktop and a horizontal scroller on mobile.
- **Search:** case-insensitive matching on model name and description. Works on its own or inside a category.
- **Sort:** A–Z, Popular (by likes), or Recent (by date added).
- **Model detail pages:** large image, like count, category tag, description, and the date the model was added.
- **URL-driven state:** `search`, `sort`, and `page` are query parameters. Invalid values are cleaned up with a redirect: an out-of-range page snaps to the nearest valid page, and an unknown sort falls back to A–Z.
- **Loading and error states:** an overlay while a search or sort is pending (via `useTransition`), route-level `loading.tsx` spinners, and custom 404 pages for unknown models, categories, and routes.
- **AI assistant:** a chat window on every page. Describe what you want to print and the assistant recommends models from the catalog, with clickable model cards inside its replies. Replies stream in as they are written.
- **MCP server:** the catalog is exposed as MCP tools at `/api/mcp`. The assistant uses them, and so can outside clients such as Claude Code.

## Screenshots

| All models                                          | Category view (sorted by popularity)                    |
| --------------------------------------------------- | ------------------------------------------------------- |
| ![All models, A–Z](docs/screenshots/models.png)     | ![Toys & Games category](docs/screenshots/category.png) |
| **Search results**                                  | **Model detail**                                        |
| ![Search for "dragon"](docs/screenshots/search.png) | ![Model detail page](docs/screenshots/model-detail.png) |

**About page**

![About page](docs/screenshots/about.png)

**Mobile**

<p>
  <img src="docs/screenshots/mobile-home.png" alt="Home page on mobile" width="260" />
  &nbsp;&nbsp;
  <img src="docs/screenshots/mobile-models.png" alt="Model catalog on mobile" width="260" />
</p>

## Tech stack

| Layer     | Choice                                                                                                                          |
| --------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Framework | [Next.js 16](https://nextjs.org) (App Router, Turbopack)                                                                        |
| UI        | React 19, Server Components with small client components for interactivity                                                      |
| Styling   | Tailwind CSS v4                                                                                                                 |
| Data      | SQLite via [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)                                                         |
| AI agent  | [OpenAI Agents SDK](https://openai.github.io/openai-agents-js/), with models served through [OpenRouter](https://openrouter.ai) |
| MCP       | [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk) (Streamable HTTP)                                  |
| Language  | TypeScript                                                                                                                      |
| Tooling   | ESLint, Prettier, `tsx` (to run the seed scripts)                                                                               |

## Getting started

### Prerequisites

- **Node.js 20.9 or newer** (required by Next.js 16)
- npm

`better-sqlite3` is a native module. On most platforms npm downloads a prebuilt binary. If none exists for your platform, it compiles from source and needs Python, `make`, and a C++ compiler.

### 1. Install dependencies

```bash
npm install
```

### 2. Create and seed the database

The app reads from a SQLite file called `printforge.db` in the project root. It is gitignored, so create it from the bundled JSON data:

```bash
npm run seed
```

This runs the category and model seed scripts in `lib/seeds/`. Each one creates its table if it doesn't exist and uses `INSERT OR REPLACE`. Re-running is safe and resets the rows to match the JSON files.

### 3. Configure the AI assistant

The assistant needs an OpenRouter API key. Create a `.env` file in the project root:

```bash
AI_URL=https://openrouter.ai/api/v1
AI_KEY=your-openrouter-api-key
AI_MODEL=provider/model-name # any OpenRouter model that supports tool calling
```

| Variable   | Description                                                      |
| ---------- | ---------------------------------------------------------------- |
| `AI_URL`   | Base URL of the OpenAI-compatible API (OpenRouter)               |
| `AI_KEY`   | API key for that service. Only read on the server.               |
| `AI_MODEL` | Model ID the agent uses, e.g. one listed on openrouter.ai/models |

The rest of the site works without these. Only the chat needs them.

### 4. Start the dev server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command                | Description                         |
| ---------------------- | ----------------------------------- |
| `npm run dev`          | Start the development server        |
| `npm run build`        | Create a production build           |
| `npm run start`        | Serve the production build          |
| `npm run lint`         | Run ESLint                          |
| `npm run seed`         | Create and seed the SQLite database |
| `npm run format:check` | Check formatting with Prettier      |
| `npm run format:write` | Format all files with Prettier      |

## Routes

| Route                              | Description                     |
| ---------------------------------- | ------------------------------- |
| `/`                                | Landing page                    |
| `/3d-models`                       | All models                      |
| `/3d-models/categories/[category]` | Models in one category, by slug |
| `/3d-models/[id]`                  | A single model                  |
| `/about`                           | About PrintForge                |

Both listing routes accept these query parameters:

| Parameter | Values                       | Default |
| --------- | ---------------------------- | ------- |
| `search`  | any text                     | none    |
| `sort`    | `alpha`, `popular`, `recent` | `alpha` |
| `page`    | a positive integer           | `1`     |

For example, `/3d-models/categories/miniatures?search=dragon&sort=popular&page=1`.

### API routes

| Route              | Method | Description                                                        |
| ------------------ | ------ | ------------------------------------------------------------------ |
| `/api/chat`        | `POST` | Runs the AI assistant on a conversation and streams back its reply |
| `/api/mcp`         | `POST` | The MCP server (Streamable HTTP, stateless)                        |
| `/api/models/[id]` | `GET`  | One model as JSON. Used to fill in the model cards in chat replies |

## AI assistant and MCP server

### How a chat message is answered

1. The chat window sends the conversation so far to `/api/chat`.
2. The route connects to the MCP server at `/api/mcp` and runs the agent (`lib/agent.ts`) with the server's tools. The agent can take at most 5 turns per reply.
3. The agent calls `getCategories` and `getModels` to read the catalog, then writes a short recommendation. For each model it recommends, it adds a tag like `<<Card:12>>`.
4. The reply streams back as text. The chat window turns each card tag into a model card, fetching the model from `/api/models/[id]` and caching it so each model is only fetched once.

Text is revealed smoothly as it arrives. Users who prefer reduced motion get the text without the animation.

### MCP tools

| Name              | Type   | Description                                                                            |
| ----------------- | ------ | -------------------------------------------------------------------------------------- |
| `getCategories`   | Tool   | Lists every category with its name and slug                                            |
| `getModels`       | Tool   | Lists models, optionally filtered by a `category` slug. Returns all models without one |
| `modelsAssistant` | Prompt | A starting system prompt for a PrintForge recommendation assistant                     |

The server is read-only and has no authentication, so it only exposes data that is already public on the site.

### Connecting another MCP client

Any MCP client that supports Streamable HTTP can use the catalog. For example, with the dev server running, add it to Claude Code:

```bash
claude mcp add --transport http print-forge http://localhost:3000/api/mcp
```

## Project structure

```
app/                     # Routes (App Router)
  page.tsx               # Landing page
  about/                 # About page
  3d-models/
    layout.tsx           # Category sidebar + content area
    page.tsx             # All models
    [id]/                # Model detail
    categories/[category]/   # Models filtered by category
  api/
    chat/                # AI assistant endpoint (streams replies)
    mcp/                 # MCP server: catalog tools and prompt
    models/[id]/         # Single model as JSON, for chat cards
component/               # React components (cards, grid, search, sort, pagination, nav, chat)
hook/                    # Custom hooks: smooth text reveal, reduced-motion preference
lib/
  agent.ts               # AI agent: instructions, model, and API client setup
  db.ts                  # better-sqlite3 connection
  models.ts              # Model queries: list, count, search, sort, paginate
  categories.ts          # Category queries
  constants.ts           # MODELS_PER_PAGE
  types.ts               # Model, Category, and chat message types
  utils/utils.ts         # Search-param parsing, page clamping, URL building, chat stream parsing
  utils/fetchModelWithCache.ts # Fetches models for chat cards, once per model
  data/                  # Seed data (models.json, categories.json)
  seeds/                 # Scripts that create and populate the database
public/img/              # Logos, hero images, and model thumbnails
docs/screenshots/        # Images used in this README
```

## Data model

```sql
CREATE TABLE categories (
  slug TEXT NOT NULL PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE models (
  id          INTEGER PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT NOT NULL,
  likes       INTEGER NOT NULL DEFAULT 0,
  image       TEXT NOT NULL,      -- path under /public, e.g. /img/models/1.jpg
  category    TEXT NOT NULL,      -- categories.slug
  dateAdded   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

To add or change models, edit `lib/data/models.json` (and put the image in `public/img/models/`), then run `npm run seed` again.
