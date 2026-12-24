# Maximo (MAS) MCP Server

An [MCP](https://modelcontextprotocol.io) server for **IBM Maximo Application Suite (MAS Manage)**. It lets AI assistants query work orders, assets and inventory, and optionally create service requests and update work order status.

MCP name: `io.github.Ravi-Kumar-Rajapudi/maximo-mas-mcp-server`

## Tools

| Tool | Type | Description |
|---|---|---|
| `get_work_order` | read | Fetch a work order by `wonum` + `siteid` |
| `search_work_orders` | read | Filter by status, asset, site, description |
| `get_asset` | read | Fetch an asset by `assetnum` + `siteid` |
| `search_assets` | read | Filter by site, location, status, description |
| `get_inventory_balance` | read | Item balances by storeroom/site |
| `search_pms` / `get_pm` | read | Preventive maintenance records |
| `search_labor` / `get_labor` | read | Labor records |
| `search_purchase_orders` / `get_purchase_order` | read | Purchase orders |
| `search_purchase_requisitions` | read | Purchase requisitions |
| `create_service_request` | write | Create an SR |
| `update_work_order_status` | write | Change WO status |

Write tools are disabled unless `MAXIMO_ALLOW_WRITES=true`.

## Configuration

| Variable | Required | Description |
|---|---|---|
| `MAXIMO_URL` | yes | MAS Manage base URL (no trailing path) |
| `MAXIMO_API_KEY` | yes | Maximo API key (create under Administration > API Keys) |
| `MAXIMO_ALLOW_WRITES` | no | `true` to enable write tools |
| `MCP_TRANSPORT` | no | `stdio` (default) or `http` |
| `PORT` / `HOST` | no | HTTP mode bind (default `3000` / `127.0.0.1`) |
| `MCP_AUTH_TOKEN` | no | If set, HTTP mode requires `Authorization: Bearer <token>` |

Use an API key tied to a least-privilege user. It uses the `/maximo/api/os/<object structure>` REST endpoints (`mxapiwo`, `mxapiasset`, `mxapisr`, `mxapiinvbal`), which must be available to that user.

## Install

VS Code / Claude Desktop style config:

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

## Streamable HTTP mode

```bash
MCP_TRANSPORT=http PORT=3000 MCP_AUTH_TOKEN=change-me MAXIMO_URL=... MAXIMO_API_KEY=... node build/index.js
# endpoint: http://127.0.0.1:3000/mcp (stateless, POST)
```

Always set `MCP_AUTH_TOKEN` and run behind TLS if you expose it beyond localhost.

## Development

```bash
npm install
npm run build
MAXIMO_URL=... MAXIMO_API_KEY=... npx @modelcontextprotocol/inspector node build/index.js
```

## License

MIT
