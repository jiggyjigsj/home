// All copy for the pager homepage.
import { yearsWord as years } from '../experience.js';

export const links = {
  email: 'mailto:jobs@jiggyjigs.me',
  resume: '/resume',
  linkedin: 'https://www.linkedin.com/in/jiggyjigsj/',
  github: 'https://github.com/jiggyjigsj',
};

export const messages = [
  ['JIGAR PATEL', 'HEAD OF PLATFORM', 'ENGINEERING', 'COOKLIST, AUSTIN TX'],
  ['PAGER, 2022-2025', '60 SERVICES MOVED', 'LEAD TIME DOWN 90%', '$216K SAVED A YEAR'],
  ['CERNER, 2017-2022', '1,000+ SERVERS, THEN', '200+ KUBERNETES', 'CLUSTERS A WEEK'],
  ['OFF HOURS', 'MY OWN IPHONE APP', '40 SERVICES AT HOME', 'A 3D PRINTER'],
  ['COOKLIST, 2025-', '2X MERGED PRS WITH', 'CODING AGENTS. EACH', 'MERGE NEEDS A HUMAN'],
];

export const parts = {
  display: { name: 'Display', job: 'What you can see', text: 'I added production alerting on 14 criteria at Pager. At Cooklist I run Prometheus, Datadog and Sentry, with alerts routed by severity.' },
  antenna: { name: 'Antenna', job: 'How traffic gets in', text: 'A Traefik Gateway behind Cloud Armor at Cooklist, with the policies and alerts kept in Terraform.' },
  board: { name: 'Circuit board', job: 'Where it all runs', text: 'Kubernetes on GKE, EKS, EC2, vSphere and OpenStack. The next seven stops are on this board.' },
  battery: { name: 'Battery', job: 'What it costs to run', text: 'I found $113K a year in cloud savings at Pager by cleaning up disks and right-sizing storage.' },
  motor: { name: 'Vibration motor', job: 'What wakes people up', text: 'I gave 24/7 production support for Department of Defense, Veterans Affairs and on-prem clusters at Cerner.' },
};

export const scenes = [
  { id: 'pager', nav: 'Pager', side: 'left', h: ["I build platforms", "that don’t", "page you."],
    p: `I’m Jigar Patel, Head of Platform Engineering at Cooklist. ${years} years of keeping production quiet.` },
  { id: 'parts', nav: 'Parts', side: 'left', h: ['Every part', 'is a job', 'I’ve done.'],
    p: 'Pick a part to see what it stands for.' },
  { id: 'fleet', nav: 'Fleet', side: 'right', h: ['200 clusters,', 'patched', 'every week.'],
    p: 'I started at Cerner on 1,000+ Linux servers. Later I ran weekly patching for more than 200 Kubernetes clusters across the Department of Defense, Veterans Affairs and on-prem sites.',
    where: 'Cerner, 2017 to 2022', try: 'Each chip is a cluster. Patch more at once and you finish sooner, with less left serving.' },
  { id: 'delivery', nav: 'Delivery', side: 'right', h: ['60 services', 'moved. 90% less', 'lead time.'],
    p: 'I led a team of five at Pager and moved 60 services onto modern continuous delivery, with canary and blue/green releases. It gave back 1,800 engineering hours a year, worth about $216K.',
    where: 'Pager, 2022 to 2025', try: 'Ship a bad build both ways and count who sees the errors.' },
  { id: 'previews', nav: 'Previews', side: 'left', h: ['Every pull', 'request gets', 'its own product.'],
    p: 'Each pull request gets its own namespace, database and workers from one Helm release. Postgres arrives pre-seeded, so reviewers test the real thing and then throw it away. I later cut what each one reserves by 54%.',
    where: 'Cooklist, since 2025', try: 'Open a few pull requests, then merge one.' },
  { id: 'scaling', nav: 'Scaling', side: 'right', h: ['Scale on the', 'backlog, not', 'on a guess.'],
    p: 'Workers that wait on a model or a database barely touch the CPU, so CPU autoscaling can miss a growing queue. I used KEDA on Redis streams and Pub/Sub to scale on the work that is actually waiting.',
    where: 'Cooklist, since 2025', try: 'Send the same burst with each signal.' },
  { id: 'database', nav: 'Database', side: 'left', h: ['Four versions', 'in one jump.', 'Rehearsed first.'],
    p: 'Going from PostgreSQL 14 to 18 is easy to get wrong, so I practised on a clone, fixed what broke and deleted it. Then I upgraded staging with the app code unchanged. Staging runs for a month before production gets its turn.',
    where: 'Cooklist, 2026', try: 'Upgrade the live database cold, then rehearse it first.' },
  { id: 'cutover', nav: 'Cutover', side: 'left', h: ['We moved the', 'front door.', 'Nobody noticed.'],
    p: 'I moved production to a Traefik Gateway behind Cloud Armor using weighted DNS, with zero downtime.',
    where: 'Cooklist, since 2025', try: 'Shift the weight, then retire the old edge. Try retiring it too early.' },
  { id: 'agents', nav: 'Agents', side: 'left', h: ['Agents do', 'the work. A', 'person says yes.'],
    p: 'I run coding agents in parallel, one ticket and one worktree each. My merged pull requests roughly doubled, and 63% are co-authored with AI. One agent lives in Slack: it takes bug reports, writes fixes and waits for review.',
    where: 'Cooklist, since 2025', try: 'Four agents are holding finished work. Nothing lands until you approve it.' },
  { id: 'offhours', nav: 'Off hours', side: 'left', h: ['Then I go', 'home and', 'keep building.'],
    p: 'Pick something. The pager will show you.' },
  { id: 'contact', nav: 'Contact', side: 'left', h: ['Let’s build', 'something that', 'never pages you.'],
    p: 'I’m open to Senior, Staff, Principal and Lead roles in platform, SRE and AI infrastructure.' },
];

