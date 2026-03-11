# MCP Server Configuration

## Google Stitch MCP

Connects AI agents to Google Stitch UI designs, enabling automated UI/UX design workflows.

### One-Time Setup (Required)

Run these commands once to authenticate with Google Cloud:

```bash
gcloud auth login
gcloud config set project YOUR_PROJECT_ID
gcloud auth application-default set-quota-project YOUR_PROJECT_ID
gcloud beta services mcp enable stitch.googleapis.com
gcloud auth application-default login
```

### Environment Variable

Set your project ID in `.env.local`:
```
GOOGLE_CLOUD_PROJECT=your-gcp-project-id
```

### What It Gives You

Once configured, Claude Code can:
- Extract design context (colours, typography, structure) from Stitch screens
- Pull exact Tailwind colour palettes from your designs
- Fetch screen HTML/screenshots for implementation reference
- Keep generated components visually consistent with your Stitch designs

### References
- [Google Stitch MCP Docs](https://stitch.withgoogle.com/docs/mcp/setup)
- [stitch-mcp on GitHub](https://github.com/Kargatharaakash/stitch-mcp)
