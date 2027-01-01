# Code samples

These are parts of the real project that I ([RowyMonkle](https://github.com/RowyMonkle)) committed, kept at their original paths. They are copied without changes, except for one [layout fix](#contact-buttons-on-phones) made after delivery. They are for reading, so they do not run on their own.

The rest of the source code stays private because the work belongs to a client. Please do not reuse these files.

## Start here: how a shop gets approved

A shop application moves through **new → processing → approved**, or is rejected. Only an approved shop appears on the public website.

| File | What to look at |
|---|---|
| [adminRouter.shop-approval.excerpt.ts](backend/router/adminRouter.shop-approval.excerpt.ts) | A shop cannot be approved until its entrance fee is confirmed. The review record, the shop's status and the owner's role change together, so a failure never leaves them half updated |
| [0001_service_approvals.sql](backend/drizzle/0001_service_approvals.sql) | Adds the same review step to services. Services that were already public stay public |
| [admin/services/approvals/page.tsx](frontend/app/admin/services/approvals/page.tsx) | The admin screen: requests grouped by stage, with details, images and a reason when rejecting |

Nine lines of the first file are by a teammate, and the file says which parts.

## Finding a shop's position

Shop owners paste a Google Maps link, and the system finds the coordinates.

| File | What to look at |
|---|---|
| [geoService.ts](backend/services/geoService.ts) | Reads several link formats and follows short links. It only opens Google Maps addresses, so it cannot be used to reach other servers |
| [geo.ts](frontend/lib/geo.ts) | Distance between the visitor and a shop, and links to directions |
| [useNearMe.ts](frontend/hooks/useNearMe.ts) | Asks for the visitor's position only when they choose it, and does not send it to our server |

For example, these three inputs give the same place:

```
18.7883, 98.9853
18°47'17.9"N 98°59'07.1"E
https://www.google.com/maps/place/X/@18.70,98.90,15z/data=!3d18.7883!4d98.9853
```

## Search, filters and categories

| File | What to look at |
|---|---|
| [catalogFilters.ts](frontend/lib/catalogFilters.ts) | Search that matches Thai and English names, and price and time ranges |
| [useCatalogFilters.ts](frontend/hooks/useCatalogFilters.ts) | Keeps the filters in the page address, so a shared link opens the same results |
| [categoryService.ts](backend/services/categoryService.ts) | Checks that each product or service has one to three categories of the right type |

## Contact buttons on phones

| File | What to look at |
|---|---|
| [shops/[id]/page.contact-buttons.excerpt.tsx](<frontend/app/shops/[id]/page.contact-buttons.excerpt.tsx>) | Call and LINE share a row when both labels fit, and each fills its own row when they do not. I fixed this in January 2027, after delivery, so it is not in the team repository |
