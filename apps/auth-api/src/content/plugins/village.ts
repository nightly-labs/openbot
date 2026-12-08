import type { PluginGuide } from "./plugin-guide";

export const VILLAGE_PLUGIN_GUIDE: PluginGuide = {
  uses: [
    {
      title: "Find a pregnancy or postnatal class",
      text: "The find_pregnancy_classes tool searches classes, courses and clinics in London, New York and Paris: prenatal yoga and pilates, antenatal and birth classes, hypnobirthing, postnatal fitness, mum-and-baby classes and pelvic health physio. The agent can filter by city, area, category, stage (pregnancy or after birth), format (in person or online) and a highest price, search the names and descriptions with a word such as reformer, or ask for free classes only. Each listing has the published price, the schedule, the booking link, the source page and the date it was checked. The list_coverage tool lists the cities, areas and categories that Village covers, with the number of listings, so the agent can pick valid filters.",
    },
    {
      title: "Compare class prices",
      text: "The get_pregnancy_class_prices tool gives the median price of each class category in each city, from the Village Price Index. The index uses only prices that providers publish, and each price has the date it was checked. The tool also says how many listings are free and how many show no price online.",
    },
    {
      title: "Check maternity pay at a UK employer",
      text: "The lookup_uk_employer_maternity_pay tool looks up enhanced maternity pay at large UK employers, such as banks, law firms, the Big 4, tech companies, retailers, the NHS and the civil service. It gives the weeks at full pay, the pay schedule quoted from the employer's own policy with a link to it, the service that the employer asks for, and partner leave. When the agent gives a salary, the tool also gives the total maternity pay on that salary and compares it with the statutory minimum.",
    },
    {
      title: "Read a guide",
      text: "The list_guides tool lists the Village guides, such as the best prenatal pilates and yoga in a city, antenatal classes, pelvic health physio, free baby classes, class costs and the trimester class guide. The get_guide tool reads one guide with its summary, key facts, top picks with prices and booking links, and questions and answers.",
    },
  ],
  faq: [
    {
      question: "Does Village need an account or an API key?",
      answer:
        "No. The Village MCP server is free and read-only, and it needs no account and no key. Install the app in OpenBot and the agent can use the tools at once.",
    },
    {
      question: "Where does the data come from?",
      answer:
        "Village copies each listing from the provider's own website and keeps the source page and the date it was checked. A price that the provider does not publish stays empty. The maternity pay comes from each employer's own policy. Prices and times change, so check with the provider before you book.",
    },
    {
      question: "Is this medical or financial advice?",
      answer:
        "No. Village gives general information, not medical, legal or financial advice, and the listings are not recommendations. Talk to your midwife or doctor before you start exercise in pregnancy or after birth. Check maternity pay with your employer's current policy.",
    },
    {
      question: "What data does Village get?",
      answer:
        "Village gets the requests that the agent sends, such as a city, a class category or an employer and a salary. Village says that it logs only the tool name and which assistant called it, and does not store your questions. Your OpenBot workspaces, conversations and files stay on the computer that runs OpenBot.",
    },
    {
      question: "Can the agent book a class or change anything?",
      answer:
        "No. Each tool only reads. The agent gives you the booking link, and you book with the provider yourself.",
    },
  ],
  sources: [
    { label: "Village: Connect an assistant", url: "https://getvillageapp.com/village/connect" },
    { label: "Village: village-mcp repository", url: "https://github.com/culda/village-mcp" },
    { label: "Village: Privacy policy", url: "https://getvillageapp.com/app/privacy" },
    { label: "Village: Terms", url: "https://getvillageapp.com/app/terms" },
  ],
  checkedAt: "2026-12-06",
};
