import type { PluginGuide } from "./plugin-guide";

export const CHARTQUERY_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Charts from data",
      text: "The chart tool renders a Chart.js chart as an image from the data that the agent sends. The chart_ai tool draws a chart from a description in plain English. A saved chart opens again with chart_render or as an interactive page with chart_view.",
    },
    {
      title: "Diagrams",
      text: "The diagram tool renders a diagram from its source, such as Mermaid or D2. The diagram_ai tool draws a diagram from a description in plain English. Saved diagrams open with diagram_render and diagram_view.",
    },
    {
      title: "QR codes and barcodes",
      text: "The qrcode tool makes a styled QR code as SVG or PNG. The barcode tool makes a barcode in more than 25 formats, such as EAN-13, Code 128 and ITF-14.",
    },
    {
      title: "Thermal labels",
      text: "The label tool previews a thermal printer label. The label_compile tool turns a label into printer commands such as ZPL, TSC or EPL, and label_convert, label_parse and label_validate convert, read and check existing printer commands.",
    },
    {
      title: "Watch your credits",
      text: "The usage tool shows the usage and the credits that remain on your ChartQuery account.",
    },
  ],
  faq: [
    {
      question: "Is the ChartQuery MCP server official?",
      answer:
        "Yes. ChartQuery runs the MCP server at mcp.chartquery.com and documents it in the ChartQuery docs. Its source is the chartquery-mcp repository in ChartQuery's GitHub organization, under the MIT license.",
    },
    {
      question: "How do I connect ChartQuery?",
      answer:
        "Sign in to your ChartQuery account through the browser. OpenBot keeps the token in encrypted storage. The plugin catalog holds no secret.",
    },
    {
      question: "Does ChartQuery cost anything?",
      answer:
        "The free plan gives every endpoint, limited to 60 requests per hour, with a watermark. Paid plans use credits and remove the watermark. The AI endpoints cost more credits, and viewing a shared chart or diagram is free.",
    },
    {
      question: "What data does ChartQuery get?",
      answer:
        "ChartQuery gets the requests that the agent sends: the chart data, the diagram source or description, and the text of QR codes, barcodes and labels. Your workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
  ],
  sources: [
    { label: "ChartQuery: Model Context Protocol", url: "https://docs.chartquery.com/mcp" },
    { label: "ChartQuery MCP server repository", url: "https://github.com/chartquery/chartquery-mcp" },
    { label: "ChartQuery: Pricing", url: "https://www.chartquery.com/pricing" },
    { label: "ChartQuery: Privacy policy", url: "https://www.chartquery.com/privacy" },
  ],
  checkedAt: "2026-12-07",
};