export const hobbies = {
  kept: { name: 'Kept', job: 'My own desk app', text: 'A native app for iPhone, iPad and Mac. It keeps my notes and calendar together, records a meeting when I ask, and turns it into notes and follow-ups on my own server.' },
  homelab: { name: 'Homelab', job: 'Production, but it’s my house', text: 'About 40 self-hosted services behind single sign-on: photos, passwords, media, monitoring. Backups fail closed, so a bad one never looks like a good one.' },
  prints: { name: '3D printing', job: 'Small things, drawn at home', text: 'Lately: a monitor mount resized for an old phone, a farewell figurine for a teammate, and fifty Hungry Hippos balls remodelled to be properly round.' },
};

// Short stories that hang in the world between two stops.
export const notes = [
  { at: 1.5, big: '1,000 servers', small: 'Where I started, at Cerner in 2017' },
  { at: 2.5, big: 'Half the wait', small: 'p95 latency, after moving Postgres to CloudSQL at Pager' },
  { at: 3.5, big: '11m 46s to 3m 19s', small: 'Unit tests, in my CI trial at Cooklist' },
  { at: 4.5, big: '304 merges', small: 'My pull requests at Cooklist in twelve months' },
  { at: 5.5, big: 'Migrations, read twice', small: 'A model checks locks and table sizes on every pull request' },
  { at: 6.5, big: '16 kinds, now 85', small: 'Cloud resource types we keep in Terraform, one year apart' },
  { at: 7.5, big: 'Every morning at nine', small: 'An agent checks new CVEs against our stack' },
];

export const more = [
  ['LLM-reviewed migrations', 'Lock detection and live table sizes, then a model’s verdict on deploy timing, posted on every pull request. Idea to CI in six days.', 'Cooklist'],
  ['Unit tests, 72% faster', 'A prebuilt database and parallel setup took the job from 11m 46s to 3m 19s in a June 2026 trial, before moving CI onto our own cluster.', 'Cooklist'],
  ['A morning CVE watch', 'An agent checks new vulnerabilities against our dependencies every day and drafts tickets for the ones that matter.', 'Cooklist'],
  ['Watching the VPN from outside', 'A synthetic employee connects every two minutes and checks that a private service answers.', 'Cooklist'],
  ['Cloud in code', 'Terraform went from 16 resource types to 85 in a year, with GitHub, database and group access reviewed like code.', 'Cooklist'],
  ['Audited staff tools', 'Long jobs run in their own Kubernetes Job with review, permissions and an audit record, so fewer people need cluster access.', 'Cooklist'],
  ['Chef, an agent teammate', 'A hosted Slack agent with intake, engineering, review and knowledge roles. Read-only by default, with human merge.', 'Cooklist'],
  ['Docs that update themselves', 'A weekly pass over Slack threads and merged pull requests, checked against code, that opens docs changes.', 'Cooklist'],
  ['Agentic search on FastAPI', 'Moved off gunicorn and Django, with concurrency gates and a load-tested capacity envelope.', 'Cooklist'],
  ['Self-hosted CI on spot nodes', 'GitHub Actions runners on GKE with weekly images, 8-way parallel tests, Trivy and Renovate.', 'Cooklist'],
  ['Enterprise SSO', 'Auth0 and Entra groups mapped into app permissions, and keyless CI with Workload Identity.', 'Cooklist'],
  ['Half the p95', 'PostgreSQL to CloudSQL. p95 latency down 50%, p75 down 73%, and $80K+ saved in compute.', 'Pager'],
  ['Homelab', 'About 40 self-hosted services behind SSO, with backups that fail closed.', 'Personal'],
];

export const roles = [
  ['Cooklist', 'Head of Platform Engineering', 'Dec 2025 to present'],
  ['Pager', 'Lead Platform Engineer', 'May 2022 to Nov 2025'],
  ['Cerner', 'Senior Site Reliability Engineer', 'Oct 2021 to Jun 2022'],
  ['Zebra Technologies', 'Senior DevOps Engineer', 'Jul 2021 to Oct 2021'],
  ['Cerner', 'Senior System Engineer', 'Oct 2019 to Jul 2021'],
  ['Cerner', 'System Engineer', 'May 2017 to Oct 2019'],
];
