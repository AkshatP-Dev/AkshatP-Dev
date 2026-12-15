// Reads public GitHub data with the GraphQL API and saves it to profile/data/github.json.
// Needs GITHUB_TOKEN (the Actions workflow provides one). Without it, it says so and exits cleanly.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;
const login = process.env.PROFILE_USER || config.username;

if (!token) {
  console.log('No GITHUB_TOKEN set: skipping fetch. The cards will use labelled sample data.');
  process.exit(0);
}

const gql = async (query, variables = {}) => {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { authorization: `bearer ${token}`, 'content-type': 'application/json', 'user-agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub API error: ${res.status} ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
};

// 1. Totals and the contribution calendar.
const main = await gql(
  `query($login:String!){
    user(login:$login){
      followers{totalCount}
      pullRequests{totalCount}
      issues{totalCount}
      contributionsCollection{
        contributionYears
        contributionCalendar{
          totalContributions
          weeks{contributionDays{date contributionCount contributionLevel}}
        }
      }
    }
  }`,
  { login },
);
const user = main.user;
if (!user) throw new Error(`No GitHub user called ${login}`);

// 2. All-time commits: one contributionsCollection per year.
const years = user.contributionsCollection.contributionYears;
const yearQuery = years
  .map((y) => `y${y}: contributionsCollection(from:"${y}-01-01T00:00:00Z", to:"${y}-12-31T23:59:59Z"){totalCommitContributions}`)
  .join('\n');
const yearData = years.length ? (await gql(`query($login:String!){user(login:$login){${yearQuery}}}`, { login })).user : {};
const commits = Object.values(yearData).reduce((s, y) => s + y.totalCommitContributions, 0);

// 3. Owned public repos: stars and language sizes.
const excludeRepos = new Set((config.languages?.excludeRepos ?? []).map((r) => r.toLowerCase()));
const langSizes = new Map();
let stars = 0;
let repos = 0;
let cursor = null;
do {
  const page = await gql(
    `query($login:String!,$cursor:String){
      user(login:$login){
        repositories(first:100, after:$cursor, ownerAffiliations:OWNER, privacy:PUBLIC){
          pageInfo{hasNextPage endCursor}
          nodes{name isFork stargazerCount languages(first:20){edges{size node{name}}}}
        }
      }
    }`,
    { login, cursor },
  );
  const r = page.user.repositories;
  for (const repo of r.nodes) {
    stars += repo.stargazerCount;
    if (repo.isFork) continue;
    repos++;
    if (excludeRepos.has(repo.name.toLowerCase())) continue;
    for (const e of repo.languages.edges) langSizes.set(e.node.name, (langSizes.get(e.node.name) ?? 0) + e.size);
  }
  cursor = r.pageInfo.hasNextPage ? r.pageInfo.endCursor : null;
} while (cursor);

const cal = user.contributionsCollection.contributionCalendar;
const out = {
  login,
  stats: { commits, prs: user.pullRequests.totalCount, issues: user.issues.totalCount, stars, repos, followers: user.followers.totalCount },
  languages: [...langSizes].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
  calendar: {
    total: cal.totalContributions,
    days: cal.weeks.flatMap((w) => w.contributionDays).map((d) => ({ date: d.date, count: d.contributionCount, level: d.contributionLevel })),
  },
};
await mkdir(join(here, 'data'), { recursive: true });
await writeFile(join(here, 'data', 'github.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`Fetched ${login}: ${commits} commits, ${out.stats.prs} PRs, ${stars} stars, ${repos} repos, ${cal.totalContributions} contributions this year.`);
