# Handoff

Handoff records who accepted custody of shared equipment. A campus media club can put one public link on each camera kit. Anyone with the link can see the recorded custodian, any pending handoff, and how previous proposals ended.

## Try it

Open the [Handoff web app](https://handoff-gnome-tavern.vercel.app/#app) to look up equipment on Onyx. Connect Adena on Onyx (`onyx-1`) to register an item or sign a handoff. Public records are also available in [gnoweb](https://onyx.testnets.gno.land/r/g1jdktzwfx2v3ldtrvszvsedsnyv6eadwlkjpg6u/handoff/v1).

[View Media Club Camera Kit 01](https://handoff-gnome-tavern.vercel.app/?item=camera-kit-01#app) to see a real Onyx example. Proposal 1 was declined and custody stayed with the camera desk. Proposal 2 was accepted at block `1891250`, moving recorded custody to the recipient. Anyone can read both outcomes without a wallet.

1. Register a camera kit from its first custodian's wallet.
2. From that wallet, propose custody to the receiving wallet.
3. Open the public item page. It still shows the original custodian while the proposal is pending.
4. Accept from the receiving wallet. The same item page now shows the new custodian and the accepted proposal.
5. To see the other outcome, propose another handoff and have the recipient decline. Custody stays with the sender. A sender can also cancel an unanswered proposal.

Anyone can read the page in gnoweb. The wallet is used for changes. The realm records signed acknowledgments. The physical transfer happens in person.

## What Gno enforces

| Action | Authorized signer | Result |
|---|---|---|
| Register | Any direct wallet caller | Creates a unique item and records the caller as first custodian |
| Propose | Current custodian | Opens one proposal to a specific wallet |
| Accept | Named recipient | Changes custody and permanently records the proposal as accepted |
| Decline | Named recipient | Records the refusal and retains the current custodian |
| Cancel | Proposal sender | Records the cancellation and retains the current custodian |

Every response carries the exact proposal number shown on the item page. An old transaction cannot accept, decline, or cancel a replacement proposal. The public `Custodian(id)` getter lets another Gno realm read the recorded custodian. Use a short equipment label and keep personal information and serial numbers out of the public record.

## Run locally

Install the [Gno toolchain](https://docs.gno.land/builders/install/) and use release [v1.9.0](https://github.com/gnolang/gno/releases/tag/v1.9.0). On Windows, run the commands from WSL. If running stand-alone binaries with a separate source checkout, set `GNOROOT` to that checkout.

```sh
gno lint .
gnodev .
```

Open `http://localhost:8888/r/dev/handoff`. The built-in gnoweb Actions tab can sign from a connected wallet or display the equivalent CLI command. For a CLI walkthrough, create two local development keys before starting `gnodev` so they receive local funds, then call `Register`, `Propose`, and `Accept` or `Decline` using the relevant keys. The local node is separate from public networks.

## Prepare a public deployment

Use the address that will actually sign deployment. Stage a copy of the realm with the final module path:

```sh
bash stage-realm.sh YOUR_GNO_ADDRESS
```

The script prints the staged directory and module path. Deploy that directory with the matching package path as described in the [official deployment guide](https://docs.gno.land/builders/getting-started/#deploy-to-a-shared-network). Testnet is Onyx, chain ID `onyx-1`. The competition's mainnet target is `gnoland-1`. Check the package approval status and confirm the gnoweb page opens before sharing the URL. Paths can be permanent after deployment.

The status and history are public once deployed. Keep production credentials and private keys in the wallet or local key store.

## Web app source

`site/index.html`, `site/styles.css`, and `site/app.mjs` are the browser frontend. `site/api/items.mjs` reads the public views of the Onyx realm over JSON-RPC. The Gno realm in `handoff.gno` stores custody and enforces who can change it. Adena prompts the user to sign write actions on their own device.

Run `vercel dev` from `site/` to serve the frontend and the read API locally using the Vercel CLI. The app points to the published Onyx realm.
