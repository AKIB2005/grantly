# Scholarship catalogue

The local catalogue is the active provider. Genuine records and fictional demo records have separate discovery lists; `get(id)` resolves both so existing tracker IDs keep working. Genuine IDs are stable scheme identifiers, not application-cycle IDs. Never reuse an ID for a different scheme.

The current scheme records contain source URLs, checked dates, application status, optional cycle dates, benefits, and sourced requirement descriptions. A source check verifies the recorded page, not an open application cycle. Null and missing values mean unknown, not zero or unrestricted. Requirements the matcher cannot represent remain descriptive and keep eligibility incomplete.

For a future database, migrate schemes keyed by stable ID; use separate cycle rows keyed by scheme ID and cycle identifier, source rows linked to the facts they support, and requirement rows with explicit rule types and source references. Preserve existing IDs and migrate tracker references without deleting or rewriting browser data. Define an explicit provider and synchronization policy before replacing local access; no database or network access is implemented here.

Run `npm run data:check` before publishing data. Review official sources manually, including current cycle dates, rather than carrying old deadlines forward.
