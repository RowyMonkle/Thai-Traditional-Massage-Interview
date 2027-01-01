# Thai Traditional Medicine Association Website

> [!NOTE]
> **This repository is for portfolio use only.** It is an overview of a real project, built from August to November 2026 for 261361 Software Engineering (Semester 1/2569) at Chiang Mai University.
>
> This page was put together with the help of Claude, based on the project's actual code and documents. It includes [selected code that I committed](code-samples/README.md). The rest stays private because the work belongs to a client. The screenshots use demo data.

A Thai and English website that helps people find trusted massage shops, and helps the association manage its members, shops and news in one place.

![Shop finder with a list and a map](images/finder.png)

| | |
|---|---|
| **Course** | 261361 Software Engineering, Semester 1/2569, Chiang Mai University |
| **Period** | August to November 2026 |
| **Team** | 5 students, working with a real client |
| **Process** | Agile, with weekly Scrum sprints |
| **Size** | 45 pages, 14 API modules and 29 database tables |
| **Code samples** | [Approval flow, shop location, search and filters](code-samples/README.md) |
| **Demo website** | [Open the demo](https://thai-traditional-medicine-association.vercel.app/), without shop data ([what works](#try-the-demo)) |
| **Design portfolio** | [User flows, screens and design decisions](https://canva.link/oecgv3kny8wdeb9) |

**Contents:** [Background](#background) · [How we worked](#how-we-worked) · [Users and access](#users-and-access) · [Features](#features) · [How the system works](#how-the-system-works) · [Problems we solved](#problems-we-solved) · [Try the demo](#try-the-demo) · [Architecture and data](#architecture-and-data) · [Team](#team) · [My part](#my-part-and-how-to-check-it) · [Next steps](#next-steps)

## Background

The client is an association of Thai massage shops. It wanted a website to introduce the association, show its member shops and what they offer, and keep people up to date with its activities.

The client asked for four things:

1. **Association information** for the public
2. **Massage shops near me**, so visitors can find a member shop close to them
3. **News and events**, such as training activities
4. **Membership** for general members and shops, with a dashboard for admins and one for shop owners

The result is a showcase website. Visitors explore shops, services and products, then contact the shop directly. Behind it is a management system that lets the association decide what appears in public.

## How we worked

The team followed an **Agile** approach with **Scrum**: one-week sprints, with a sprint meeting every Wednesday. Working in short rounds let the design and the features change as we learned more from the client.

| When (2026) | Step | What happened |
|---|---|---|
| **1 to 7 August** | Understand | Talked with the client to gather requirements and analyse the problem |
| **Second week of August** | Outline | Sketched the first web prototype by hand in Goodnotes, then refined it through questions and feedback |
| **Third week of August** | Hand over the design | Finished the prototype and walked the developers through it together with the database design |
| **Late August to September** | Design and build | Turned the prototype into detailed Figma screens while the developers set up and built the website |
| **October** | Test and present | Let 5 to 7 people of different ages try it, made the text larger and the steps clearer, and presented the project |
| **After the presentation** | Deliver | Made final adjustments and prepared the documents for the client |

## Users and access

The website has three account roles, plus visitors who do not sign in. Everyone sees the same public pages. What changes is what each person can manage.

| | Visitor | General member | Shop owner | Admin |
|---|:---:|:---:|:---:|:---:|
| Browse shops, services, products and news | ✓ | ✓ | ✓ | ✓ |
| Contact the association | ✓ | ✓ | ✓ | ✓ |
| Sign up for training courses | | ✓ | ✓ | ✓ |
| Manage their own shop, services and products | | | ✓ | |
| Approve shops, services, products and payments | | | | ✓ |
| Manage members, news, courses and categories | | | | ✓ |

A new shop owner starts as a general member. The role changes to shop owner only when the shop is approved.

## Features

The requirements said what the website should offer. The flows and supporting features were designed around two goals: make it easy for people to use, and easy for the association to manage.

| Requirement | What we built |
|---|---|
| **Association information** | Public pages about the association, and a contact form that goes to the admin inbox |
| **Shops near me** | A list and a map side by side, with filters for area, service, price and distance |
| **News and events** | News, events and training courses that members can sign up for |
| **Membership and dashboards** | Separate sign-up paths for general members and shops, a dashboard for shop owners, and an admin area for approvals, members, payments and content |

### Finding a shop nearby

Visitors can narrow the list by area, service, price and distance. "Near me" uses their location to sort shops from nearest to farthest.

<img src="images/filters.png" alt="Filter panel" width="320">

### Joining is clear from the start

Each choice shows its steps and whether there is a fee before the form begins.

![Choosing between a general member and a shop](images/join.png)

The shop form is split into steps, so owners always know where they are.

<img src="images/form.png" alt="Shop form with its progress steps" width="480">

### Admins see what is waiting first

New messages, approvals and payments are at the top, because shops cannot move forward until an admin acts.

![Admin dashboard](images/dashboard.png)

### Every approval works the same way

Shops, products and services move through the same three stages, so admins only need to learn one process.

![Requests waiting for approval](images/approval-new.png)

## How the system works

### From sign-up to the public website

```mermaid
sequenceDiagram
  actor O as Shop owner
  participant S as System
  actor A as Admin
  O->>S: Sends shop details and documents
  S->>A: Shows a new request
  A->>S: Accepts it after checking the documents
  S->>O: Emails a request to pay the entry fee
  O->>S: Uploads the transfer slip
  A->>S: Compares it with the bank account and confirms
  S->>S: Approves the shop and changes the owner's role
  O->>S: Adds services and products
  A->>S: Approves each item
  S-->>S: Shows the shop and its items to visitors
```

### One approval process for everything

Shops, services and products share the same stages. An edited product or service goes back to the start and stays hidden until an admin has reviewed it again.

```mermaid
stateDiagram-v2
  [*] --> New
  New --> InProgress: admin accepts
  InProgress --> Approved: checks are complete
  New --> Rejected
  InProgress --> Rejected
  Approved --> New: owner edits a product or service
  New: New request
  InProgress: In progress
```

### When something appears in public

A product or service is shown only when **all three** are true:

1. The item is approved
2. Its shop is approved
3. The shop's membership is still active

If a membership ends, the shop and its items leave the public pages without anyone having to remove them.

## Problems we solved

| Problem | What we did | Result |
|---|---|---|
| Joining involves an owner, an admin and a payment, so it is easy to lose track | Gave each request one status that both sides can see, and sent an email when the owner needs to act | Everyone knows whose turn it is |
| Fees are paid by bank transfer, so a slip could be sent twice or used again | The system recognises a slip image it has seen before, and allows one waiting payment per shop | Admins do not check the same payment twice |
| A shop could be approved before it has paid | Approval is blocked until the entry fee is confirmed with a real slip | The rule does not depend on an admin remembering it |
| Shop owners rarely know their map coordinates | Owners paste a Google Maps link and the system reads the location from it | Shops appear on the map, and "near me" works |
| Visitors include both Thai speakers and foreigners | Added a Thai and English switch | People can read the site in either language |
| People of different ages found some screens hard to use | Made the text larger, the screens simpler and the form steps clearer | Forms are easier to follow |

## Try the demo

**[Open the demo website](https://thai-traditional-medicine-association.vercel.app/)**

This is a copy of the project's website. It is **disconnected from the database on purpose**, because member shop information belongs to the association.

- **What you can see:** the page layouts and the menus.
- **What will not load:** shops, news and other member information. You will see an empty list or a message that loading failed. Signing in does not work either.

For the same pages with demo data, see the [screenshots above](#features).

## Architecture and data

```mermaid
flowchart LR
  U[Visitors, members, shop owners and admins] --> W[Website<br/>Next.js]
  W --> A[API<br/>Bun and Express]
  A --> D[(PostgreSQL<br/>with Drizzle ORM)]
  A --> M[Email notices]
  W --> O[Map<br/>Leaflet and OpenStreetMap]
```

| Part | Technology | Why it is there |
|---|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS | Public pages and both dashboards |
| Backend | Bun, Express | Checks roles and rules before any data changes |
| Database | PostgreSQL, Drizzle ORM | Keeps shops, approvals and payments connected |
| Map | Leaflet, OpenStreetMap | Shows shops and distance |
| Development and deployment | Docker, Vercel, Render, Supabase | The same setup for every developer, and an online demo |

### Main data

The database has 29 tables. This diagram shows the ones behind the main flow.

```mermaid
erDiagram
  USER ||--o{ SHOP : owns
  SHOP ||--o{ PRODUCT : lists
  SHOP ||--o{ SERVICE : offers
  SHOP ||--o{ SHOP_APPROVAL : "is reviewed in"
  PRODUCT ||--o{ PRODUCT_APPROVAL : "is reviewed in"
  SERVICE ||--o{ SERVICE_APPROVAL : "is reviewed in"
  SHOP ||--o{ PAYMENT : makes
  PLAN ||--o{ PAYMENT : "sets the price of"
  USER ||--o{ ENROLLMENT : has
  COURSE ||--o{ ENROLLMENT : receives
```

Approvals are kept apart from the shop or item itself, so each review keeps its own reviewer, date and notes.

### Keeping data safe

- Passwords are stored as hashes, and password reset links expire.
- The API checks the role on every admin action, not only on the page.
- Owners can edit only their own shop, services and products.
- Related changes, such as approving a shop and changing its owner's role, are saved together or not at all.

## Team

| Member | Primary role | Secondary role | Key responsibilities |
|---|---|---|---|
| **Poonyaporn Intaphrom** ([poonyaf](https://github.com/poonyaf)) | Project Manager | QA Lead | Timeline, Notion management, client and professor communication, meetings |
| **Pandara Yutiraksa** | Product Owner | System Analyst | Requirements gathering, user stories, feature prioritization, acceptance criteria |
| **Natthakritta Aoktan** ([RowyMonkle](https://github.com/RowyMonkle)) | Lead Designer (UI/UX) | System Analyst | Figma prototypes, user flow, system architecture and data modeling diagrams |
| **Nannapat Chaipoon** ([FameNan](https://github.com/FameNan)) | Lead Developer (Full-Stack) | DevOps | Tech stack selection, core architecture, database design, integration, deployment |
| **Patthaveekarn Khaekai** ([Patthaveekarn](https://github.com/Patthaveekarn)) | Developer / Tester | QA | Feature development, test case execution, bug tracking |

## My part, and how to check it

I am Natthakritta (RowyMonkle), the lead designer. I planned the user flows and designed the screens, then built much of the admin area and connected the front end in the final weeks.

The numbers below come from the Git history of the private project repository, on its main branch.

| What I did | Evidence |
|---|---|
| Built most of the admin area | Starting from my Figma design, I created 14 of its 16 pages and committed about 74% of the main admin API file, with help from AI tools |
| Designed the location feature | Shop owners paste a Google Maps link, including short links, instead of typing coordinates. I set the rules, and AI tools helped write the code |
| Worked across the project | 60 of the 201 commits, not counting merges, made from 3 to 12 October 2026 |
| Planned the flows and designed the screens | Hand sketches, flows and final screens in the [design portfolio](https://canva.link/oecgv3kny8wdeb9). This work started in August, before the code, so it does not show in the commits |

**Want to see the code?** Start with the [code samples](code-samples/README.md): ten files from the approval flow, shop location, search and the contact buttons. For a full public repository, see [my commits in Jong-Pa!](https://github.com/RowyMonkle/269340-Pruet_WebDev/commits?author=RowyMonkle), a ticket booking project. I can also walk through my parts of the private repository on a shared screen in an interview.

## Next steps

- More languages, such as Mandarin, Japanese and Korean
- Shop ratings from Google Business
- Certificates for individual services
- Cleaner code and repositories

---

Map data © OpenStreetMap contributors.
