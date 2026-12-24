<p align="center">
  <img src="docs/banner.svg" alt="Maximo (MAS) MCP Server" width="100%">
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/maximo-mas-mcp-server"><img alt="npm" src="https://img.shields.io/npm/v/maximo-mas-mcp-server?color=1b6ca8"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-green"></a>
  <img alt="MCP" src="https://img.shields.io/badge/MCP-server-0f2b46">
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D18-339933">
  <img alt="Status" src="https://img.shields.io/badge/status-experimental-orange">
</p>

# Maximo (MAS) MCP Server

An [MCP (Model Context Protocol)](https://modelcontextprotocol.io) server for **IBM Maximo Application Suite (MAS Manage)**. It connects AI assistants such as Claude, GitHub Copilot and other MCP clients to your Maximo data, so you can ask in plain language for open work orders on an asset, upcoming preventive maintenance, stock levels in a storeroom, or the status of a purchase order.

Read-only by default. Write actions (create service requests, change work order status) only work when you explicitly enable them.

MCP registry name: `io.github.Ravi-Kumar-Rajapudi/maximo-mas-mcp-server`

> **Status: experimental.** The server compiles and follows the documented MAS REST API, but it has not yet been validated against every MAS version. Field names can differ between versions. Please [open an issue](https://github.com/Ravi-Kumar-Rajapudi/maximo-mas-mcp-server/issues) if a tool fails. Test write tools only in a non-production environment.

---

## Table of contents

- [How it works](#how-it-works)
- [Tools](#tools)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Client setup](#client-setup)
- [Streamable HTTP mode](#streamable-http-mode)
- [Example prompts](#example-prompts)
- [Request flow](#request-flow)
- [Write protection](#write-protection)
- [Query syntax and filters](#query-syntax-and-filters)
- [Security](#security)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Roadmap](#roadmap)
- [License](#license)

---

## How it works

<p align="center">
  <img src="docs/architecture.svg" alt="Architecture: AI client to Maximo MCP server to Maximo REST API" width="100%">
</p>

The AI client discovers the server's tools over MCP. When a user asks a question, the model picks a tool and supplies arguments. The server validates them, builds an OSLC query, calls the Maximo REST API with your API key, and returns the JSON result to the model.

```mermaid
flowchart LR
    U["User"] --> C["AI client<br/>(MCP client)"]
    C <-->|"MCP over stdio<br/>or Streamable HTTP"| S["Maximo MCP Server"]
    S -->|"HTTPS + apikey header"| M["MAS Manage<br/>/maximo/api/os/..."]
    M --> D[("Maximo database")]
```

## Tools

14 tools: 12 read, 2 write.

| Tool | Type | Object structure | Description |
|---|---|---|---|
| `get_work_order` | read | `mxapiwo` | Fetch one work order by `wonum` + `siteid` |
| `search_work_orders` | read | `mxapiwo` | Filter by status, asset, site, description |
| `get_asset` | read | `mxapiasset` | Fetch one asset by `assetnum` + `siteid` |
| `search_assets` | read | `mxapiasset` | Filter by site, location, status, description |
| `search_pms` | read | `mxapipm` | Preventive maintenance records by site, asset, status, description |
| `get_pm` | read | `mxapipm` | One PM by `pmnum` + `siteid` |
| `search_labor` | read | `mxapilabor` | Labor by organization, status, name |
| `get_labor` | read | `mxapilabor` | One labor record by `laborcode` |
| `get_inventory_balance` | read | `mxapiinvbal` | Item balances by storeroom / site |
| `search_purchase_orders` | read | `mxapipo` | POs by site, vendor, status, description |
| `get_purchase_order` | read | `mxapipo` | One PO (with lines) by `ponum` + `siteid` |
| `search_purchase_requisitions` | read | `mxapipr` | PRs by site, vendor, status, description |
| `create_service_request` | **write** | `mxapisr` | Create a service request |
| `update_work_order_status` | **write** | `mxapiwo` | Change a work order's status |

All search tools take an optional `limit` (1 to 100, default 20).

```mermaid
mindmap
  root((Maximo MCP))
    Work management
      get_work_order
      search_work_orders
      update_work_order_status
      create_service_request
    Assets
      get_asset
      search_assets
    Maintenance planning
      search_pms
      get_pm
    People
      search_labor
      get_labor
    Materials
      get_inventory_balance
      search_purchase_orders
      get_purchase_order
      search_purchase_requisitions
```

## Quick start

1. In MAS Manage, create an **API key** for a least-privilege user (Administration, then API Keys).
2. Add the server to your MCP client (see [Client setup](#client-setup)).
3. Ask a question such as *"Show me the 5 most recent approved work orders at site BEDFORD."*

You need Node.js 18 or newer on the machine that runs the client.

```mermaid
flowchart TD
    A["Create Maximo API key"] --> B["Add server config to MCP client"]
    B --> C["Set MAXIMO_URL and MAXIMO_API_KEY"]
    C --> D{"Need to create or update records?"}
    D -- "No" --> E["Leave writes off (default)"]
    D -- "Yes" --> F["Set MAXIMO_ALLOW_WRITES=true<br/>(non-production first)"]
    E --> G["Ask questions in plain language"]
    F --> G
```

## Configuration

| Variable | Required | Default | Description |
|---|---|---|---|
| `MAXIMO_URL` | yes | | MAS Manage base URL with no trailing path, e.g. `https://main.manage.example.com` |
| `MAXIMO_API_KEY` | yes | | Maximo API key, sent in the `apikey` header |
| `MAXIMO_ALLOW_WRITES` | no | `false` | `true` enables `create_service_request` and `update_work_order_status` |
| `MCP_TRANSPORT` | no | `stdio` | `stdio` or `http` |
| `PORT` | no | `3000` | HTTP mode port |
| `HOST` | no | `127.0.0.1` | HTTP mode bind address |
| `MCP_AUTH_TOKEN` | no | | If set, HTTP mode requires `Authorization: Bearer <token>` |

## Client setup

### Claude Desktop

Edit `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "maximo": {
      "command": "npx",
      "args": ["-y", "maximo-mas-mcp-server"],
      "env": {
        "MAXIMO_URL": "https://your-mas-manage-host",
        "MAXIMO_API_KEY": "your-api-key"
      }
    }
  }
}
```

### VS Code (GitHub Copilot)

Add to `.vscode/mcp.json`:

```json
{
  "inputs": [
    { "id": "maximo-key", "type": "promptString", "description": "Maximo API key", "password": true }
  ],
  "servers": {
    "maximo": {
      "command": "npx",
      "args": ["-y", "maximo-mas-mcp-server"],
      "env": {
        "MAXIMO_URL": "https://your-mas-manage-host",
        "MAXIMO_API_KEY": "${input:maximo-key}"
      }
    }
  }
}
```

### Claude Code

```bash
claude mcp add maximo \
  --env MAXIMO_URL=https://your-mas-manage-host \
  --env MAXIMO_API_KEY=your-api-key \
  -- npx -y maximo-mas-mcp-server
```

### Any other MCP client

Run `npx -y maximo-mas-mcp-server` as a stdio server with the environment variables above, or use [HTTP mode](#streamable-http-mode).

## Streamable HTTP mode

Use HTTP mode to host the server centrally instead of running it on each user's machine.

```bash
MCP_TRANSPORT=http PORT=3000 MCP_AUTH_TOKEN=change-me \
MAXIMO_URL=https://your-mas-manage-host MAXIMO_API_KEY=your-api-key \
npx -y maximo-mas-mcp-server
```

- Endpoint: `POST http://127.0.0.1:3000/mcp` (stateless: a fresh server per request)
- Always set `MCP_AUTH_TOKEN`, and put the server behind TLS if it is reachable beyond localhost.
- Quick check:

```bash
curl -s http://127.0.0.1:3000/mcp \
  -H "Authorization: Bearer change-me" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

```mermaid
flowchart LR
    subgraph Users
      A1["Client A"]
      A2["Client B"]
    end
    A1 -->|"Bearer token"| P["TLS proxy / gateway"]
    A2 -->|"Bearer token"| P
    P --> H["Maximo MCP Server<br/>MCP_TRANSPORT=http"]
    H -->|"apikey"| M["MAS Manage"]
```

## Example prompts

| Ask | Tool(s) used |
|---|---|
| "List open work orders for asset PUMP-1001 at site BEDFORD." | `search_work_orders` |
| "What's the status of work order 1234?" | `get_work_order` |
| "Which assets in location BLDG-A are not operating?" | `search_assets` |
| "Which PMs are active for asset CHILLER-07?" | `search_pms` |
| "Show active labor in organization EAGLENA." | `search_labor` |
| "How many of item 0-0100 are in storeroom CENTRAL?" | `get_inventory_balance` |
| "Show approved purchase orders from vendor ACME." | `search_purchase_orders` |
| "Create a service request for a leaking pipe in BLDG-A." | `create_service_request` (writes enabled) |
| "Move work order 1234 to INPRG." | `update_work_order_status` (writes enabled) |

## Request flow

```mermaid
sequenceDiagram
    actor User
    participant Client as AI client
    participant Server as Maximo MCP Server
    participant Maximo as MAS Manage REST API

    User->>Client: "Open work orders on PUMP-1001?"
    Client->>Server: tools/call search_work_orders {assetnum, status}
    Server->>Server: Validate arguments (zod)
    Server->>Server: Build oslc.where / oslc.select
    Server->>Maximo: GET /maximo/api/os/mxapiwo?lean=1&oslc.where=...
    Maximo-->>Server: JSON members
    Server-->>Client: Tool result (JSON text)
    Client-->>User: Natural-language answer
```

## Write protection

Write tools are checked on every call, not only at startup.

```mermaid
flowchart TD
    R["Tool call received"] --> T{"Write tool?"}
    T -- "No (read)" --> Q["Build query and call Maximo"]
    T -- "Yes" --> W{"MAXIMO_ALLOW_WRITES = true?"}
    W -- "No" --> X["Return error:<br/>writes disabled"]
    W -- "Yes" --> Y["Call Maximo (POST / PATCH merge)"]
    Q --> Z["Return JSON result"]
    Y --> Z
```

`update_work_order_status` first looks up the work order by `wonum` and `siteid`, resolves its record ID from the returned `href`, then sends a merge update with the new status. It returns an error if the work order is not found.

## Query syntax and filters

Search tools build [OSLC](https://www.ibm.com/docs/en/mas-cd/maximo-manage/continuous-delivery?topic=api-oslc-where-clause) `where` clauses from the arguments you pass, joined with `and`. Examples of what the server generates:

| Arguments | Generated clause |
|---|---|
| `status=APPR`, `siteid=BEDFORD` | `status="APPR" and siteid="BEDFORD"` |
| `text=pump` | `description like "%pump%"` |
| (none) | no `where` clause: returns the first `limit` records |

Notes:
- String values have quotes, backslashes and `%` removed before they are put in a query.
- Valid status values depend on your Maximo configuration (synonym domains). Common work order statuses: `WAPPR`, `APPR`, `INPRG`, `COMP`, `CLOSE`.
- Results use `lean=1`, so property names have no namespace prefix.

## Security

- **Least privilege.** Create the API key for a dedicated Maximo user that can only read the object structures listed above. Do not use an admin account.
- **Secrets.** Keep the key in environment variables or your client's secret store. Never commit it.
- **Writes off by default.** Enable `MAXIMO_ALLOW_WRITES` only where needed, and test in a non-production environment first.
- **HTTP mode.** Set `MCP_AUTH_TOKEN`, use TLS, and bind to `127.0.0.1` unless you front it with a gateway.
- **Data exposure.** Tool results are sent to the AI model your client uses. Make sure that is acceptable under your data policies.
- **TLS.** If your MAS uses a private CA, set `NODE_EXTRA_CA_CERTS=/path/to/ca.pem`. Do not disable certificate checks.

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| `MAXIMO_URL and MAXIMO_API_KEY ... required` | Environment variables missing | Set both in your client config |
| `401` / `403` | Wrong key, or user lacks permission | Check the key and the user's security group access to the object structure |
| `404` on `/maximo/api/os/...` | Wrong base URL, or object structure missing | Confirm the URL; check the object structure in Integration, Object Structures |
| Error naming an attribute (`BMXAA...`) | A selected field doesn't exist in your MAS version | Remove or rename it in the `*_SELECT` constants in `src/index.ts` |
| Empty result | No matching data or wrong filter | Retry without filters, or check `siteid` / `orgid` values |
| `fetch failed` / certificate error | Private or self-signed certificate | Use `NODE_EXTRA_CA_CERTS` |
| Write tool says writes disabled | `MAXIMO_ALLOW_WRITES` not `true` | Set it and restart the server |

Test the API outside MCP to isolate problems:

```bash
curl -H "apikey: $MAXIMO_API_KEY" \
  "$MAXIMO_URL/maximo/api/os/mxapiwo?lean=1&oslc.pageSize=1&oslc.select=wonum,status"
```

## Development

```bash
git clone https://github.com/Ravi-Kumar-Rajapudi/maximo-mas-mcp-server.git
cd maximo-mas-mcp-server
npm install
npm run build
MAXIMO_URL=... MAXIMO_API_KEY=... npx @modelcontextprotocol/inspector node build/index.js
```

Project layout:

```text
src/
  index.ts      Tool definitions, stdio and HTTP transports
  maximo.ts     Maximo REST client and config loader
docs/           Images used in this README
server.json     MCP Registry metadata
.github/workflows/
  ci.yml        Build check on every push
  publish.yml   Publish to npm and the MCP Registry on version tags
```

### Release process

```mermaid
flowchart LR
    A["Edit code"] --> B["Bump version in<br/>package.json and server.json"]
    B --> C["git tag vX.Y.Z and push"]
    C --> D["GitHub Actions: build"]
    D --> E["npm publish"]
    E --> F["mcp-publisher publish"]
    F --> G["Listed in MCP Registry"]
```

## Roadmap

- [ ] Tests against a MAS test instance
- [ ] More object structures (locations, contracts, inventory issues and receipts)
- [ ] Attachment and worklog access
- [ ] Optional OAuth / per-user credentials in HTTP mode
- [ ] Pagination cursors for large result sets

Contributions and issues are welcome.

## License

[MIT](LICENSE) © Ravi Kumar Rajapudi

*This project is not affiliated with or endorsed by IBM. Maximo and IBM Maximo Application Suite are trademarks of IBM.*
