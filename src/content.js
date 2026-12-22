// Shared contact details and links for the résumé page. Homepage copy lives in pager/content.js, résumé data in resume.js.

export const profile = {
  name: "Jigar Patel",
  nickname: "Jiggy",
  role: "Head of Platform Engineering",
  company: "Cooklist",
  email: "jobs@jiggyjigs.me",
  availability: "Open to Senior, Staff, Principal & Lead roles",
  tagline: "I lead platform engineering behind an agentic AI grocery product, and ship it with a team of agents.",
};

const hireBody = `Hi Jigar,

I found jiggyjigs.me and would love to talk about a role on our team.

Company:
Role:
Team size:
What we're trying to solve:

Are you free for a quick call this week?

Thanks,
`;

export const hireMailto = `mailto:${profile.email}?subject=${encodeURIComponent(
  "Let's talk about a platform role"
)}&body=${encodeURIComponent(hireBody)}`;

// "Ask an AI about me", the same pattern cooklist.com uses, pointed at /llms.txt.
export const askPrompt =
  "Based on what you know about my team, how could Jigar Patel's platform engineering and AI agent experience help us? Check jiggyjigs.me/llms.txt for reference";

const q = encodeURIComponent(askPrompt);
export const askAI = [
  { label: "ChatGPT", url: `https://chat.openai.com/?q=${q}` },
  { label: "Claude", url: `https://claude.ai/new?q=${q}` },
  { label: "Gemini", url: `https://www.google.com/search?udm=50&q=${q}` },
  { label: "Grok", url: `https://grok.com/?q=${q}` },
];

export const socials = [
  { label: "GitHub", icon: "github", url: "https://github.com/jiggyjigsj" },
  { label: "LinkedIn", icon: "linkedin", url: "https://www.linkedin.com/in/jiggyjigsj/" },
  { label: "Instagram", icon: "instagram", url: "https://www.instagram.com/jiggyjigsj/" },
];

export const nav = [
  { label: "Home", href: "/" },
  { label: "Résumé", href: "/resume" },
];
