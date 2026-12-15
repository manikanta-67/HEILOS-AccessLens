# Privacy notice

AccessLens is designed to keep facility audit project information on the device using the application.

## What is stored

The browser application stores organisation, building, floor, observation, task, scoring-weight and change-history records in IndexedDB. If IndexedDB is unavailable, it attempts a localStorage fallback. Optional floor-plan and observation images are embedded in the local workspace as data URLs.

## Data transmission

The core application has no account service, cloud database, cloud AI, third-party analytics or project-data upload endpoint. The service worker caches only same-origin application files. A user may choose to open external guidance links from the About page; that navigation is user initiated and does not send the workspace file.

## Local storage and backup

Browser storage is associated with a browser profile and can be removed by browser settings, profile cleanup, device replacement or application data clearing. Export the project JSON regularly and keep backups in a location approved by the organisation. An exported JSON can contain image data and facility details; treat it as sensitive.

## Encryption

AccessLens does **not** encrypt workspace data at rest. Browser storage is not a secure vault. Use device-level protections and avoid recording personal or sensitive information unless your organisation has approved the data handling arrangement.

## Retention and deletion

Users can delete all local records using the Data & Privacy page. Deleting browser data can also remove the workspace. Downloaded backups and copies made outside the application must be removed separately.

## Demo records

The demo workspace contains fictional examples. Do not mistake it for a survey of a real facility.
