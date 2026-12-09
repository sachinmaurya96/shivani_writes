# Getting the site into Google

Site: **https://shivani-writes.browserailab.com**

## 0. Before you start: deploy

Google reads the live site, so commit and deploy the latest code first. Then check that these four addresses open:

- https://shivani-writes.browserailab.com/sitemap.xml
- https://shivani-writes.browserailab.com/robots.txt
- https://shivani-writes.browserailab.com/llms.txt
- https://shivani-writes.vercel.app, which should land on the custom domain

## 1. Add the site to Search Console

1. Go to https://search.google.com/search-console and sign in.
2. Click **Add property**, choose **URL prefix**, and enter `https://shivani-writes.browserailab.com/`.
3. Under **Other verification methods**, choose **HTML tag**. Google shows something like `<meta name="google-site-verification" content="AbC123…" />`.
4. Copy **only the content value** (`AbC123…`).
5. In Vercel, open the project, then **Settings → Environment Variables**. Add `GOOGLE_SITE_VERIFICATION` with that value, for the **Production** environment.
6. Redeploy: open **Deployments**, then on the latest one choose **⋯ → Redeploy**.
7. Back in Search Console, click **Verify**.

> **Alternative: a Domain property.** Instead of steps 2–6, choose **Domain**, enter `shivani-writes.browserailab.com`, and add the TXT record Google gives you wherever the DNS for browserailab.com is managed. This takes longer, but it also covers http:// and every address variant.

## 2. Submit the sitemap

1. In Search Console, open **Sitemaps**.
2. Enter `sitemap.xml` and click **Submit**.
3. The status should change to **Success**. It can take a few hours.

You only submit it once. The sitemap is built from the database, so it is always up to date, and Google comes back to it on its own.

## 3. Ask Google to index the main pages now

1. Paste each address into the search bar at the top of Search Console (**URL inspection**).
2. Click **Request indexing**.

Do this for:

- https://shivani-writes.browserailab.com/
- https://shivani-writes.browserailab.com/projects
- https://shivani-writes.browserailab.com/skills
- https://shivani-writes.browserailab.com/prompts
- each project page

There is a daily limit of about 10 requests, so do the newest pages first.

## 4. Every time you publish a project

These happen automatically, within a minute:

- **The sitemap** lists the new page with its date, cover image and video. Edits update its last-changed date.
- **The projects, skills and prompts pages**, `feed.xml` and `llms.txt` all include it.
- **The page itself** gets its own title, description, share image, canonical address, breadcrumbs and structured data (project, video, skill file, guide and prompt).

What you do, about a minute after publishing:

1. Paste the new page's address into Search Console's URL inspection, then click **Request indexing**. This gets it crawled in hours instead of days.
2. Share the link somewhere public. Links from other sites help Google find the page and trust it.

## 5. Bing (and the AI search tools that use it)

1. Go to https://www.bing.com/webmasters.
2. Choose **Import from Google Search Console** and sign in with the same Google account. The site and sitemap come across verified, so there is nothing else to set up.

## 6. Check how it's going

| When | Where | What to look for |
| --- | --- | --- |
| After 2–3 days | **Pages** | Pages move to "Indexed". "Discovered – currently not indexed" just means wait. |
| Weekly | **Performance** | Which searches show the site (queries), clicks and position. |
| After deploying | **Experience → Core Web Vitals** and https://pagespeed.web.dev | Speed on phones. The 3D garden is heavy, so watch "LCP". |
| When you publish | **Enhancements → Videos / Breadcrumbs** | No errors on the structured data. |

## 7. Help posts rank

- **Title:** put the words people search for at the start, e.g. "Koi Pond Claude Skill: A Painted Pond You Can Feed". Keep it to about 60 characters.
- **Summary (70–160 characters):** this is the text under the link in Google. Make it say clearly what the visitor gets.
- **Prompt and guide:** always fill in the prompt and the "How to use it" guide with real example prompts. Pages with more useful text rank better.
- **Picture description:** describe what the cover shows. It's used for Google Images.
- **Links between posts:** in the story, link to related projects on the site.
- **Consistency:** publish regularly. Google re-crawls active sites more often.
- **Patience:** a new site usually takes 2–8 weeks to start ranking for anything competitive.
