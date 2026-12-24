# ICEPerf Website
![ICEPerf logo](src/assets/ICEPerf_fulllogo_nobuffer.png)

ICEPerf is an open source project that helps you test and compare the performance of TURN networks.

The website is live at [ICEPerf.com](https://iceperf.com), where you can find our public analysis of the TURN networks.

# ICEPerf Agent CLI APP
To run your own tests and contribute to the project, head over to the [iceperf-agent repo](https://github.com/everycastlabs/iceperf-agent).

## Browser tests

Playwright tests in `e2e/` run against a production build served by `wrangler dev`. The API, analytics and sign-in are faked in the browser, so they need no credentials and touch nothing live. Use the Node version in `.nvmrc`.

```sh
yarn playwright install chromium   # once
yarn test:e2e
```

They run on every pull request.

## Sign-in

Sign-in is WorkOS unless the build has `VITE_AUTH=better-auth`. Switch only once the API with Better Auth is deployed (iceperf-worker-fetch-data#15 and its follow-up). The sign-in page then marks whichever way this browser signed in last.
